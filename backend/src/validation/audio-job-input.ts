import { isNarrationStyle, type NarrationStyle } from "../lib/narration-style.js";

export function parseAudioJobInput(body: unknown): { narrationStyle: NarrationStyle } | { error: string } {
  if (body === undefined) return { narrationStyle: "NATURAL" };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be an object" };
  }
  const input = body as Record<string, unknown>;
  const unknownFields = Object.keys(input).filter((key) => key !== "narrationStyle");
  if (unknownFields.length > 0) {
    return { error: `Unknown field${unknownFields.length > 1 ? "s" : ""}: ${unknownFields.join(", ")}` };
  }
  if (input.narrationStyle === undefined) return { narrationStyle: "NATURAL" };
  if (!isNarrationStyle(input.narrationStyle)) {
    return { error: "Choose a supported narration delivery style." };
  }
  return { narrationStyle: input.narrationStyle };
}
