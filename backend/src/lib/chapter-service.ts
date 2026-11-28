import { prisma } from "./prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { ChapterCreateInput, ChapterUpdateInput } from "../validation/chapter-input.js";

async function runSerializable<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(operation, { isolationLevel: "Serializable" });
    } catch (error) {
      if (!isSerializationConflict(error) || attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 15 * (attempt + 1)));
    }
  }
}

function isSerializationConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: unknown; originalCode?: unknown; cause?: unknown; kind?: unknown; message?: unknown };
  if (value.code === "P2034" || value.code === "40001" || value.originalCode === "40001") return true;
  if (value.kind === "TransactionWriteConflict" || (typeof value.message === "string" && value.message.includes("could not serialize access"))) return true;
  return isSerializationConflict(value.cause);
}

export async function listBookChapters(bookId: string, userId: string) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return null;

  return prisma.chapter.findMany({
    where: { bookId: book.id },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export async function getBookChapter(bookId: string, userId: string, chapterId: string) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return { kind: "book_not_found" as const };

  const chapter = await prisma.chapter.findFirst({ where: { id: chapterId, bookId: book.id } });
  if (!chapter) return { kind: "chapter_not_found" as const };
  return { kind: "found" as const, chapter };
}

export async function updateBookChapter(
  bookId: string,
  userId: string,
  chapterId: string,
  input: ChapterUpdateInput,
) {
  return runSerializable(async (tx) => {
    const book = await tx.book.findFirst({
      where: { id: bookId, userId },
      select: { id: true },
    });
    if (!book) return { kind: "book_not_found" as const };

    const chapters = await tx.chapter.findMany({
      where: { bookId: book.id },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const currentIndex = chapters.findIndex((chapter) => chapter.id === chapterId);
    if (currentIndex === -1) return { kind: "chapter_not_found" as const };

    const nextOrder = input.order ?? currentIndex;
    if (nextOrder >= chapters.length) {
      return { kind: "invalid_order" as const, maximum: Math.max(0, chapters.length - 1) };
    }

    const ordered = [...chapters];
    const [moving] = ordered.splice(currentIndex, 1);
    ordered.splice(nextOrder, 0, moving!);
    const offset = Math.max(0, ...chapters.map((chapter) => chapter.order)) + chapters.length + 1;
    await tx.chapter.updateMany({ where: { bookId: book.id }, data: { order: { increment: offset } } });

    let updatedChapter = moving!;
    for (let index = 0; index < ordered.length; index += 1) {
      const chapter = ordered[index]!;
      const data = chapter.id === chapterId
        ? { order: index, ...(input.title === undefined ? {} : { title: input.title }), ...(input.text === undefined ? {} : { text: input.text }) }
        : { order: index };
      const updated = await tx.chapter.update({ where: { id: chapter.id }, data });
      if (chapter.id === chapterId) updatedChapter = updated;
    }
    if (input.text !== undefined && input.text !== moving!.text) {
      const reason = "Chapter text changed; regenerate audio to continue playback.";
      await tx.audioJob.updateMany({
        where: { chapterId, status: "COMPLETED" },
        data: { status: "OUTDATED", progress: 0, audioUrl: null, duration: null, error: reason },
      });
      await tx.audioJob.updateMany({
        where: { chapterId, status: { in: ["PENDING", "PROCESSING"] } },
        data: { status: "FAILED", error: reason, completedAt: new Date() },
      });
      await tx.audioSegment.deleteMany({ where: { chapterId } });
    }
    return { kind: "updated" as const, chapter: updatedChapter };
  });
}

export async function deleteBookChapter(bookId: string, userId: string, chapterId: string) {
  return runSerializable(async (tx) => {
    const book = await tx.book.findFirst({
      where: { id: bookId, userId },
      select: { id: true },
    });
    if (!book) return { kind: "book_not_found" as const };

    const chapters = await tx.chapter.findMany({
      where: { bookId: book.id },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const deletedIndex = chapters.findIndex((chapter) => chapter.id === chapterId);
    if (deletedIndex === -1) return { kind: "chapter_not_found" as const };

    await tx.chapter.delete({ where: { id: chapterId } });
    const remaining = chapters.filter((chapter) => chapter.id !== chapterId);
    if (remaining.length > 0) {
      const offset = Math.max(0, ...chapters.map((chapter) => chapter.order)) + chapters.length + 1;
      await tx.chapter.updateMany({ where: { bookId: book.id }, data: { order: { increment: offset } } });
      for (let index = 0; index < remaining.length; index += 1) {
        await tx.chapter.update({ where: { id: remaining[index]!.id }, data: { order: index } });
      }
    }
    return { kind: "deleted" as const };
  });
}

type CreateChapterResult =
  | { kind: "not_found" }
  | { kind: "invalid_order"; maximum: number }
  | { kind: "created"; chapter: NonNullable<Awaited<ReturnType<typeof prisma.chapter.create>>> };

export async function createBookChapter(
  bookId: string,
  userId: string,
  input: ChapterCreateInput,
): Promise<CreateChapterResult> {
  return runSerializable(async (tx) => {
    const book = await tx.book.findFirst({ where: { id: bookId, userId }, select: { id: true } });
    if (!book) return { kind: "not_found" };

    const chapters = await tx.chapter.findMany({
      where: { bookId },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const order = input.order ?? chapters.length;
    if (order > chapters.length) return { kind: "invalid_order", maximum: chapters.length };

    const offset = Math.max(0, ...chapters.map((chapter) => chapter.order)) + chapters.length + 1;
    if (chapters.length > 0) {
      await tx.chapter.updateMany({ where: { bookId }, data: { order: { increment: offset } } });
      for (let index = 0; index < chapters.length; index += 1) {
        const chapter = chapters[index]!;
        await tx.chapter.update({
          where: { id: chapter.id },
          data: { order: index >= order ? index + 1 : index },
        });
      }
    }

    const chapter = await tx.chapter.create({
      data: { bookId, title: input.title, text: input.text, order },
    });
    return { kind: "created", chapter };
  });
}
