
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import bookRoutes from "./routes/book.routes.js";
import { prisma } from "./lib/prisma.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "VoxNovel API is running",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/books", bookRoutes);

const server = app.listen(PORT, () => {
  console.log(`VoxNovel API running on http://localhost:${PORT}`);
});

const shutdown = async () => {
  console.log("Shutting down VoxNovel API...");

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
