import { posix } from "node:path";
import { unzipSync } from "fflate";
import { parse as parseHtml } from "node-html-parser";
import { XMLParser, XMLValidator } from "fast-xml-parser";

export const MAX_BOOK_UPLOAD_BYTES = 25 * 1024 * 1024;
export const MAX_IMPORTED_CHAPTERS = 100;
export const MAX_CHAPTER_TEXT_LENGTH = 900_000;
const MAX_EPUB_ENTRY_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_TEXT_LENGTH = 15 * 1024 * 1024;

export type ImportedChapter = { title: string; text: string };
export type ImportedBook = {
  title: string;
  author: string | null;
  chapters: ImportedChapter[];
};

export class BookImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BookImportError";
  }
}

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  trimValues: true,
});

function cleanChapterText(value: string) {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\t\u00a0 ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitLongText(text: string, title: string): ImportedChapter[] {
  const blocks = text.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  const chapters: ImportedChapter[] = [];
  let current = "";
  let split = false;
  const chapterTitle = (index: number) => {
    if (title === "Full Text" && !split) return "Full Text";
    return index === 0 && title !== "Full Text" ? title : `Part ${index + 1}`;
  };

  for (const block of blocks) {
    let remainder = block;
    while (remainder.length > MAX_CHAPTER_TEXT_LENGTH) {
      split = true;
      let splitAt = remainder.lastIndexOf(" ", MAX_CHAPTER_TEXT_LENGTH);
      if (splitAt < MAX_CHAPTER_TEXT_LENGTH / 2) splitAt = MAX_CHAPTER_TEXT_LENGTH;
      const piece = remainder.slice(0, splitAt).trim();
      if (current) chapters.push({ title: chapterTitle(chapters.length), text: current });
      chapters.push({ title: chapterTitle(chapters.length), text: piece });
      current = "";
      remainder = remainder.slice(splitAt).trim();
    }
    if (!remainder) continue;
    if (current.length + remainder.length + 2 > MAX_CHAPTER_TEXT_LENGTH) {
      split = true;
      chapters.push({ title: chapterTitle(chapters.length), text: current });
      current = remainder;
    } else {
      current = current ? `${current}\n\n${remainder}` : remainder;
    }
  }

  if (current) chapters.push({ title: chapterTitle(chapters.length), text: current });
  return chapters;
}

function decodeUtf8(buffer: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new BookImportError("This file is not valid UTF-8 text.");
  }
}

function parsePlainText(buffer: Buffer, filename: string): ImportedBook {
  const decoded = decodeUtf8(buffer);
  const title = filename.replace(/\.txt$/i, "").replace(/[_-]+/g, " ").trim() || "Imported Book";
  const parts = decoded.split("\f").map(cleanChapterText).filter(Boolean);
  if (parts.length === 0) throw new BookImportError("The selected text file is empty.");
  const chapters = parts.flatMap((part, index) => splitLongText(part, parts.length === 1 ? "Full Text" : `Part ${index + 1}`));
  validateChapters(chapters);
  return { title, author: null, chapters };
}

function validateChapters(chapters: ImportedChapter[]) {
  if (chapters.length === 0) throw new BookImportError("No readable chapter text was found in this file.");
  if (chapters.length > MAX_IMPORTED_CHAPTERS) {
    throw new BookImportError(`A book can contain at most ${MAX_IMPORTED_CHAPTERS} imported chapters.`);
  }
  const totalLength = chapters.reduce((sum, chapter) => sum + chapter.text.length, 0);
  if (totalLength > MAX_TOTAL_TEXT_LENGTH) throw new BookImportError("This book contains too much text to import at once.");
  for (const [index, chapter] of chapters.entries()) {
    if (chapter.text.length > MAX_CHAPTER_TEXT_LENGTH) {
      throw new BookImportError(`Chapter ${index + 1} is too long to import. Split it into smaller chapters and try again.`);
    }
  }
}

function validateBookMetadata(book: ImportedBook) {
  if (!book.title.trim()) throw new BookImportError("The imported book needs a title.");
  if (book.title.length > 300) throw new BookImportError("The imported book title must be 300 characters or fewer.");
  if (book.author && book.author.length > 2_000) {
    throw new BookImportError("The imported author name must be 2000 characters or fewer.");
  }
  for (const chapter of book.chapters) {
    if (!chapter.title.trim() || chapter.title.length > 300) {
      throw new BookImportError("An imported chapter title is empty or too long.");
    }
  }
}

function parseXmlDocument(data: Uint8Array, label: string): Record<string, any> {
  const source = decodeUtf8(data);
  const validation = XMLValidator.validate(source);
  if (validation !== true) throw new BookImportError(`The EPUB ${label} is malformed.`);
  return xml.parse(source) as Record<string, any>;
}

function extractEpubEntry(buffer: Buffer, entryName: string): Uint8Array {
  let tooLarge = false;
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(buffer), {
      filter: (entry) => {
        if (entry.name !== entryName) return false;
        if (entry.originalSize > MAX_EPUB_ENTRY_BYTES) {
          tooLarge = true;
          return false;
        }
        return true;
      },
    });
  } catch {
    throw new BookImportError("The EPUB archive is damaged or uses an unsupported compression format.");
  }
  if (tooLarge) throw new BookImportError("An EPUB document inside this book is too large to import.");
  const data = entries[entryName];
  if (!data) throw new BookImportError("The EPUB is missing a required document.");
  return data;
}

function xmlValue(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (value && typeof value === "object" && "#text" in value) {
    const text = (value as { "#text"?: unknown })["#text"];
    return typeof text === "string" ? text.trim() || null : null;
  }
  return null;
}

function asArray<T>(value: T | T[] | undefined): T[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

function safeEpubPath(basePath: string, href: string): string {
  const decoded = decodeURIComponent(href.split("#", 1)[0] ?? "");
  const normalized = posix.normalize(posix.join(posix.dirname(basePath), decoded));
  if (normalized.startsWith("../") || normalized === ".." || normalized.startsWith("/")) {
    throw new BookImportError("The EPUB contains an invalid chapter path.");
  }
  return normalized;
}

function parseEpub(buffer: Buffer): ImportedBook {
  if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    throw new BookImportError("This file is not a valid EPUB archive.");
  }
  const container = parseXmlDocument(extractEpubEntry(buffer, "META-INF/container.xml"), "container.xml");
  const rootfile = container.container?.rootfiles?.rootfile;
  const opfPath = typeof rootfile?.["@_full-path"] === "string" ? rootfile["@_full-path"] : null;
  if (!opfPath) throw new BookImportError("The EPUB does not identify its book package.");

  const packageDocument = parseXmlDocument(extractEpubEntry(buffer, opfPath), "package document");
  const opf = packageDocument.package;
  if (!opf || typeof opf !== "object") throw new BookImportError("The EPUB book package is missing.");
  const metadata = opf.metadata ?? {};
  const manifestItems = asArray(opf.manifest?.item) as Record<string, unknown>[];
  const spineItems = asArray(opf.spine?.itemref) as Record<string, unknown>[];
  const manifest = new Map(manifestItems.map((item) => [
    String(item["@_id"] ?? ""),
    { href: String(item["@_href"] ?? ""), mediaType: String(item["@_media-type"] ?? "") },
  ]));

  const chapters = spineItems.flatMap((spineItem, index) => {
    const item = manifest.get(String(spineItem["@_idref"] ?? ""));
    if (!item || !item.href || !["application/xhtml+xml", "text/html"].includes(item.mediaType)) return [];
    const path = safeEpubPath(opfPath, item.href);
    const source = new TextDecoder("utf-8").decode(extractEpubEntry(buffer, path));
    const document = parseHtml(source);
    document.querySelectorAll("script, style, nav, svg").forEach((element) => element.remove());
    const title = cleanChapterText(document.querySelector("h1, h2, title")?.structuredText ?? "") || `Chapter ${index + 1}`;
    const body = document.querySelector("body") ?? document;
    const text = cleanChapterText(body.structuredText);
    return text ? [{ title: title.slice(0, 300), text }] : [];
  });
  validateChapters(chapters);

  return {
    title: xmlValue(metadata.title) ?? "Imported Book",
    author: xmlValue(metadata.creator),
    chapters,
  };
}

export function parseImportedBook(buffer: Buffer, filename: string): ImportedBook {
  if (buffer.length === 0) throw new BookImportError("The selected file is empty.");
  if (buffer.length > MAX_BOOK_UPLOAD_BYTES) {
    throw new BookImportError("Choose a book file smaller than 25 MB.");
  }
  const book = /\.txt$/i.test(filename)
    ? parsePlainText(buffer, filename)
    : /\.epub$/i.test(filename)
      ? parseEpub(buffer)
      : null;
  if (book) {
    validateBookMetadata(book);
    return book;
  }
  throw new BookImportError("Choose a plain text (.txt) or EPUB (.epub) book file.");
}
