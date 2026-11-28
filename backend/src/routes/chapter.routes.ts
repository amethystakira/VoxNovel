import { Router } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import { listBookChapters } from "../lib/chapter-service.js";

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

export default router;
