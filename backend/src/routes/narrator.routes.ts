import { Router } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import { setBookNarrator } from "../lib/narrator-service.js";
import { parseNarratorInput } from "../validation/narrator-input.js";

const router = Router();

router.patch("/:bookId/narrator", async (req, res) => {
  const parsed = parseNarratorInput(req.body);
  if ("error" in parsed) {
    return res.status(400).json({ success: false, message: parsed.error });
  }
  try {
    const userId = await getDevelopmentUserId();
    const result = await setBookNarrator(req.params.bookId, userId, parsed.data.voiceId);
    if (result.kind === "book_not_found") {
      return res.status(404).json({ success: false, message: "Book not found" });
    }
    if (result.kind === "voice_not_found") {
      return res.status(404).json({ success: false, message: "Voice not found" });
    }
    return res.status(200).json({ success: true, data: result.book });
  } catch (error) {
    console.error("Failed to set book narrator:", error);
    return res.status(500).json({ success: false, message: "Failed to set book narrator" });
  }
});

export default router;
