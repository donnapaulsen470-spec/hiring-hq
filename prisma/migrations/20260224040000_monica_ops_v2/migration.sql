ALTER TABLE "public"."candidates"
ADD COLUMN IF NOT EXISTS "ndaSlackNotifiedAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "emailThreadId" TEXT,
ADD COLUMN IF NOT EXISTS "lastInboundMessageAt" TIMESTAMP(3),
ADD COLUMN IF NOT EXISTS "lastInboundMessageId" TEXT,
ADD COLUMN IF NOT EXISTS "needsResponse" BOOLEAN NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CandidateMessageDirection') THEN
    CREATE TYPE "CandidateMessageDirection" AS ENUM ('inbound', 'outbound');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS "public"."candidate_email_messages" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "threadId" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "direction" "CandidateMessageDirection" NOT NULL,
  "fromEmail" TEXT NOT NULL,
  "toEmail" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "snippet" TEXT,
  "bodyText" TEXT,
  "bodyHtml" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "candidate_email_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "public"."candidate_reply_drafts" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "sourceMessageId" TEXT,
  "subject" TEXT NOT NULL,
  "bodyText" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "createdBy" TEXT NOT NULL DEFAULT 'monica',
  "updatedBy" TEXT,
  "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "candidate_reply_drafts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "public"."velox_hire_events" (
  "id" TEXT NOT NULL,
  "providerMessageId" TEXT NOT NULL,
  "providerThreadId" TEXT,
  "candidateId" TEXT,
  "candidateName" TEXT NOT NULL,
  "candidateEmail" TEXT,
  "assessmentName" TEXT,
  "roleHint" TEXT,
  "interviewScore" INTEGER,
  "proctoringScore" INTEGER,
  "communicationScore" INTEGER,
  "summaryText" TEXT,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'unresolved',
  "matchedAt" TIMESTAMP(3),
  "appliedAt" TIMESTAMP(3),
  "resolvedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "velox_hire_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_email_messages_messageId_key"
ON "public"."candidate_email_messages"("messageId");

CREATE INDEX IF NOT EXISTS "candidate_email_messages_candidateId_occurredAt_idx"
ON "public"."candidate_email_messages"("candidateId", "occurredAt");

CREATE INDEX IF NOT EXISTS "candidate_email_messages_threadId_occurredAt_idx"
ON "public"."candidate_email_messages"("threadId", "occurredAt");

CREATE INDEX IF NOT EXISTS "candidate_reply_drafts_candidateId_status_idx"
ON "public"."candidate_reply_drafts"("candidateId", "status");

CREATE INDEX IF NOT EXISTS "candidate_reply_drafts_sourceMessageId_idx"
ON "public"."candidate_reply_drafts"("sourceMessageId");

CREATE UNIQUE INDEX IF NOT EXISTS "velox_hire_events_providerMessageId_key"
ON "public"."velox_hire_events"("providerMessageId");

CREATE INDEX IF NOT EXISTS "velox_hire_events_status_createdAt_idx"
ON "public"."velox_hire_events"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "velox_hire_events_candidateId_idx"
ON "public"."velox_hire_events"("candidateId");

CREATE INDEX IF NOT EXISTS "candidates_emailThreadId_idx"
ON "public"."candidates"("emailThreadId");

CREATE INDEX IF NOT EXISTS "candidates_needsResponse_idx"
ON "public"."candidates"("needsResponse");

CREATE INDEX IF NOT EXISTS "candidates_ndaSignedAt_ndaSlackNotifiedAt_idx"
ON "public"."candidates"("ndaSignedAt", "ndaSlackNotifiedAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'candidate_email_messages_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."candidate_email_messages"
    ADD CONSTRAINT "candidate_email_messages_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'candidate_reply_drafts_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."candidate_reply_drafts"
    ADD CONSTRAINT "candidate_reply_drafts_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'candidate_reply_drafts_sourceMessageId_fkey'
  ) THEN
    ALTER TABLE "public"."candidate_reply_drafts"
    ADD CONSTRAINT "candidate_reply_drafts_sourceMessageId_fkey"
    FOREIGN KEY ("sourceMessageId") REFERENCES "public"."candidate_email_messages"("messageId")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'velox_hire_events_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."velox_hire_events"
    ADD CONSTRAINT "velox_hire_events_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;
