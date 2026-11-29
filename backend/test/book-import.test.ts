import assert from "node:assert/strict";
import { test } from "node:test";
import { zipSync, strToU8 } from "fflate";
import { BookImportError, parseImportedBook } from "../src/lib/book-import.js";

function makeEpub() {
  return Buffer.from(zipSync({
    "META-INF/container.xml": strToU8(
      '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OPS/book.opf" /></rootfiles></container>',
    ),
    "OPS/book.opf": strToU8(
      '<?xml version="1.0"?><package><metadata><dc:title>Harbor Lights</dc:title><dc:creator>A. Writer</dc:creator></metadata><manifest><item id="one" href="one.xhtml" media-type="application/xhtml+xml"/><item id="two" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="two"/><itemref idref="one"/></spine></package>',
    ),
    "OPS/one.xhtml": strToU8("<html><body><h1>First</h1><p>First chapter text.</p></body></html>"),
    "OPS/two.xhtml": strToU8("<html><body><h1>Second</h1><p>Second chapter text.</p></body></html>"),
  }));
}

function makeDocx() {
  return Buffer.from(zipSync({
    "[Content_Types].xml": strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    "_rels/.rels": strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    "word/document.xml": strToU8('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>A DOCX story begins.</w:t></w:r></w:p><w:p><w:r><w:t>The end.</w:t></w:r></w:p><w:sectPr/></w:body></w:document>'),
  }));
}

function makePdf(pageTexts = ["A PDF story begins."]) {
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", ""];
  const kids: number[] = [];
  pageTexts.forEach((pageText, index) => {
    const pageObject = 3 + index * 2;
    const contentObject = pageObject + 1;
    kids.push(pageObject);
    const stream = `BT /F1 12 Tf 16 TL 20 120 Td ${pageText.split("\n").map((line) => `(${line.replace(/[()\\]/g, "\\$&")}) Tj T*`).join(" ")} ET\n`;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 ${3 + pageTexts.length * 2} 0 R >> >> /Contents ${contentObject} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}endstream`);
  });
  objects[1] = `<< /Type /Pages /Kids [${kids.map((id) => `${id} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf);
}

test("imports UTF-8 text as a titled book with a full-text chapter", async () => {
  const result = await parseImportedBook(Buffer.from("  A story begins.\n\nThe end.  "), "harbor_lights.txt");
  assert.equal(result.title, "harbor lights");
  assert.equal(result.author, null);
  assert.deepEqual(result.chapters, [{ title: "Full Text", text: "A story begins.\n\nThe end." }]);
});

test("uses form feeds to preserve explicit text-file chapter breaks", async () => {
  const result = await parseImportedBook(Buffer.from("One\fTwo"), "story.txt");
  assert.deepEqual(result.chapters.map(({ title, text }) => [title, text]), [
    ["Part 1", "One"],
    ["Part 2", "Two"],
  ]);
});

test("splits overlong text into narration-safe chapters without dropping content", async () => {
  const longText = `${"word ".repeat(180_001).trim()}\n\nA final paragraph.`;
  const result = await parseImportedBook(Buffer.from(longText), "long-story.txt");
  assert.ok(result.chapters.length > 1);
  assert.ok(result.chapters.every((chapter) => chapter.text.length <= 900_000));
  assert.ok(result.chapters.at(-1)?.text.includes("A final paragraph."));
});

test("imports EPUB metadata and follows the declared spine order", async () => {
  const result = await parseImportedBook(makeEpub(), "fallback.epub");
  assert.equal(result.title, "Harbor Lights");
  assert.equal(result.author, "A. Writer");
  assert.deepEqual(result.chapters.map(({ title }) => title), ["Second", "First"]);
  assert.match(result.chapters[0]!.text, /Second chapter text/);
});

test("extracts readable paragraphs from DOCX files", async () => {
  const result = await parseImportedBook(makeDocx(), "word_story.docx");
  assert.equal(result.title, "word story");
  assert.match(result.chapters[0]!.text, /A DOCX story begins/);
  assert.match(result.chapters[0]!.text, /The end/);
});

test("extracts selectable text from PDF files", async () => {
  const result = await parseImportedBook(makePdf(), "pdf_story.pdf");
  assert.equal(result.title, "pdf story");
  assert.match(result.chapters[0]!.text, /A PDF story begins/);
});

test("splits PDF text into detected chapter-heading sections", async () => {
  const result = await parseImportedBook(makePdf([
    "Chapter 1: Arrival\nThe story begins at the harbor.",
    "Chapter 2: The Crossing\nThe ship leaves at dawn.",
  ]), "novel.pdf");
  assert.equal(result.chapters.length, 2);
  assert.match(result.chapters[0]!.title, /^Chapter 1: Arrival/);
  assert.match(result.chapters[0]!.text, /story begins at the harbor/);
  assert.equal(result.chapters[1]?.title, "Chapter 2: The Crossing");
});

test("splits unheaded PDFs into page-based audio parts", async () => {
  const pageText = "A page without a chapter heading. ".repeat(180);
  const result = await parseImportedBook(makePdf(Array.from({ length: 4 }, () => pageText)), "notes.pdf");
  assert.equal(result.chapters.length, 2);
  assert.deepEqual(result.chapters.map(({ title }) => title), ["Part 1", "Part 2"]);
});

test("does not mistake ordinary prose beginning with part or book for PDF chapter headings", async () => {
  const result = await parseImportedBook(makePdf([
    "part of us interrupts someone else's story, or impatiently waits his turn.\nbook or, better yet, an audiotape.",
  ]), "prose.pdf");
  assert.equal(result.chapters.length, 1);
  assert.equal(result.chapters[0]?.title, "Part 1");
  assert.match(result.chapters[0]!.text, /part of us interrupts/);
  assert.match(result.chapters[0]!.text, /book or, better yet/);
});

test("recognizes numeric and spelled-out PDF chapter headings", async () => {
  const result = await parseImportedBook(makePdf([
    "Chapter One\nThe opening chapter.",
    "Part 2\nThe second part.",
  ]), "heading-test.pdf");
  assert.equal(result.chapters.length, 2);
  assert.match(result.chapters[0]!.title, /^Chapter One/);
  assert.match(result.chapters[1]!.title, /^Part 2/);
});

test("removes PDF contents pages and standalone printed page numbers", async () => {
  const result = await parseImportedBook(makePdf([
    "Contents\nPart II: How to build wealth 6\nThe market always goes up 8\nWhy people lose money 9\nThe Big Ugly Event 10",
    "Chapter 1\nThis is the actual chapter text.\n1",
  ]), "contents.pdf");
  assert.equal(result.chapters.length, 1);
  assert.match(result.chapters[0]!.text, /actual chapter text/);
  assert.doesNotMatch(result.chapters[0]!.text, /Contents|market always goes up|Big Ugly Event|\n1$/);
});

test("recognizes a PDF contents page from repeated trailing page references", async () => {
  const result = await parseImportedBook(makePdf([
    "Part II: How to build wealth 6.\nThe market always goes up 8.\nWhy people lose money 9.\nThe Big Ugly Event 10.\nBonds 13.",
    "Chapter One\nThe actual narration begins here.",
  ]), "contents-without-label.pdf");
  assert.equal(result.chapters.length, 1);
  assert.match(result.chapters[0]!.text, /actual narration begins here/);
  assert.doesNotMatch(result.chapters[0]!.text, /market always goes up|Big Ugly Event|Bonds 13/);
});

test("explains when a PDF contains no extractable text", async () => {
  await assert.rejects(() => parseImportedBook(makePdf().subarray(0, 10), "scan.pdf"), /PDF is damaged|No readable text/);
});

test("rejects EPUB chapter paths that escape the archive package", async () => {
  const unsafeEpub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>'),
    "OPS/book.opf": strToU8('<package><metadata><dc:title>Unsafe</dc:title></metadata><manifest><item id="chapter" href="../../outside.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'),
    "outside.xhtml": strToU8('<html><body>Outside</body></html>'),
  }));
  await assert.rejects(() => parseImportedBook(unsafeEpub, "unsafe.epub"), /invalid chapter path/);
});

test("removes EPUB navigation and non-reading markup from narration text", async () => {
  const epub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
    "book.opf": strToU8('<package><metadata><dc:title>Clean Reading</dc:title></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'),
    "chapter.xhtml": strToU8('<html><body><nav>Contents only</nav><script>not narration</script><style>.hidden {}</style><svg>decorative art</svg><h1>Chapter One</h1><p>The actual story.</p></body></html>'),
  }));
  const result = await parseImportedBook(epub, "clean.epub");
  assert.equal(result.chapters[0]?.title, "Chapter One");
  assert.match(result.chapters[0]!.text, /The actual story/);
  assert.doesNotMatch(result.chapters[0]!.text, /Contents only|not narration|decorative art/);
});

test("rejects empty, invalid-encoding, and unsupported book files clearly", async () => {
  await assert.rejects(() => parseImportedBook(Buffer.alloc(0), "empty.txt"), BookImportError);
  await assert.rejects(() => parseImportedBook(Buffer.from([0xff, 0xfe]), "bad.txt"), BookImportError);
  await assert.rejects(() => parseImportedBook(Buffer.from("data"), "book.xyz"), /Choose a plain text/);
});

test("rejects malformed EPUB archives and books with no readable chapters", async () => {
  await assert.rejects(() => parseImportedBook(Buffer.from("not a zip"), "broken.epub"), /valid EPUB/);
  await assert.rejects(() => parseImportedBook(makeEpub().subarray(0, 20), "truncated.epub"), /damaged|missing/i);
  const emptyEpub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>'),
    "OPS/book.opf": strToU8('<package><metadata/><manifest/><spine/></package>'),
  }));
  await assert.rejects(() => parseImportedBook(emptyEpub, "empty.epub"), /No readable chapter/);
});
