import { Router } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import { createBookChapter, listBookChapters } from "../lib/chapter-service.js";
import { parseChapterCreateInput } from "../validation/chapter-input.js";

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

export default router;
