import assert from "node:assert/strict";
import { test } from "node:test";
import { findSegmentAtTime, groupSegmentsIntoParagraphs } from "../../src/features/reader/audio-timeline.js";
import type { ReaderSegment } from "../../src/features/reader/reader.types.js";

const words = (texts: string[], start = 0): ReaderSegment[] => texts.map((text, index) => ({
  id: `word-${index}`,
  type: "narration",
  text,
  startTime: start + index * 0.25,
  endTime: start + (index + 1) * 0.25,
}));

test("reader timeline finds the active timed word and skips gaps", () => {
  const segments = words(["One", "two", "three"]);
  assert.equal(findSegmentAtTime(segments, 0), 0);
  assert.equal(findSegmentAtTime(segments, 0.25), 1);
  assert.equal(findSegmentAtTime(segments, 0.75), -1);
  assert.equal(findSegmentAtTime([], 0), -1);
});

test("reader timeline groups words into paragraphs with a size bound", () => {
  const segments = words(["A", "short", "line.", "A", "second", "line!", "Tail"]);
  const paragraphs = groupSegmentsIntoParagraphs(segments, 4);
  assert.deepEqual(paragraphs.map((paragraph) => paragraph.segments.map((segment) => segment.text)), [
    ["A", "short", "line."],
    ["A", "second", "line!"],
    ["Tail"],
  ]);
  assert.deepEqual(paragraphs.map(({ startIndex, endIndex }) => [startIndex, endIndex]), [[0, 2], [3, 5], [6, 6]]);
});
