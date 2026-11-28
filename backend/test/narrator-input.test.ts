import assert from "node:assert/strict";
import { test } from "node:test";
import { parseNarratorInput } from "../src/validation/narrator-input.js";

test("narrator input accepts UUID assignments and clearing", () => {
  const voiceId = "e011b9df-ea0c-44f4-b380-07f0a556a001";
  assert.deepEqual(parseNarratorInput({ voiceId }), { data: { voiceId } });
  assert.deepEqual(parseNarratorInput({ voiceId: null }), { data: { voiceId: null } });
});

test("narrator input rejects malformed and unexpected fields", () => {
  assert.deepEqual(parseNarratorInput({ voiceId: "voice-1" }), {
    error: "voiceId must be a UUID or null",
  });
  assert.deepEqual(parseNarratorInput({ voiceId: null, characterId: "legacy" }), {
    error: "Unknown field: characterId",
  });
  assert.deepEqual(parseNarratorInput({}), {
    error: "voiceId is required and must be a UUID or null",
  });
});
