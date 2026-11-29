import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clearBookImportPreviewsForTests,
  consumeBookImportPreview,
  createBookImportPreview,
} from "../src/lib/book-import-session.js";

test("book import previews are private to their development user and single-use", () => {
  clearBookImportPreviewsForTests();
  const book = { title: "A Story", author: null, chapters: [{ title: "One", text: "Chapter contents." }] };
  const preview = createBookImportPreview("user-a", book);
  assert.equal(preview.chapters[0]?.previewText, "Chapter contents.");
  assert.equal(consumeBookImportPreview(preview.token, "user-b"), null);
  assert.deepEqual(consumeBookImportPreview(preview.token, "user-a"), book);
  assert.equal(consumeBookImportPreview(preview.token, "user-a"), null);
});
