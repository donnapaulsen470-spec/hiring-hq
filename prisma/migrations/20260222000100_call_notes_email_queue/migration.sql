-- Align drifted schema and add Call Notes + Email Queue
ALTER TABLE "public"."candidates"
ADD COLUMN IF NOT EXISTS "auditBrandUrl" TEXT;

CREATE TABLE IF NOT EXISTS "public"."call_notes" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "callType" TEXT NOT NULL,
  "attendees" TEXT NOT NULL,
  "keyPoints" TEXT NOT NULL,
  "actionItems" TEXT,
  "recommendation" TEXT,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "call_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "public"."email_queue" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "templateKey" TEXT NOT NULL,
  "toEmail" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "bodyHtml" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "autoSend" BOOLEAN NOT NULL DEFAULT false,
  "scheduledFor" TIMESTAMP(3),
  "approvedBy" TEXT,
  "approvedAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3),
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "email_queue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "call_notes_candidateId_callType_idx"
ON "public"."call_notes"("candidateId", "callType");

CREATE INDEX IF NOT EXISTS "email_queue_candidateId_idx"
ON "public"."email_queue"("candidateId");

CREATE INDEX IF NOT EXISTS "email_queue_status_autoSend_scheduledFor_idx"
ON "public"."email_queue"("status", "autoSend", "scheduledFor");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'call_notes_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."call_notes"
    ADD CONSTRAINT "call_notes_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'email_queue_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."email_queue"
    ADD CONSTRAINT "email_queue_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;
