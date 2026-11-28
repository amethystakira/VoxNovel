import "dotenv/config";
import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";

const PORT = Number(process.env.PORT) || 5050;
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
