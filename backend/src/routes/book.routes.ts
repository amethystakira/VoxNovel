
import { Router } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

// GET /api/books
router.get("/", async (_req, res) => {
  try {
    const books = await prisma.book.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        chapters: true,
      },
    });

    res.status(200).json({
      success: true,
      count: books.length,
      data: books,
    });
  } catch (error) {
    console.error("Failed to fetch books:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch books",
    });
  }
});

export default router;
