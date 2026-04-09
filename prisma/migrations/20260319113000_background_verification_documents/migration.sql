ALTER TABLE "candidates"
  ADD COLUMN IF NOT EXISTS "backgroundVerificationRequestedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "backgroundVerificationSubmittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "backgroundVerificationPayslipsVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "backgroundVerificationCompletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "backgroundVerificationCandidateFollowedUpAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "candidate_background_verification" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "token" TEXT,
  "tokenHash" TEXT,
  "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
  "tokenUsedAt" TIMESTAMP(3),
  "consentAcceptedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "payslipsVerifiedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "candidateFollowedUpAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "candidate_background_verification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "candidate_background_verification_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_background_verification_candidateId_key"
  ON "candidate_background_verification"("candidateId");

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_background_verification_tokenHash_key"
  ON "candidate_background_verification"("tokenHash");

CREATE INDEX IF NOT EXISTS "candidate_background_verification_token_state_idx"
  ON "candidate_background_verification"("tokenUsedAt", "tokenExpiresAt");

CREATE TABLE IF NOT EXISTS "candidate_background_references" (
  "id" TEXT NOT NULL,
  "verificationId" TEXT NOT NULL,
  "slot" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "relationship" TEXT,
  "token" TEXT,
  "tokenHash" TEXT,
  "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
  "tokenUsedAt" TIMESTAMP(3),
  "inviteSentAt" TIMESTAMP(3),
  "responseDueAt" TIMESTAMP(3),
  "respondedAt" TIMESTAMP(3),
  "respondentName" TEXT,
  "comments" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "candidate_background_references_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "candidate_background_references_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "candidate_background_verification"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_background_references_tokenHash_key"
  ON "candidate_background_references"("tokenHash");

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_background_references_verification_slot_key"
  ON "candidate_background_references"("verificationId", "slot");

CREATE INDEX IF NOT EXISTS "candidate_background_references_verification_idx"
  ON "candidate_background_references"("verificationId");

CREATE INDEX IF NOT EXISTS "candidate_background_references_response_idx"
  ON "candidate_background_references"("respondedAt", "responseDueAt");

CREATE TABLE IF NOT EXISTS "candidate_background_payslips" (
  "id" TEXT NOT NULL,
  "verificationId" TEXT NOT NULL,
  "filePath" TEXT NOT NULL,
  "originalName" TEXT NOT NULL,
  "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "candidate_background_payslips_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "candidate_background_payslips_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "candidate_background_verification"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "candidate_background_payslips_verification_idx"
  ON "candidate_background_payslips"("verificationId");
