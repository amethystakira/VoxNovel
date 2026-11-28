import { prisma } from "./prisma.js";

export function listVoiceCatalog() {
  return prisma.voice.findMany({
    orderBy: [{ language: "asc" }, { name: "asc" }],
  });
}
