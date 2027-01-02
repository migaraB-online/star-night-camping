-- AlterTable
ALTER TABLE "QueuedEmail" ADD COLUMN     "lastTryAt" TIMESTAMPTZ(3);

-- We do not know when the old ones failed, so keep them for 90 days from now.
UPDATE "QueuedEmail" SET "lastTryAt" = now() WHERE "nextTryAt" IS NULL;
