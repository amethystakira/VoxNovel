import express from "express";
import cors from "cors";
import bookRoutes from "./routes/book.routes.js";
import chapterRoutes from "./routes/chapter.routes.js";
import voiceRoutes from "./routes/voice.routes.js";
import narratorRoutes from "./routes/narrator.routes.js";
import audioJobRoutes from "./routes/audio-job.routes.js";
import path from "node:path";

export const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "VoxNovel API is running",
    timestamp: new Date().toISOString(),
  });
});

app.use("/media/audio", express.static(path.resolve(process.env.AUDIO_STORAGE_DIR ?? "./storage/audio"), {
  fallthrough: false,
  immutable: true,
  maxAge: "1y",
  setHeaders(res, filePath) {
    if (!filePath.endsWith(".wav")) res.status(404);
  },
}));

app.use("/api/books", bookRoutes);
app.use("/api/books", chapterRoutes);
app.use("/api/books", narratorRoutes);
app.use("/api/voices", voiceRoutes);
app.use("/api/books", audioJobRoutes);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ success: false, message: "Invalid JSON request body" });
  }
  if (error && typeof error === "object" && "type" in error && error.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body exceeds the 1 MB limit" });
  }
  console.error("Unhandled API error:", error);
  return res.status(500).json({ success: false, message: "Internal server error" });
});
