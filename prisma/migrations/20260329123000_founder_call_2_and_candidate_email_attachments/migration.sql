ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "founderCall2ScheduledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "founderCall2Link" TEXT,
  ADD COLUMN IF NOT EXISTS "founderCall2CompletedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "candidate_email_attachments" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "attachmentId" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER,
  "storagePath" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "candidate_email_attachments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "candidate_email_attachments_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "candidate_email_attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "candidate_email_messages"("messageId") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_email_attachments_messageId_attachmentId_key"
  ON "candidate_email_attachments"("messageId", "attachmentId");

CREATE INDEX IF NOT EXISTS "candidate_email_attachments_candidateId_createdAt_idx"
  ON "candidate_email_attachments"("candidateId", "createdAt");

CREATE INDEX IF NOT EXISTS "candidate_email_attachments_messageId_createdAt_idx"
  ON "candidate_email_attachments"("messageId", "createdAt");
