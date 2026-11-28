import assert from "node:assert/strict";
import { test } from "node:test";
import {
  parseChapterCreateInput,
  parseChapterUpdateInput,
} from "../src/validation/chapter-input.js";

test("chapter creation accepts required text and trims its title", () => {
  assert.deepEqual(parseChapterCreateInput({ title: "  Opening  ", text: "  Once upon a time.  " }), {
    data: { title: "Opening", text: "  Once upon a time.  " },
  });
});

test("chapter creation validates required fields, order, and unknown keys", () => {
  assert.deepEqual(parseChapterCreateInput({ title: "Intro" }), {
    error: "text must be a non-empty string",
  });
  assert.deepEqual(parseChapterCreateInput({ title: "Intro", text: "Body", order: -1 }), {
    error: "order must be a non-negative integer",
  });
  assert.deepEqual(parseChapterCreateInput({ title: "Intro", text: "Body", extra: true }), {
    error: "Unknown field: extra",
  });
});

test("chapter updates allow partial edits and reject empty updates", () => {
  assert.deepEqual(parseChapterUpdateInput({ text: "New body", order: 2 }), {
    data: { text: "New body", order: 2 },
  });
  assert.deepEqual(parseChapterUpdateInput({}), {
    error: "At least one editable field is required",
  });
});
