import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const ownerEmail = `audio-jobs-${randomUUID()}@voxnovel.local`;
const outsiderEmail = `audio-outsider-${randomUUID()}@voxnovel.local`;
process.env.DEV_USER_EMAIL = ownerEmail;
let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let bookId = "";
let chapterId = "";
let outsiderChapterId = "";
let voiceId = "";
let jobId = "";

before(async () => {
  const user = await prisma.user.create({ data: { email: ownerEmail } });
  const book = await prisma.book.create({ data: { title: "Audio Book", userId: user.id } });
  bookId = book.id;
  const chapter = await prisma.chapter.create({ data: { bookId, title: "Chapter 1", text: "A short test chapter.", order: 0 } });
  chapterId = chapter.id;
  const voice = await prisma.voice.findFirstOrThrow({ where: { provider: "kokoro" } });
  voiceId = voice.id;
  const outsider = await prisma.user.create({ data: { email: outsiderEmail } });
  const outsiderBook = await prisma.book.create({ data: { title: "Private Book", userId: outsider.id } });
  const outsiderChapter = await prisma.chapter.create({
    data: { bookId: outsiderBook.id, title: "Private", text: "Private text", order: 0 },
  });
  outsiderChapterId = outsiderChapter.id;
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.user.deleteMany({ where: { email: { in: [ownerEmail, outsiderEmail] } } });
  await prisma.$disconnect();
});

test("audio jobs require a narrator, remain owner-scoped, and expose progress metadata", async () => {
  const path = `/api/books/${bookId}/chapters/${chapterId}/audio-jobs`;
  const request = (url: string, init?: RequestInit) => fetch(`${baseUrl}${url}`, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });

  assert.equal((await request(path, { method: "POST" })).status, 409);
  const invalidStyle = await request(path, { method: "POST", body: JSON.stringify({ narrationStyle: "DRAMATIC" }) });
  assert.equal(invalidStyle.status, 400);
  await prisma.book.update({ where: { id: bookId }, data: { narratorVoiceId: voiceId } });
  const queued = await request(path, { method: "POST", body: JSON.stringify({ narrationStyle: "STORYTELLING" }) });
  assert.equal(queued.status, 202);
  const job = (await queued.json()).data;
  jobId = job.id;
  assert.equal(typeof job.id, "string");
  assert.equal(job.narrationStyle, "STORYTELLING");

  const duplicate = await request(path, { method: "POST" });
  assert.ok([202, 409].includes(duplicate.status));
  if (duplicate.status === 409) assert.equal((await duplicate.json()).data.id, job.id);

  const listed = await request(path);
  assert.ok((await listed.json()).data.some((candidate: { id: string }) => candidate.id === job.id));
  const metadata = await request(`${path}/${job.id}`);
  const metadataJob = (await metadata.json()).data;
  assert.ok(["PENDING", "PROCESSING", "COMPLETED", "FAILED"].includes(metadataJob.status));
  assert.equal(metadataJob.narrationStyle, "STORYTELLING");

  const defaultChapter = await prisma.chapter.create({
    data: { bookId, title: "Default style", text: "Uses natural narration.", order: 1 },
  });
  const defaultQueued = await request(`/api/books/${bookId}/chapters/${defaultChapter.id}/audio-jobs`, { method: "POST" });
  assert.equal(defaultQueued.status, 202);
  assert.equal((await defaultQueued.json()).data.narrationStyle, "NATURAL");
  assert.equal((await request(`/api/books/${bookId}/chapters/${outsiderChapterId}/audio-jobs`)).status, 404);
  assert.equal((await request(`/api/books/${bookId}/chapters/${chapterId}/audio-jobs/${randomUUID()}`)).status, 404);
});
