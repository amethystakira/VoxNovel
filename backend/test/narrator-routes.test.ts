import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const ownerEmail = `narrator-api-${randomUUID()}@voxnovel.local`;
const otherOwnerEmail = `narrator-api-other-${randomUUID()}@voxnovel.local`;
process.env.DEV_USER_EMAIL = ownerEmail;
let server: ReturnType<typeof app.listen>;
let baseUrl: string;
let bookId: string;
let otherBookId: string;

before(async () => {
  const owner = await prisma.user.create({ data: { email: ownerEmail } });
  const book = await prisma.book.create({ data: { title: "Narrator Book", userId: owner.id } });
  bookId = book.id;
  const otherOwner = await prisma.user.create({ data: { email: otherOwnerEmail } });
  const otherBook = await prisma.book.create({ data: { title: "Private Book", userId: otherOwner.id } });
  otherBookId = otherBook.id;

  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await prisma.user.deleteMany({ where: { email: ownerEmail } });
  await prisma.user.deleteMany({ where: { email: otherOwnerEmail } });
  await prisma.$disconnect();
});

test("narrator can be selected, retrieved, changed, and cleared for an owned book", async () => {
  const request = (path: string, init?: RequestInit) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
  const detailPath = `/api/books/${bookId}`;
  const narratorPath = `${detailPath}/narrator`;

  const initial = await request(detailPath);
  assert.equal(initial.status, 200);
  assert.equal((await initial.json()).data.narratorVoice, null);

  const voicesResponse = await request("/api/voices");
  const voices = (await voicesResponse.json()).data as Array<{ id: string; voiceKey: string }>;
  const voice = voices.find((candidate) => candidate.voiceKey === "am_michael");
  assert.ok(voice);

  const malformed = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: "voice-1" }),
  });
  assert.equal(malformed.status, 400);

  const unknownVoice = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: "e011b9df-ea0c-44f4-b380-07f0a556afff" }),
  });
  assert.equal(unknownVoice.status, 404);

  const unowned = await request(`/api/books/${otherBookId}/narrator`, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: voice.id }),
  });
  assert.equal(unowned.status, 404);

  const selected = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: voice.id }),
  });
  assert.equal(selected.status, 200);
  assert.equal((await selected.json()).data.narratorVoice.voiceKey, "am_michael");

  const retrieved = await request(detailPath);
  assert.equal((await retrieved.json()).data.narratorVoice.id, voice.id);
  const listed = await request("/api/books");
  assert.equal((await listed.json()).data[0].narratorVoice.id, voice.id);

  const anotherVoice = voices.find((candidate) => candidate.voiceKey === "af_sarah");
  assert.ok(anotherVoice);
  const changed = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: anotherVoice.id }),
  });
  assert.equal((await changed.json()).data.narratorVoice.voiceKey, "af_sarah");

  const cleared = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: null }),
  });
  assert.equal(cleared.status, 200);
  assert.equal((await cleared.json()).data.narratorVoice, null);

  const temporaryVoice = await prisma.voice.create({
    data: {
      name: "Temporary",
      provider: "test",
      voiceKey: `test-${randomUUID()}`,
      language: "en-US",
    },
  });
  const selectedTemporaryVoice = await request(narratorPath, {
    method: "PATCH",
    body: JSON.stringify({ voiceId: temporaryVoice.id }),
  });
  assert.equal(selectedTemporaryVoice.status, 200);
  await prisma.voice.delete({ where: { id: temporaryVoice.id } });
  const nulledByVoiceDelete = await request(detailPath);
  assert.equal((await nulledByVoiceDelete.json()).data.narratorVoice, null);
});
