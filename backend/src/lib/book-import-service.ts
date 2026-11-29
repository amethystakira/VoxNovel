import { prisma } from "./prisma.js";
import type { ImportedBook } from "./book-import.js";

export async function persistImportedBook(userId: string, importedBook: ImportedBook) {
  return prisma.$transaction(async (transaction) => {
    const book = await transaction.book.create({
      data: {
        title: importedBook.title,
        author: importedBook.author,
        userId,
      },
      select: { id: true },
    });

    await transaction.chapter.createMany({
      data: importedBook.chapters.map((chapter, order) => ({
        title: chapter.title,
        text: chapter.text,
        order,
        bookId: book.id,
      })),
    });

    return {
      id: book.id,
      title: importedBook.title,
      author: importedBook.author,
      chapterCount: importedBook.chapters.length,
    };
  });
}
