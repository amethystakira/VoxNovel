-- AlterTable
ALTER TABLE "Chapter" ADD COLUMN "text" TEXT NOT NULL DEFAULT '';

-- Existing chapters receive empty text; new chapters must provide it in the API.
ALTER TABLE "Chapter" ALTER COLUMN "text" DROP DEFAULT;
