import { mkdir, unlink } from "node:fs/promises";
import path from "node:path";
import { prisma } from "./prisma.js";
import { validateGeneratedTimeline } from "./audio-timeline.js";
import type { NarrationStyle } from "./narration-style.js";

const audioStorageDir = path.resolve(process.env.AUDIO_STORAGE_DIR ?? "./storage/audio");
const getAudioServiceUrl = () => process.env.AUDIO_SERVICE_URL ?? "http://127.0.0.1:8000";
const getPublicApiUrl = () => process.env.PUBLIC_API_URL ?? "http://localhost:5050";

export async function createChapterAudioJob(
  bookId: string,
  chapterId: string,
  userId: string,
  narrationStyle: NarrationStyle = "NATURAL",
) {
  const book = await prisma.book.findFirst({ where: { id: bookId, userId }, include: { narratorVoice: true } });
  if (!book) return { kind: "book_not_found" as const };
  const chapter = await prisma.chapter.findFirst({ where: { id: chapterId, bookId } });
  if (!chapter) return { kind: "chapter_not_found" as const };
  if (!book.narratorVoice || book.narratorVoice.provider !== "kokoro") {
    return { kind: "narrator_required" as const };
  }

  const activeJob = await prisma.audioJob.findFirst({
    where: { chapterId, status: { in: ["PENDING", "PROCESSING"] } },
    orderBy: { createdAt: "desc" },
  });
  if (activeJob) return { kind: "active_job" as const, job: activeJob };

  try {
    const job = await prisma.audioJob.create({ data: { chapterId, narrationStyle } });
    return { kind: "created" as const, job };
  } catch (error) {
    // A partial unique index closes the race between simultaneous requests.
    const racedJob = await prisma.audioJob.findFirst({
      where: { chapterId, status: { in: ["PENDING", "PROCESSING"] } },
      orderBy: { createdAt: "desc" },
    });
    if (racedJob) return { kind: "active_job" as const, job: racedJob };
    throw error;
  }
}

export async function getChapterAudioJobs(bookId: string, chapterId: string, userId: string) {
  const chapter = await prisma.chapter.findFirst({
    where: { id: chapterId, bookId, book: { userId } },
    select: { id: true },
  });
  if (!chapter) return null;
  return prisma.audioJob.findMany({ where: { chapterId }, orderBy: { createdAt: "desc" } });
}

export async function getAudioJobMetadata(bookId: string, chapterId: string, jobId: string, userId: string) {
  const job = await prisma.audioJob.findFirst({
    where: { id: jobId, chapterId, chapter: { bookId, book: { userId } } },
    include: { chapter: { include: { segments: { orderBy: { order: "asc" } } } } },
  });
  if (!job) return null;
  return {
    id: job.id,
    status: job.status,
    narrationStyle: job.narrationStyle,
    progress: job.progress,
    error: job.error,
    audioUrl: job.audioUrl,
    duration: job.duration,
    segments: job.status === "COMPLETED" ? job.chapter.segments : [],
  };
}

type AudioEvent = { type: "progress"; progress: number } | {
  type: "complete"; filename: string; duration: number;
  segments: Array<{ text: string; startTime: number; endTime: number }>;
};

async function readEvents(response: Response, onProgress: (progress: number) => Promise<void>) {
  if (!response.body) throw new Error("Audio service returned an empty response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let result: Extract<AudioEvent, { type: "complete" }> | undefined;
  while (true) {
    const { done, value } = await reader.read();
    pending += decoder.decode(value, { stream: !done });
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as AudioEvent;
      if (event.type === "progress") await onProgress(Math.max(1, Math.min(94, event.progress)));
      else result = event;
    }
    if (done) break;
  }
  if (pending.trim()) {
    const event = JSON.parse(pending) as AudioEvent;
    if (event.type === "complete") result = event;
  }
  if (!result) throw new Error("Audio service finished without an audio artifact");
  return result;
}

export async function processNextAudioJob() {
  const candidate = await prisma.audioJob.findFirst({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } });
  if (!candidate) return false;
  const claimed = await prisma.audioJob.updateMany({
    where: { id: candidate.id, status: "PENDING" },
    data: { status: "PROCESSING", progress: 1, error: null, attempts: { increment: 1 }, startedAt: new Date() },
  });
  if (!claimed.count) return true;

  try {
    const job = await prisma.audioJob.findUniqueOrThrow({
      where: { id: candidate.id },
      include: { chapter: { include: { book: { include: { narratorVoice: true } } } } },
    });
    const voice = job.chapter.book.narratorVoice;
    if (!voice || voice.provider !== "kokoro") throw new Error("The book narrator is unavailable");
    await mkdir(audioStorageDir, { recursive: true });
    const response = await fetch(`${getAudioServiceUrl()}/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jobId: job.id,
        text: job.chapter.text,
        voiceKey: voice.voiceKey,
        language: voice.language,
        narrationStyle: job.narrationStyle,
      }),
      signal: AbortSignal.timeout(30 * 60 * 1000),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      throw new Error(`Audio service returned ${response.status}: ${detail}`);
    }
    const completed = await readEvents(response, async (progress) => {
      await prisma.audioJob.updateMany({ where: { id: job.id, status: "PROCESSING" }, data: { progress } });
    });
    if (!/^[0-9a-f-]{36}\.wav$/i.test(completed.filename) || completed.filename !== `${job.id}.wav`) {
      throw new Error("Audio service returned an invalid artifact name");
    }
    const timelineError = validateGeneratedTimeline(completed.duration, completed.segments);
    if (timelineError) throw new Error(timelineError);
    const audioUrl = `${getPublicApiUrl().replace(/\/$/, "")}/media/audio/${encodeURIComponent(completed.filename)}`;
    const finalized = await prisma.$transaction(async (tx) => {
      const currentJob = await tx.audioJob.findUnique({ where: { id: job.id }, select: { status: true } });
      if (!currentJob || currentJob.status !== "PROCESSING") return false;
      const currentChapter = await tx.chapter.findUnique({ where: { id: job.chapterId }, select: { text: true } });
      if (!currentChapter || currentChapter.text !== job.chapter.text) {
        await tx.audioJob.update({
          where: { id: job.id },
          data: { status: "OUTDATED", progress: 0, error: "Chapter text changed while audio was generating; regenerate audio." },
        });
        return false;
      }
      await tx.audioSegment.deleteMany({ where: { chapterId: job.chapterId } });
      if (completed.segments.length) {
        await tx.audioSegment.createMany({
          data: completed.segments.map((segment, order) => ({
            chapterId: job.chapterId,
            type: "NARRATION",
            text: segment.text,
            audioUrl,
            startTime: segment.startTime,
            endTime: segment.endTime,
            order,
          })),
        });
      }
      await tx.audioJob.update({
        where: { id: job.id },
        data: { status: "COMPLETED", progress: 100, audioUrl, duration: completed.duration, completedAt: new Date(), error: null },
      });
      return true;
    }, { isolationLevel: "Serializable" });
    if (!finalized) await unlink(path.join(audioStorageDir, completed.filename)).catch(() => undefined);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Audio generation failed";
    await prisma.audioJob.updateMany({
      where: { id: candidate.id, status: "PROCESSING" },
      data: { status: "FAILED", error: message.slice(0, 2_000), completedAt: new Date() },
    });
  }
  return true;
}

export function startAudioJobWorker() {
  let stopping = false;
  let running = false;
  void prisma.audioJob.updateMany({
    where: { status: "PROCESSING" },
    data: { status: "PENDING", progress: 0, error: "Generation resumed after an API restart" },
  }).catch((error) => console.error("Failed to recover interrupted audio jobs:", error));
  const interval = setInterval(async () => {
    if (stopping || running) return;
    running = true;
    try {
      await processNextAudioJob();
    } catch (error) {
      console.error("Audio job worker failed to poll:", error);
    } finally {
      running = false;
    }
  }, 1_500);
  interval.unref();
  return () => { stopping = true; clearInterval(interval); };
}
