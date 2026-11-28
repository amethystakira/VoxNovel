import { prisma } from "./prisma.js";

export async function setBookNarrator(bookId: string, userId: string, voiceId: string | null) {
  const book = await prisma.book.findFirst({
    where: { id: bookId, userId },
    select: { id: true },
  });
  if (!book) return { kind: "book_not_found" as const };

  if (voiceId !== null) {
    const voice = await prisma.voice.findUnique({ where: { id: voiceId }, select: { id: true } });
    if (!voice) return { kind: "voice_not_found" as const };
  }

  await prisma.book.update({
    where: { id: book.id },
    data: { narratorVoiceId: voiceId },
  });
  const updated = await prisma.book.findUnique({
    where: { id: book.id },
    include: {
      narratorVoice: true,
      chapters: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          title: true,
          order: true,
          createdAt: true,
          jobs: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { id: true, status: true, progress: true, error: true, audioUrl: true, duration: true, createdAt: true },
          },
        },
      },
    },
  });
  if (!updated) return { kind: "book_not_found" as const };
  return { kind: "updated" as const, book: updated };
}
