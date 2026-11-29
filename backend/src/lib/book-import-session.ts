import { randomUUID } from "node:crypto";
import type { ImportedBook } from "./book-import.js";

const PREVIEW_TTL_MS = 10 * 60 * 1000;
const MAX_ACTIVE_PREVIEWS = 3;

type PreviewSession = {
  userId: string;
  book: ImportedBook;
  expiresAt: number;
  processing: boolean;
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
  sessions.set(token, { userId, book, expiresAt: Date.now() + PREVIEW_TTL_MS, processing: false });
  return {
    token,
    title: book.title,
    author: book.author,
    chapters: book.chapters.map(({ title, text }) => ({ title, previewText: text.slice(0, 280) })),
  };
}

export function reserveBookImportPreview(token: string, userId: string): ImportedBook | null {
  removeExpired();
  const session = sessions.get(token);
  if (!session || session.userId !== userId || session.processing) return null;
  session.processing = true;
  return session.book;
}

export function completeBookImportPreview(token: string) {
  sessions.delete(token);
}

export function releaseBookImportPreview(token: string) {
  const session = sessions.get(token);
  if (session) session.processing = false;
}

export function clearBookImportPreviewsForTests() {
  sessions.clear();
}
