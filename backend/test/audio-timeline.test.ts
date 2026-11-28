import assert from "node:assert/strict";
import { test } from "node:test";
import { validateGeneratedTimeline } from "../src/lib/audio-timeline.js";

test("generated word timings accept ordered words within the audio duration", () => {
  assert.equal(validateGeneratedTimeline(2, [
    { text: "Hello", startTime: 0, endTime: 0.5 },
    { text: ",", startTime: 0.5, endTime: 0.6 },
    { text: "world", startTime: 0.6, endTime: 1.1 },
  ]), undefined);
});

test("generated word timings reject missing segments and invalid durations", () => {
  assert.match(validateGeneratedTimeline(2, []) ?? "", /no timestamped words/);
  assert.match(validateGeneratedTimeline(0, [{ text: "hi", startTime: 0, endTime: 0.1 }]) ?? "", /duration/);
});

test("generated word timings reject overlap order and invalid bounds", () => {
  assert.match(validateGeneratedTimeline(1, [
    { text: "later", startTime: 0.5, endTime: 0.8 },
    { text: "earlier", startTime: 0.2, endTime: 0.4 },
  ]) ?? "", /chronological order/);
  assert.match(validateGeneratedTimeline(1, [{ text: "bad", startTime: 0.8, endTime: 0.2 }]) ?? "", /invalid timestamps/);
  assert.match(validateGeneratedTimeline(1, [{ text: "too late", startTime: 0.9, endTime: 1.2 }]) ?? "", /invalid timestamps/);
});
