import { prisma } from "./prisma.js";

export async function getDevelopmentUserId() {
  const email = process.env.DEV_USER_EMAIL?.trim() || "dev@voxnovel.local";
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: "VoxNovel Development User" },
    select: { id: true },
  });
  return user.id;
}
