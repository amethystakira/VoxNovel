import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAudioJobInput } from "../src/validation/audio-job-input.js";

test("audio job input defaults to natural and accepts supported styles", () => {
  assert.deepEqual(parseAudioJobInput(undefined), { narrationStyle: "NATURAL" });
  assert.deepEqual(parseAudioJobInput({}), { narrationStyle: "NATURAL" });
  assert.deepEqual(parseAudioJobInput({ narrationStyle: "STORYTELLING" }), { narrationStyle: "STORYTELLING" });
});

test("audio job input rejects malformed bodies, unsupported styles, and unknown fields", () => {
  const malformed = parseAudioJobInput(null);
  const unsupported = parseAudioJobInput({ narrationStyle: null });
  const unknown = parseAudioJobInput({ narrationStyle: "NATURAL", emotion: "angry" });
  assert.ok("error" in malformed && /object/.test(malformed.error));
  assert.ok("error" in unsupported && /supported/.test(unsupported.error));
  assert.ok("error" in unknown && /Unknown field/.test(unknown.error));
});
