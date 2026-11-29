import { randomUUID } from "node:crypto";
import type { ImportedBook } from "./book-import.js";

const PREVIEW_TTL_MS = 10 * 60 * 1000;
const MAX_ACTIVE_PREVIEWS = 3;

type PreviewSession = {
  userId: string;
  book: ImportedBook;
  expiresAt: number;
};

const sessions = new Map<string, PreviewSession>();

function removeExpired(now = Date.now()) {
  for (const [token, session] of sessions) {
    if (session.expiresAt <= now) sessions.delete(token);
  }
}

export function createBookImportPreview(userId: string, book: ImportedBook) {
  removeExpired();
  if (sessions.size >= MAX_ACTIVE_PREVIEWS) {
    throw new Error("Too many books are awaiting import. Finish or wait for a preview to expire.");
  }
  const token = randomUUID();
  sessions.set(token, { userId, book, expiresAt: Date.now() + PREVIEW_TTL_MS });
  return {
    token,
    title: book.title,
    author: book.author,
    chapters: book.chapters.map(({ title, text }) => ({ title, previewText: text.slice(0, 280) })),
  };
}

export function consumeBookImportPreview(token: string, userId: string): ImportedBook | null {
  removeExpired();
  const session = sessions.get(token);
  if (!session || session.userId !== userId) return null;
  sessions.delete(token);
  return session.book;
}

export function clearBookImportPreviewsForTests() {
  sessions.clear();
}
