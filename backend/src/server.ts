import "dotenv/config";
import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";
import { startAudioJobWorker } from "./lib/audio-job-service.js";

const PORT = Number(process.env.PORT) || 5050;
const stopAudioWorker = startAudioJobWorker();
const server = app.listen(PORT, () => {
  console.log(`VoxNovel API running on http://localhost:${PORT}`);
});

const shutdown = async () => {
  console.log("Shutting down VoxNovel API...");
  stopAudioWorker();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
