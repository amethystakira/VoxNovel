-- Existing Character records were verified empty before this migration.
ALTER TABLE "Character" DROP CONSTRAINT "Character_voiceId_fkey";

ALTER TABLE "Book" ADD COLUMN "narratorVoiceId" TEXT;

ALTER TABLE "Voice"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "gender" TEXT;

DROP TABLE "Character";

CREATE UNIQUE INDEX "Voice_provider_voiceKey_key"
  ON "Voice"("provider", "voiceKey");

ALTER TABLE "Book"
  ADD CONSTRAINT "Book_narratorVoiceId_fkey"
  FOREIGN KEY ("narratorVoiceId") REFERENCES "Voice"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
