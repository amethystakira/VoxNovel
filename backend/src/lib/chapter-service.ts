import { prisma } from "./prisma.js";
import type { ChapterCreateInput, ChapterUpdateInput } from "../validation/chapter-input.js";

export async function listBookChapters(bookId: string, userId: string) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return null;

  return prisma.chapter.findMany({
    where: { bookId: book.id },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  });
}

export async function getBookChapter(bookId: string, userId: string, chapterId: string) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return { kind: "book_not_found" as const };

  const chapter = await prisma.chapter.findFirst({ where: { id: chapterId, bookId: book.id } });
  if (!chapter) return { kind: "chapter_not_found" as const };
  return { kind: "found" as const, chapter };
}

export async function updateBookChapterContent(
  bookId: string,
  userId: string,
  chapterId: string,
  input: Pick<ChapterUpdateInput, "title" | "text">,
) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return { kind: "book_not_found" as const };

  const result = await prisma.chapter.updateMany({
    where: { id: chapterId, bookId: book.id },
    data: input,
  });
  if (result.count === 0) return { kind: "chapter_not_found" as const };

  const chapter = await prisma.chapter.findFirst({ where: { id: chapterId, bookId: book.id } });
  if (!chapter) return { kind: "chapter_not_found" as const };
  return { kind: "updated" as const, chapter };
}

type CreateChapterResult =
  | { kind: "not_found" }
  | { kind: "invalid_order"; maximum: number }
  | { kind: "created"; chapter: NonNullable<Awaited<ReturnType<typeof prisma.chapter.create>>> };

export async function createBookChapter(
  bookId: string,
  userId: string,
  input: ChapterCreateInput,
): Promise<CreateChapterResult> {
  return prisma.$transaction(async (tx) => {
    const book = await tx.book.findFirst({ where: { id: bookId, userId }, select: { id: true } });
    if (!book) return { kind: "not_found" };

    const chapters = await tx.chapter.findMany({
      where: { bookId },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const order = input.order ?? chapters.length;
    if (order > chapters.length) return { kind: "invalid_order", maximum: chapters.length };

    const offset = Math.max(0, ...chapters.map((chapter) => chapter.order)) + chapters.length + 1;
    if (chapters.length > 0) {
      await tx.chapter.updateMany({ where: { bookId }, data: { order: { increment: offset } } });
      for (let index = 0; index < chapters.length; index += 1) {
        const chapter = chapters[index]!;
        await tx.chapter.update({
          where: { id: chapter.id },
          data: { order: index >= order ? index + 1 : index },
        });
      }
    }

    const chapter = await tx.chapter.create({
      data: { bookId, title: input.title, text: input.text, order },
    });
    return { kind: "created", chapter };
  }, { isolationLevel: "Serializable" });
}
