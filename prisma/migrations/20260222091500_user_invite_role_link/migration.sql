ALTER TABLE "public"."users"
ADD COLUMN IF NOT EXISTS "passwordResetToken" TEXT,
ADD COLUMN IF NOT EXISTS "passwordResetExpiry" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "users_passwordResetToken_key"
ON "public"."users"("passwordResetToken");

ALTER TABLE "public"."roles"
ADD COLUMN IF NOT EXISTS "interviewLink" TEXT;
