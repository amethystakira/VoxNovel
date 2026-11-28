export type ChapterCreateInput = {
  title: string;
  text: string;
  order?: number;
};

export type ChapterUpdateInput = {
  title?: string;
  text?: string;
  order?: number;
};

type ParseResult<T> = { data: T } | { error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateTitle(value: unknown): string | { error: string } {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: "title must be a non-empty string" };
  }
  if (value.trim().length > 300) return { error: "title must be 300 characters or fewer" };
  return value.trim();
}

function validateText(value: unknown): string | { error: string } {
  if (typeof value !== "string" || value.trim().length === 0) {
    return { error: "text must be a non-empty string" };
  }
  if (value.length > 900_000) return { error: "text must be 900000 characters or fewer" };
  return value;
}

function validateOrder(value: unknown): number | { error: string } {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    return { error: "order must be a non-negative integer" };
  }
  return value;
}

function pickEditableFields(input: Record<string, unknown>): string | undefined {
  const unknownFields = Object.keys(input).filter(
    (field) => !["title", "text", "order"].includes(field),
  );
  if (unknownFields.length > 0) {
    return `Unknown field${unknownFields.length > 1 ? "s" : ""}: ${unknownFields.join(", ")}`;
  }
}

export function parseChapterCreateInput(body: unknown): ParseResult<ChapterCreateInput> {
  if (!isRecord(body)) return { error: "Request body must be a JSON object" };
  const unknownError = pickEditableFields(body);
  if (unknownError) return { error: unknownError };

  const title = validateTitle(body.title);
  if (typeof title !== "string") return title;
  const text = validateText(body.text);
  if (typeof text !== "string") return text;

  if (body.order !== undefined) {
    const order = validateOrder(body.order);
    if (typeof order !== "number") return order;
    return { data: { title, text, order } };
  }
  return { data: { title, text } };
}

export function parseChapterUpdateInput(body: unknown): ParseResult<ChapterUpdateInput> {
  if (!isRecord(body)) return { error: "Request body must be a JSON object" };
  const unknownError = pickEditableFields(body);
  if (unknownError) return { error: unknownError };
  if (Object.keys(body).length === 0) return { error: "At least one editable field is required" };

  const data: ChapterUpdateInput = {};
  if (body.title !== undefined) {
    const title = validateTitle(body.title);
    if (typeof title !== "string") return title;
    data.title = title;
  }
  if (body.text !== undefined) {
    const text = validateText(body.text);
    if (typeof text !== "string") return text;
    data.text = text;
  }
  if (body.order !== undefined) {
    const order = validateOrder(body.order);
    if (typeof order !== "number") return order;
    data.order = order;
  }
  return { data };
}
