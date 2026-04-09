ALTER TABLE "public"."candidates"
ADD COLUMN IF NOT EXISTS "resumeFingerprint" TEXT,
ADD COLUMN IF NOT EXISTS "scoredResumeFingerprint" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "candidates_email_role_active_unique"
ON "public"."candidates"(lower("email"), "roleId")
WHERE "deletedAt" IS NULL;
