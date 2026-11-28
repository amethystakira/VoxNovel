import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const ownerEmail = `chapter-api-${randomUUID()}@voxnovel.local`;
const otherOwnerEmail = `chapter-api-other-${randomUUID()}@voxnovel.local`;
process.env.DEV_USER_EMAIL = ownerEmail;
let server: ReturnType<typeof app.listen>;
let baseUrl: string;
let bookId: string;
let otherBookId: string;
let otherChapterId: string;

before(async () => {
  const user = await prisma.user.create({ data: { email: ownerEmail } });
  const book = await prisma.book.create({ data: { title: "Chapter API Book", userId: user.id } });
  bookId = book.id;
  const otherUser = await prisma.user.create({ data: { email: otherOwnerEmail } });
  const otherBook = await prisma.book.create({ data: { title: "Other Book", userId: otherUser.id } });
  otherBookId = otherBook.id;
  const otherChapter = await prisma.chapter.create({
    data: { bookId: otherBookId, title: "Private Chapter", text: "Private text", order: 0 },
  });
  otherChapterId = otherChapter.id;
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

test("chapter list and create endpoints return ordered chapter text", async () => {
  const request = (path: string, init?: RequestInit) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });
  const collectionPath = `/api/books/${bookId}/chapters`;

  const emptyList = await request(collectionPath);
  assert.equal(emptyList.status, 200);
  assert.deepEqual((await emptyList.json()).data, []);

  const invalid = await request(collectionPath, {
    method: "POST",
    body: JSON.stringify({ title: "Chapter 1" }),
  });
  assert.equal(invalid.status, 400);

  const first = await request(collectionPath, {
    method: "POST",
    body: JSON.stringify({ title: "  First  ", text: "Opening text" }),
  });
  assert.equal(first.status, 201);
  const firstChapter = (await first.json()).data;
  assert.equal(firstChapter.title, "First");
  assert.equal(firstChapter.text, "Opening text");
  assert.equal(firstChapter.order, 0);

  const last = await request(collectionPath, {
    method: "POST",
    body: JSON.stringify({ title: "Last", text: "End text" }),
  });
  assert.equal(last.status, 201);
  assert.equal((await last.json()).data.order, 1);

  const inserted = await request(collectionPath, {
    method: "POST",
    body: JSON.stringify({ title: "Middle", text: "Middle text", order: 1 }),
  });
  assert.equal(inserted.status, 201);

  const ordered = (await request(collectionPath)).json();
  const list = await ordered;
  assert.deepEqual(list.data.map((chapter: { title: string; order: number }) => chapter.title), [
    "First",
    "Middle",
    "Last",
  ]);
  assert.deepEqual(list.data.map((chapter: { order: number }) => chapter.order), [0, 1, 2]);

  const middleId = list.data[1].id as string;
  const detail = await request(`${collectionPath}/${middleId}`);
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).data.text, "Middle text");

  const update = await request(`${collectionPath}/${middleId}`, {
    method: "PATCH",
    body: JSON.stringify({ title: "Updated Middle", text: "Updated text" }),
  });
  assert.equal(update.status, 200);
  assert.equal((await update.json()).data.text, "Updated text");

  const moveFirst = await request(`${collectionPath}/${lastChapterId(list.data)}`, {
    method: "PATCH",
    body: JSON.stringify({ order: 0 }),
  });
  assert.equal(moveFirst.status, 200);
  const reordered = (await request(collectionPath)).json();
  assert.deepEqual((await reordered).data.map((chapter: { title: string }) => chapter.title), [
    "Last",
    "First",
    "Updated Middle",
  ]);

  const invalidUpdate = await request(`${collectionPath}/${middleId}`, {
    method: "PATCH",
    body: JSON.stringify({ text: "Must not be saved", order: 9 }),
  });
  assert.equal(invalidUpdate.status, 400);
  const unchanged = await request(`${collectionPath}/${middleId}`);
  assert.equal((await unchanged.json()).data.text, "Updated text");

  const job = await prisma.audioJob.create({ data: { chapterId: middleId } });
  const segment = await prisma.audioSegment.create({
    data: {
      chapterId: middleId,
      type: "NARRATION",
      text: "segment text",
      startTime: 0,
      endTime: 1,
      order: 0,
    },
  });
  const deleted = await request(`${collectionPath}/${middleId}`, { method: "DELETE" });
  assert.equal(deleted.status, 200);
  assert.equal(await prisma.audioJob.findUnique({ where: { id: job.id } }), null);
  assert.equal(await prisma.audioSegment.findUnique({ where: { id: segment.id } }), null);
  assert.equal((await request(`${collectionPath}/${middleId}`)).status, 404);

  const afterDelete = await request(collectionPath);
  const remaining = (await afterDelete.json()).data;
  assert.deepEqual(remaining.map((chapter: { title: string }) => chapter.title), ["Last", "First"]);
  assert.deepEqual(remaining.map((chapter: { order: number }) => chapter.order), [0, 1]);

  const invalidOrder = await request(collectionPath, {
    method: "POST",
    body: JSON.stringify({ title: "Out of range", text: "Body", order: 9 }),
  });
  assert.equal(invalidOrder.status, 400);

  assert.equal((await request(`/api/books/${otherBookId}/chapters`)).status, 404);
  assert.equal((await request(`/api/books/${otherBookId}/chapters/${otherChapterId}`)).status, 404);
  assert.equal(
    (await request(`/api/books/${otherBookId}/chapters`, {
      method: "POST",
      body: JSON.stringify({ title: "No access", text: "Must not be created" }),
    })).status,
    404,
  );
  assert.equal(
    (await request(`/api/books/${otherBookId}/chapters/${otherChapterId}`, {
      method: "PATCH",
      body: JSON.stringify({ title: "No access" }),
    })).status,
    404,
  );
  assert.equal(
    (await request(`/api/books/${otherBookId}/chapters/${otherChapterId}`, { method: "DELETE" })).status,
    404,
  );
  assert.equal((await request(`${collectionPath}/missing-chapter`)).status, 404);
  assert.equal(
    (await request(`${collectionPath}/missing-chapter`, {
      method: "PATCH",
      body: JSON.stringify({ title: "Does not exist" }),
    })).status,
    404,
  );
  assert.equal(
    (await request(`${collectionPath}/missing-chapter`, { method: "DELETE" })).status,
    404,
  );
});

function lastChapterId(chapters: Array<{ title: string; id: string }>) {
  return chapters.find((chapter) => chapter.title === "Last")!.id;
}
