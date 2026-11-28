export type NarratorInput = { voiceId: string | null };

export function parseNarratorInput(body: unknown): { data: NarratorInput } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const input = body as Record<string, unknown>;
  const unknownFields = Object.keys(input).filter((field) => field !== "voiceId");
  if (unknownFields.length > 0) {
    return { error: `Unknown field${unknownFields.length > 1 ? "s" : ""}: ${unknownFields.join(", ")}` };
  }
  if (!("voiceId" in input)) return { error: "voiceId is required and must be a UUID or null" };
  if (input.voiceId === null) return { data: { voiceId: null } };
  if (
    typeof input.voiceId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.voiceId)
  ) {
    return { error: "voiceId must be a UUID or null" };
  }
  return { data: { voiceId: input.voiceId } };
}
