ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "founderCallScheduledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "founderCallLink" TEXT,
  ADD COLUMN IF NOT EXISTS "founderCallCompletedAt" TIMESTAMP(3);
