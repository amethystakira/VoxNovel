import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const ownerEmail = `audio-invalidation-${randomUUID()}@voxnovel.local`;
process.env.DEV_USER_EMAIL = ownerEmail;
let server: ReturnType<typeof app.listen>;
let baseUrl = "";
let bookId = "";
let chapterId = "";
let audioJobId = "";

before(async () => {
  const user = await prisma.user.create({ data: { email: ownerEmail } });
  const book = await prisma.book.create({ data: { title: "Mutable Chapter", userId: user.id } });
  bookId = book.id;
  const chapter = await prisma.chapter.create({ data: { bookId, title: "First", text: "Original words.", order: 0 } });
  chapterId = chapter.id;
  const job = await prisma.audioJob.create({
    data: { chapterId, status: "COMPLETED", progress: 100, audioUrl: "http://localhost:5050/media/audio/old.wav", duration: 1.5 },
  });
  audioJobId = job.id;
  await prisma.audioSegment.create({
    data: { chapterId, type: "NARRATION", text: "Original", audioUrl: job.audioUrl, startTime: 0.2, endTime: 0.7, order: 0 },
  });
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.user.deleteMany({ where: { email: ownerEmail } });
  await prisma.$disconnect();
});

test("editing chapter text invalidates generated audio and timestamp segments", async () => {
  const path = `/api/books/${bookId}/chapters/${chapterId}`;
  const titleOnly = await fetch(`${baseUrl}${path}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Renamed" }),
  });
  assert.equal(titleOnly.status, 200);
  assert.equal((await prisma.audioJob.findUniqueOrThrow({ where: { id: audioJobId } })).status, "COMPLETED");
  assert.equal(await prisma.audioSegment.count({ where: { chapterId } }), 1);

  const changedText = await fetch(`${baseUrl}${path}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: "Replacement words." }),
  });
  assert.equal(changedText.status, 200);
  const outdated = await prisma.audioJob.findUniqueOrThrow({ where: { id: audioJobId } });
  assert.equal(outdated.status, "OUTDATED");
  assert.equal(outdated.audioUrl, null);
  assert.equal(outdated.duration, null);
  assert.equal(await prisma.audioSegment.count({ where: { chapterId } }), 0);
});
