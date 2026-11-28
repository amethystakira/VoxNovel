import { Router } from "express";
import { listVoiceCatalog } from "../lib/voice-service.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const voices = await listVoiceCatalog();
    return res.status(200).json({ success: true, count: voices.length, data: voices });
  } catch (error) {
    console.error("Failed to fetch voice catalog:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch voice catalog" });
  }
});

export default router;
