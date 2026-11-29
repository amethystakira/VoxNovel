import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clearBookImportPreviewsForTests,
  completeBookImportPreview,
  createBookImportPreview,
  releaseBookImportPreview,
  reserveBookImportPreview,
} from "../src/lib/book-import-session.js";

test("book import previews are private to their development user and single-use", () => {
  clearBookImportPreviewsForTests();
  const book = { title: "A Story", author: null, chapters: [{ title: "One", text: "Chapter contents." }] };
  const preview = createBookImportPreview("user-a", book);
  assert.equal(preview.chapters[0]?.previewText, "Chapter contents.");
  assert.equal(reserveBookImportPreview(preview.token, "user-b"), null);
  assert.deepEqual(reserveBookImportPreview(preview.token, "user-a"), book);
  assert.equal(reserveBookImportPreview(preview.token, "user-a"), null);
  releaseBookImportPreview(preview.token);
  assert.deepEqual(reserveBookImportPreview(preview.token, "user-a"), book);
  completeBookImportPreview(preview.token);
  assert.equal(reserveBookImportPreview(preview.token, "user-a"), null);
});

test("book import preview sessions expire and cap concurrent pending books", () => {
  clearBookImportPreviewsForTests();
  const book = { title: "A Story", author: null, chapters: [{ title: "One", text: "Chapter contents." }] };
  const originalNow = Date.now;
  let now = 1_000;
  Date.now = () => now;
  try {
    const expired = createBookImportPreview("user-a", book);
    now += 10 * 60 * 1000;
    assert.equal(reserveBookImportPreview(expired.token, "user-a"), null);

    now += 1;
    createBookImportPreview("user-a", book);
    createBookImportPreview("user-a", book);
    createBookImportPreview("user-a", book);
    assert.throws(() => createBookImportPreview("user-a", book), /Too many books/);
  } finally {
    Date.now = originalNow;
    clearBookImportPreviewsForTests();
  }
});
