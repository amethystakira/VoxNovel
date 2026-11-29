import { Router, type Response } from "express";
import multer, { MulterError } from "multer";
import { getDevelopmentUserId } from "../lib/development-user.js";
import { prisma } from "../lib/prisma.js";
import { BookImportError, MAX_BOOK_UPLOAD_BYTES, parseImportedBook } from "../lib/book-import.js";
import {
  completeBookImportPreview,
  createBookImportPreview,
  releaseBookImportPreview,
  reserveBookImportPreview,
} from "../lib/book-import-session.js";
import { persistImportedBook } from "../lib/book-import-service.js";

const router = Router();
const bookFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BOOK_UPLOAD_BYTES, files: 1 },
}).single("file");

function receiveBookFile(req: Parameters<typeof bookFileUpload>[0], res: Response, next: (error?: unknown) => void) {
  bookFileUpload(req, res, (error) => {
    if (error instanceof MulterError) {
      const tooLarge = error.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge ? "Choose a book file smaller than 25 MB." : "Could not read the selected book file.",
      });
    }
    return next(error);
  });
}
const chapterSummary = {
  id: true,
  title: true,
  order: true,
  createdAt: true,
  jobs: {
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { id: true, status: true, narrationStyle: true, progress: true, error: true, audioUrl: true, duration: true, createdAt: true },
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

// POST /api/books/import/preview
router.post("/import/preview", receiveBookFile, async (req, res) => {
  if (!req.file) return sendValidationError(res, "Choose a .txt, .epub, .docx, or .pdf file to import.");
  try {
    const userId = await getDevelopmentUserId();
    const importedBook = await parseImportedBook(req.file.buffer, req.file.originalname);
    const preview = createBookImportPreview(userId, importedBook);
    return res.status(200).json({ success: true, data: preview });
  } catch (error) {
    if (error instanceof BookImportError) return sendValidationError(res, error.message);
    if (error instanceof Error && error.message.startsWith("Too many books")) {
      return res.status(429).json({ success: false, message: error.message });
    }
    return handleFailure("preview imported book", res)(error);
  }
});

// POST /api/books/import
router.post("/import", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? req.body as Record<string, unknown>
    : {};
  const token = body.token;
  if (typeof token !== "string" || !/^[0-9a-f-]{36}$/i.test(token)) {
    return sendValidationError(res, "Import preview is missing or invalid. Choose the book file again.");
  }
  if (typeof body.title !== "string" || body.title.trim().length === 0 || body.title.trim().length > 300) {
    return sendValidationError(res, "Imported title must be between 1 and 300 characters.");
  }
  if (body.author !== null && typeof body.author !== "string") {
    return sendValidationError(res, "Imported author must be a string or null.");
  }
  if (typeof body.author === "string" && body.author.length > 2_000) {
    return sendValidationError(res, "Imported author must be 2000 characters or fewer.");
  }
  const title = body.title.trim();
  const author = typeof body.author === "string" ? body.author.trim() || null : null;

  let reserved = false;
  try {
    const userId = await getDevelopmentUserId();
    const importedBook = reserveBookImportPreview(token, userId);
    if (!importedBook) return res.status(410).json({ success: false, message: "This book preview expired. Choose the file again." });
    reserved = true;
    const book = await persistImportedBook(userId, importedBook, { title, author });
    completeBookImportPreview(token);
    return res.status(201).json({ success: true, data: book });
  } catch (error) {
    if (reserved) releaseBookImportPreview(token);
    return handleFailure("import book", res)(error);
  }
});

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
