import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

async function getDevelopmentUserId() {
  const email = process.env.DEV_USER_EMAIL?.trim() || "dev@voxnovel.local";
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "VoxNovel Development User" },
    select: { id: true },
  });
  return user.id;
}

// GET /api/books
router.get("/", async (_req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const books = await prisma.book.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { chapters: { orderBy: { order: "asc" } } },
    });
    res.status(200).json({ success: true, count: books.length, data: books });
  } catch (error) {
    console.error("Failed to fetch books:", error);
    res.status(500).json({ success: false, message: "Failed to fetch books" });
  }
});

// GET /api/books/:bookId
router.get("/:bookId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const book = await prisma.book.findFirst({
      where: { id: req.params.bookId, userId },
      include: { chapters: { orderBy: { order: "asc" } } },
    });
    if (!book) return res.status(404).json({ success: false, message: "Book not found" });
    return res.status(200).json({ success: true, data: book });
  } catch (error) {
    console.error("Failed to fetch book:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch book" });
  }
});

export default router;
