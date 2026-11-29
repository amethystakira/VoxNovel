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

test("imports UTF-8 text as a titled book with a full-text chapter", () => {
  const result = parseImportedBook(Buffer.from("  A story begins.\n\nThe end.  "), "harbor_lights.txt");
  assert.equal(result.title, "harbor lights");
  assert.equal(result.author, null);
  assert.deepEqual(result.chapters, [{ title: "Full Text", text: "A story begins.\n\nThe end." }]);
});

test("uses form feeds to preserve explicit text-file chapter breaks", () => {
  const result = parseImportedBook(Buffer.from("One\fTwo"), "story.txt");
  assert.deepEqual(result.chapters.map(({ title, text }) => [title, text]), [
    ["Part 1", "One"],
    ["Part 2", "Two"],
  ]);
});

test("splits overlong text into narration-safe chapters without dropping content", () => {
  const longText = `${"word ".repeat(180_001).trim()}\n\nA final paragraph.`;
  const result = parseImportedBook(Buffer.from(longText), "long-story.txt");
  assert.ok(result.chapters.length > 1);
  assert.ok(result.chapters.every((chapter) => chapter.text.length <= 900_000));
  assert.ok(result.chapters.at(-1)?.text.includes("A final paragraph."));
});

test("imports EPUB metadata and follows the declared spine order", () => {
  const result = parseImportedBook(makeEpub(), "fallback.epub");
  assert.equal(result.title, "Harbor Lights");
  assert.equal(result.author, "A. Writer");
  assert.deepEqual(result.chapters.map(({ title }) => title), ["Second", "First"]);
  assert.match(result.chapters[0]!.text, /Second chapter text/);
});

test("rejects EPUB chapter paths that escape the archive package", () => {
  const unsafeEpub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>'),
    "OPS/book.opf": strToU8('<package><metadata><dc:title>Unsafe</dc:title></metadata><manifest><item id="chapter" href="../../outside.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'),
    "outside.xhtml": strToU8('<html><body>Outside</body></html>'),
  }));
  assert.throws(() => parseImportedBook(unsafeEpub, "unsafe.epub"), /invalid chapter path/);
});

test("removes EPUB navigation and non-reading markup from narration text", () => {
  const epub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="book.opf"/></rootfiles></container>'),
    "book.opf": strToU8('<package><metadata><dc:title>Clean Reading</dc:title></metadata><manifest><item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="chapter"/></spine></package>'),
    "chapter.xhtml": strToU8('<html><body><nav>Contents only</nav><script>not narration</script><style>.hidden {}</style><svg>decorative art</svg><h1>Chapter One</h1><p>The actual story.</p></body></html>'),
  }));
  const result = parseImportedBook(epub, "clean.epub");
  assert.equal(result.chapters[0]?.title, "Chapter One");
  assert.match(result.chapters[0]!.text, /The actual story/);
  assert.doesNotMatch(result.chapters[0]!.text, /Contents only|not narration|decorative art/);
});

test("rejects empty, invalid-encoding, and unsupported book files clearly", () => {
  assert.throws(() => parseImportedBook(Buffer.alloc(0), "empty.txt"), BookImportError);
  assert.throws(() => parseImportedBook(Buffer.from([0xff, 0xfe]), "bad.txt"), BookImportError);
  assert.throws(() => parseImportedBook(Buffer.from("data"), "book.pdf"), /Choose a plain text/);
});

test("rejects malformed EPUB archives and books with no readable chapters", () => {
  assert.throws(() => parseImportedBook(Buffer.from("not a zip"), "broken.epub"), /valid EPUB/);
  assert.throws(() => parseImportedBook(makeEpub().subarray(0, 20), "truncated.epub"), /damaged|missing/i);
  const emptyEpub = Buffer.from(zipSync({
    "META-INF/container.xml": strToU8('<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>'),
    "OPS/book.opf": strToU8('<package><metadata/><manifest/><spine/></package>'),
  }));
  assert.throws(() => parseImportedBook(emptyEpub, "empty.epub"), /No readable chapter/);
});
