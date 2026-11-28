import { Router } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import {
  createBookChapter,
  deleteBookChapter,
  getBookChapter,
  listBookChapters,
  updateBookChapter,
} from "../lib/chapter-service.js";
import { parseChapterCreateInput, parseChapterUpdateInput } from "../validation/chapter-input.js";

const router = Router();

router.get("/:bookId/chapters", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const chapters = await listBookChapters(req.params.bookId, userId);
    if (!chapters) {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    return res.status(200).json({ success: true, count: chapters.length, data: chapters });
  } catch (error) {
    console.error("Failed to fetch chapters:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch chapters" });
  }
});

router.post("/:bookId/chapters", async (req, res) => {
  const parsed = parseChapterCreateInput(req.body);
  if ("error" in parsed) {
    return res.status(400).json({ success: false, message: parsed.error });
  }
  try {
    const userId = await getDevelopmentUserId();
    const result = await createBookChapter(req.params.bookId, userId, parsed.data);
    if (result.kind === "not_found") {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    if (result.kind === "invalid_order") {
      return res.status(400).json({
        success: false,
        message: `order must be between 0 and ${result.maximum}`,
      });
    }
    return res.status(201).json({ success: true, data: result.chapter });
  } catch (error) {
    console.error("Failed to create chapter:", error);
    return res.status(500).json({ success: false, message: "Failed to create chapter" });
  }
});

router.get("/:bookId/chapters/:chapterId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const result = await getBookChapter(req.params.bookId, userId, req.params.chapterId);
    if (result.kind === "book_not_found") {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    if (result.kind === "chapter_not_found") {
      return res.status(404).json({ success: false, message: "Chapter not found" });
    }
    return res.status(200).json({ success: true, data: result.chapter });
  } catch (error) {
    console.error("Failed to fetch chapter:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch chapter" });
  }
});

router.patch("/:bookId/chapters/:chapterId", async (req, res) => {
  const parsed = parseChapterUpdateInput(req.body);
  if ("error" in parsed) {
    return res.status(400).json({ success: false, message: parsed.error });
  }
  try {
    const userId = await getDevelopmentUserId();
    const result = await updateBookChapter(
      req.params.bookId,
      userId,
      req.params.chapterId,
      parsed.data,
    );
    if (result.kind === "book_not_found") {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    if (result.kind === "chapter_not_found") {
      return res.status(404).json({ success: false, message: "Chapter not found" });
    }
    if (result.kind === "invalid_order") {
      return res.status(400).json({
        success: false,
        message: `order must be between 0 and ${result.maximum}`,
      });
    }
    return res.status(200).json({ success: true, data: result.chapter });
  } catch (error) {
    console.error("Failed to update chapter:", error);
    return res.status(500).json({ success: false, message: "Failed to update chapter" });
  }
});

router.delete("/:bookId/chapters/:chapterId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const result = await deleteBookChapter(req.params.bookId, userId, req.params.chapterId);
    if (result.kind === "book_not_found") {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    if (result.kind === "chapter_not_found") {
      return res.status(404).json({ success: false, message: "Chapter not found" });
    }
    return res.status(200).json({ success: true, message: "Chapter deleted" });
  } catch (error) {
    console.error("Failed to delete chapter:", error);
    return res.status(500).json({ success: false, message: "Failed to delete chapter" });
  }
});

export default router;
