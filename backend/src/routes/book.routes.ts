import { Router, type Response } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import { prisma } from "../lib/prisma.js";

const router = Router();
const chapterSummary = {
  id: true,
  title: true,
  order: true,
  createdAt: true,
  jobs: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, status: true, progress: true, error: true, audioUrl: true, duration: true, createdAt: true },
  },
} as const;
const editableFields = ["title", "author", "description", "coverUrl", "language"] as const;
type EditableField = (typeof editableFields)[number];
type BookInput = {
  title?: string;
  author?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  language?: string;
};

function parseBookInput(body: unknown, partial = false): { data: BookInput } | { error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }
  const input = body as Record<string, unknown>;
  const unknownFields = Object.keys(input).filter(
    (key) => !editableFields.includes(key as EditableField),
  );
  if (unknownFields.length > 0) {
    return { error: `Unknown field${unknownFields.length > 1 ? "s" : ""}: ${unknownFields.join(", ")}` };
  }
  if (!partial && typeof input.title !== "string") {
    return { error: "title is required and must be a string" };
  }
  if (partial && Object.keys(input).length === 0) {
    return { error: "At least one editable field is required" };
  }

  const data: BookInput = {};
  for (const field of editableFields) {
    const value = input[field];
    if (value === undefined) continue;
    if (field === "title") {
      if (typeof value !== "string" || value.trim().length === 0) {
        return { error: "title must be a non-empty string" };
      }
      if (value.trim().length > 300) return { error: "title must be 300 characters or fewer" };
      data.title = value.trim();
      continue;
    }
    if (field === "language") {
      if (typeof value !== "string") return { error: "language must be a string" };
      if (value.length > 2_000) return { error: "language must be 2000 characters or fewer" };
      data.language = value.trim();
      continue;
    }
    if (value !== null && typeof value !== "string") {
      return { error: `${field} must be a string or null` };
    }
    if (typeof value === "string") {
      const maxLength = field === "description" ? 20_000 : 2_000;
      if (value.length > maxLength) return { error: `${field} must be ${maxLength} characters or fewer` };
      data[field] = value.trim();
    } else {
      data[field] = null;
    }
  }
  return { data };
}

function handleFailure(action: string, res: Response) {
  return (error: unknown) => {
    console.error(`Failed to ${action}:`, error);
    res.status(500).json({ success: false, message: `Failed to ${action}` });
  };
}

function sendValidationError(res: Response, error: string) {
  return res.status(400).json({ success: false, message: error });
}

// GET /api/books
router.get("/", async (_req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const books = await prisma.book.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { narratorVoice: true, chapters: { orderBy: { order: "asc" }, select: chapterSummary } },
    });
    res.status(200).json({ success: true, count: books.length, data: books });
  } catch (error) {
    handleFailure("fetch books", res)(error);
  }
});

// GET /api/books/:bookId
router.get("/:bookId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const book = await prisma.book.findFirst({
      where: { id: req.params.bookId, userId },
      include: { narratorVoice: true, chapters: { orderBy: { order: "asc" }, select: chapterSummary } },
    });
    if (!book) return res.status(404).json({ success: false, message: "Book not found" });
    return res.status(200).json({ success: true, data: book });
  } catch (error) {
    return handleFailure("fetch book", res)(error);
  }
});

// POST /api/books
router.post("/", async (req, res) => {
  const parsed = parseBookInput(req.body);
  if ("error" in parsed) return sendValidationError(res, parsed.error);
  try {
    const userId = await getDevelopmentUserId();
    const book = await prisma.book.create({
      data: { ...parsed.data, title: parsed.data.title!, userId },
      include: { chapters: { orderBy: { order: "asc" }, select: chapterSummary } },
    });
    return res.status(201).json({ success: true, data: book });
  } catch (error) {
    return handleFailure("create book", res)(error);
  }
});

// PATCH /api/books/:bookId
router.patch("/:bookId", async (req, res) => {
  const parsed = parseBookInput(req.body, true);
  if ("error" in parsed) return sendValidationError(res, parsed.error);
  try {
    const userId = await getDevelopmentUserId();
    const result = await prisma.book.updateMany({
      where: { id: req.params.bookId, userId },
      data: parsed.data,
    });
    if (result.count === 0) {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    const book = await prisma.book.findFirst({
      where: { id: req.params.bookId, userId },
      include: { chapters: { orderBy: { order: "asc" }, select: chapterSummary } },
    });
    return res.status(200).json({ success: true, data: book });
  } catch (error) {
    return handleFailure("update book", res)(error);
  }
});

// DELETE /api/books/:bookId
router.delete("/:bookId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const result = await prisma.book.deleteMany({
      where: { id: req.params.bookId, userId },
    });
    if (result.count === 0) {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    return res.status(200).json({ success: true, message: "Book deleted" });
  } catch (error) {
    return handleFailure("delete book", res)(error);
  }
});

export default router;
