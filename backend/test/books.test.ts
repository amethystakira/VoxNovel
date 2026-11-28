import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

const developmentEmail = `book-api-test-${randomUUID()}@voxnovel.local`;
const otherUserEmail = `book-api-other-${randomUUID()}@voxnovel.local`;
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
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await prisma.user.deleteMany({ where: { email: developmentEmail } });
  await prisma.user.deleteMany({ where: { email: otherUserEmail } });
  await prisma.$disconnect();
});

test("book CRUD endpoints validate input and scope records to the development user", async () => {
  const request = (path: string, init?: RequestInit) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", ...init?.headers },
    });

  const health = await request("/api/health");
  assert.equal(health.status, 200);
  assert.equal((await health.json()).success, true);

  const initialList = await request("/api/books");
  assert.equal(initialList.status, 200);
  assert.deepEqual((await initialList.json()).data, []);

  const invalidCreate = await request("/api/books", {
    method: "POST",
    body: JSON.stringify({ title: "   " }),
  });
  assert.equal(invalidCreate.status, 400);

  const create = await request("/api/books", {
    method: "POST",
    body: JSON.stringify({ title: "  Test Book  ", author: "Test Author", language: "en" }),
  });
  assert.equal(create.status, 201);
  const created = (await create.json()).data;
  assert.equal(created.title, "Test Book");
  assert.equal(created.author, "Test Author");
  assert.ok(created.id);

  const detail = await request(`/api/books/${created.id}`);
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).data.id, created.id);

  const update = await request(`/api/books/${created.id}`, {
    method: "PATCH",
    body: JSON.stringify({ description: "Updated description", author: null }),
  });
  assert.equal(update.status, 200);
  const updated = (await update.json()).data;
  assert.equal(updated.description, "Updated description");
  assert.equal(updated.author, null);

  const list = await request("/api/books");
  assert.equal((await list.json()).count, 1);

  const otherUser = await prisma.user.create({ data: { email: otherUserEmail } });
  const otherBook = await prisma.book.create({
    data: { title: "Another user's book", userId: otherUser.id },
  });
  assert.equal((await request(`/api/books/${otherBook.id}`)).status, 404);
  assert.equal(
    (await request(`/api/books/${otherBook.id}`, {
      method: "PATCH",
      body: JSON.stringify({ title: "Attempted update" }),
    })).status,
    404,
  );
  assert.equal(
    (await request(`/api/books/${otherBook.id}`, { method: "DELETE" })).status,
    404,
  );

  const deleteResponse = await request(`/api/books/${created.id}`, { method: "DELETE" });
  assert.equal(deleteResponse.status, 200);

  const missing = await request(`/api/books/${created.id}`);
  assert.equal(missing.status, 404);

  const unknownUpdate = await request(`/api/books/${created.id}`, {
    method: "PATCH",
    body: JSON.stringify({ title: "Should not be recreated" }),
  });
  assert.equal(unknownUpdate.status, 404);
});
