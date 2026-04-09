-- Candidate soft delete fields
ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "deletedBy" TEXT;

CREATE INDEX IF NOT EXISTS "candidates_deletedAt_idx" ON "candidates"("deletedAt");
CREATE INDEX IF NOT EXISTS "candidates_stage_deletedAt_idx" ON "candidates"("stage", "deletedAt");

-- Candidate NDA hashed token support
ALTER TABLE "candidate_nda"
  ALTER COLUMN "token" DROP NOT NULL;

ALTER TABLE "candidate_nda"
  ADD COLUMN IF NOT EXISTS "tokenHash" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_nda_tokenHash_key" ON "candidate_nda"("tokenHash");

-- Email queue locking fields
ALTER TABLE "email_queue"
  ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "lockedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "lockExpiresAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "email_queue_status_lockExpiresAt_lockedAt_idx"
ON "email_queue"("status", "lockExpiresAt", "lockedAt");

-- Dynamic interviewers
CREATE TABLE IF NOT EXISTS "interviewers" (
  "id" TEXT PRIMARY KEY,
  "slug" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "calendarEmail" TEXT NOT NULL,
  "roleLabel" TEXT NOT NULL,
  "stageScope" TEXT NOT NULL DEFAULT 'zia_call,founder_call',
  "platformScope" "Platform" NOT NULL DEFAULT 'both',
  "workStartHour" INTEGER NOT NULL DEFAULT 10,
  "workEndHour" INTEGER NOT NULL DEFAULT 19,
  "maxSlotsPerDay" INTEGER NOT NULL DEFAULT 2,
  "daysAhead" INTEGER NOT NULL DEFAULT 3,
  "leadHours" INTEGER NOT NULL DEFAULT 24,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "interviewers_isActive_sortOrder_idx"
ON "interviewers"("isActive", "sortOrder");

-- Race-safe slot reservation
CREATE TABLE IF NOT EXISTS "booked_slots" (
  "id" TEXT PRIMARY KEY,
  "interviewerSlug" TEXT NOT NULL,
  "slotStart" TIMESTAMP(3) NOT NULL,
  "slotEnd" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'reserved',
  "candidateId" TEXT,
  "candidateEmail" TEXT,
  "stage" TEXT,
  "eventId" TEXT,
  "eventLink" TEXT,
  "reservedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "confirmedAt" TIMESTAMP(3),
  "releasedAt" TIMESTAMP(3),
  "releaseReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "booked_slots_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "candidates"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "booked_slots_interviewerSlug_slotStart_key"
ON "booked_slots"("interviewerSlug", "slotStart");

CREATE INDEX IF NOT EXISTS "booked_slots_status_slotStart_idx"
ON "booked_slots"("status", "slotStart");

CREATE INDEX IF NOT EXISTS "booked_slots_candidateId_idx"
ON "booked_slots"("candidateId");

-- Default interviewer seed (idempotent)
INSERT INTO "interviewers" (
  "id", "slug", "name", "calendarEmail", "roleLabel", "stageScope", "platformScope", "workStartHour", "workEndHour", "maxSlotsPerDay", "daysAhead", "leadHours", "sortOrder", "isActive"
)
VALUES
  ('interviewer-zia', 'zia', 'HR Team', 'zia@gobeyondads.com', 'HR', 'zia_call', 'both', 10, 19, 2, 3, 24, 1, true),
  ('interviewer-bhanu', 'bhanu', 'Bhanu', 'bhanu@gobeyondads.com', 'Co-founder', 'founder_call', 'meta', 10, 19, 2, 3, 24, 2, true),
  ('interviewer-krishna', 'krishna', 'Krishna', 'krishna@gobeyondads.com', 'Co-founder', 'founder_call', 'google', 10, 19, 2, 3, 24, 3, true)
ON CONFLICT ("slug") DO UPDATE
SET
  "name" = EXCLUDED."name",
  "calendarEmail" = EXCLUDED."calendarEmail",
  "roleLabel" = EXCLUDED."roleLabel",
  "stageScope" = EXCLUDED."stageScope",
  "platformScope" = EXCLUDED."platformScope",
  "workStartHour" = EXCLUDED."workStartHour",
  "workEndHour" = EXCLUDED."workEndHour",
  "maxSlotsPerDay" = EXCLUDED."maxSlotsPerDay",
  "daysAhead" = EXCLUDED."daysAhead",
  "leadHours" = EXCLUDED."leadHours",
  "sortOrder" = EXCLUDED."sortOrder",
  "isActive" = EXCLUDED."isActive",
  "updatedAt" = CURRENT_TIMESTAMP;
