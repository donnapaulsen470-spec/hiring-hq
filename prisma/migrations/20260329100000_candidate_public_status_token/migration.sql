ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "publicStatusTokenVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "publicStatusTokenHash" TEXT,
  ADD COLUMN IF NOT EXISTS "publicStatusTokenIssuedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "publicStatusTokenRevokedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "candidates_publicStatusTokenHash_key"
  ON "candidates"("publicStatusTokenHash");

CREATE INDEX IF NOT EXISTS "candidates_publicStatusTokenRevokedAt_idx"
  ON "candidates"("publicStatusTokenRevokedAt");
