ALTER TABLE "AudioJob"
  ADD COLUMN "audioUrl" TEXT,
  ADD COLUMN "duration" DOUBLE PRECISION,
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "startedAt" TIMESTAMP(3),
  ADD COLUMN "completedAt" TIMESTAMP(3);

CREATE INDEX "AudioJob_chapterId_status_createdAt_idx"
  ON "AudioJob"("chapterId", "status", "createdAt");

CREATE UNIQUE INDEX "AudioJob_one_active_per_chapter_idx"
  ON "AudioJob"("chapterId")
  WHERE "status" IN ('PENDING', 'PROCESSING');
