ALTER TABLE "candidates" DROP CONSTRAINT IF EXISTS "candidates_email_key";
CREATE INDEX IF NOT EXISTS "candidates_email_idx" ON "candidates"("email");
