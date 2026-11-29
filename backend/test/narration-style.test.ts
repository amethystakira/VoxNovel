import assert from "node:assert/strict";
import { test } from "node:test";
import { isNarrationStyle, NARRATION_STYLES } from "../src/lib/narration-style.js";

test("accepts supported generation delivery styles and rejects unknown values", () => {
  assert.deepEqual(NARRATION_STYLES, ["NATURAL", "STORYTELLING", "LIVELY"]);
  for (const style of NARRATION_STYLES) assert.equal(isNarrationStyle(style), true);
  assert.equal(isNarrationStyle("FAST"), false);
  assert.equal(isNarrationStyle(null), false);
});
