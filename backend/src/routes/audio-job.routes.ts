import { Router } from "express";
import { getDevelopmentUserId } from "../lib/development-user.js";
import {
  createChapterAudioJob,
  getAudioJobMetadata,
  getChapterAudioJobs,
} from "../lib/audio-job-service.js";
import { isNarrationStyle } from "../lib/narration-style.js";

const router = Router();

router.post("/:bookId/chapters/:chapterId/audio-jobs", async (req, res) => {
  const requestedStyle = req.body?.narrationStyle ?? "NATURAL";
  if (!isNarrationStyle(requestedStyle)) {
    return res.status(400).json({ success: false, message: "Choose a supported narration delivery style." });
  }
  try {
    const userId = await getDevelopmentUserId();
    const result = await createChapterAudioJob(req.params.bookId, req.params.chapterId, userId, requestedStyle);
    if (result.kind === "book_not_found") return res.status(404).json({ success: false, message: "Book not found" });
    if (result.kind === "chapter_not_found") return res.status(404).json({ success: false, message: "Chapter not found" });
    if (result.kind === "narrator_required") {
      return res.status(409).json({ success: false, message: "Select a supported book narrator before generating audio" });
    }
    if (result.kind === "active_job") {
      return res.status(409).json({ success: false, message: "Audio generation is already active", data: result.job });
    }
    return res.status(202).json({ success: true, data: result.job });
  } catch (error) {
    console.error("Failed to queue chapter audio:", error);
    return res.status(500).json({ success: false, message: "Failed to queue chapter audio" });
  }
});

router.get("/:bookId/chapters/:chapterId/audio-jobs", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const jobs = await getChapterAudioJobs(req.params.bookId, req.params.chapterId, userId);
    if (!jobs) return res.status(404).json({ success: false, message: "Chapter not found" });
    return res.status(200).json({ success: true, count: jobs.length, data: jobs });
  } catch (error) {
    console.error("Failed to fetch chapter audio jobs:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch audio jobs" });
  }
});

router.get("/:bookId/chapters/:chapterId/audio-jobs/:jobId", async (req, res) => {
  try {
    const userId = await getDevelopmentUserId();
    const job = await getAudioJobMetadata(req.params.bookId, req.params.chapterId, req.params.jobId, userId);
    if (!job) return res.status(404).json({ success: false, message: "Audio job not found" });
    return res.status(200).json({ success: true, data: job });
  } catch (error) {
    console.error("Failed to fetch audio job:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch audio job" });
  }
});

export default router;
