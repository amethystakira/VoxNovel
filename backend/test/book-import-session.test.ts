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
