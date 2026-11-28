import { prisma } from "./prisma.js";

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
