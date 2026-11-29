import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { clearBookImportPreviewsForTests } from "../src/lib/book-import-session.js";

const developmentEmail = `book-import-test-${randomUUID()}@voxnovel.local`;
process.env.DEV_USER_EMAIL = developmentEmail;
let server: ReturnType<typeof app.listen>;
let baseUrl: string;

before(async () => {
  await prisma.$queryRaw`SELECT 1`;
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  clearBookImportPreviewsForTests();
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.user.deleteMany({ where: { email: developmentEmail } });
  await prisma.$disconnect();
});

test("book file import previews first, then atomically creates ordered chapters", async () => {
  const form = new FormData();
  form.append("file", new Blob(["First chapter\fSecond chapter"], { type: "text/plain" }), "sample.txt");
  const previewResponse = await fetch(`${baseUrl}/api/books/import/preview`, { method: "POST", body: form });
  assert.equal(previewResponse.status, 200);
  const preview = (await previewResponse.json()).data;
  assert.equal(preview.title, "sample");
  assert.equal(preview.chapters.length, 2);
  assert.equal(preview.chapters[1].previewText, "Second chapter");

  const invalidTitle = await fetch(`${baseUrl}/api/books/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: preview.token, title: "   ", author: null }),
  });
  assert.equal(invalidTitle.status, 400);

  const importResponse = await fetch(`${baseUrl}/api/books/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: preview.token, title: "Edited title", author: "A. Writer" }),
  });
  assert.equal(importResponse.status, 201);
  const imported = (await importResponse.json()).data;
  assert.equal(imported.chapterCount, 2);
  assert.equal(imported.title, "Edited title");
  assert.equal(imported.author, "A. Writer");

  const book = await prisma.book.findUnique({ where: { id: imported.id }, include: { chapters: { orderBy: { order: "asc" } } } });
  assert.ok(book);
  assert.deepEqual(book.chapters.map((chapter) => [chapter.order, chapter.text]), [
    [0, "First chapter"],
    [1, "Second chapter"],
  ]);

  const duplicateCommit = await fetch(`${baseUrl}/api/books/import`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token: preview.token, title: "Edited title", author: "A. Writer" }),
  });
  assert.equal(duplicateCommit.status, 410);
});

test("book import rejects an unsupported file type", async () => {
  const form = new FormData();
  form.append("file", new Blob(["not a book format"]), "sample.rtf");
  const response = await fetch(`${baseUrl}/api/books/import/preview`, { method: "POST", body: form });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /plain text.*EPUB/);
});
