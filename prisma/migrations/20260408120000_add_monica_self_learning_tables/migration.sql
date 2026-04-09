-- CreateTable
CREATE TABLE "monica_job_events" (
    "id" TEXT NOT NULL,
    "jobType" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "event" TEXT NOT NULL,
    "durationMs" INTEGER,
    "provider" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monica_job_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monica_memories" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT,
    "type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monica_memories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monica_calibrations" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "monicaReviewJobId" TEXT,
    "monicaScore" INTEGER,
    "monicaAction" TEXT NOT NULL,
    "actualOutcome" TEXT,
    "outcomeStage" TEXT,
    "humanOverride" BOOLEAN NOT NULL DEFAULT false,
    "overrideDirection" TEXT,
    "feedbackType" TEXT,
    "feedbackNote" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monica_calibrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monica_trust_levels" (
    "id" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'draft',
    "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "threshold" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
    "totalDecisions" INTEGER NOT NULL DEFAULT 0,
    "correctDecisions" INTEGER NOT NULL DEFAULT 0,
    "minDecisions" INTEGER NOT NULL DEFAULT 30,
    "lastComputedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "monica_trust_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "monica_pending_actions" (
    "id" TEXT NOT NULL,
    "actionType" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "reason" TEXT NOT NULL,
    "trustConfidence" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monica_pending_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "monica_job_events_jobType_jobId_idx" ON "monica_job_events"("jobType", "jobId");

-- CreateIndex
CREATE INDEX "monica_job_events_event_createdAt_idx" ON "monica_job_events"("event", "createdAt");

-- CreateIndex
CREATE INDEX "monica_memories_candidateId_confidence_idx" ON "monica_memories"("candidateId", "confidence");

-- CreateIndex
CREATE INDEX "monica_memories_type_idx" ON "monica_memories"("type");

-- CreateIndex
CREATE INDEX "monica_calibrations_candidateId_idx" ON "monica_calibrations"("candidateId");

-- CreateIndex
CREATE INDEX "monica_calibrations_monicaAction_resolvedAt_idx" ON "monica_calibrations"("monicaAction", "resolvedAt");

-- CreateUniqueIndex
CREATE UNIQUE INDEX "monica_trust_levels_actionType_key" ON "monica_trust_levels"("actionType");

-- CreateIndex
CREATE INDEX "monica_pending_actions_status_expiresAt_idx" ON "monica_pending_actions"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "monica_pending_actions_candidateId_idx" ON "monica_pending_actions"("candidateId");

-- AddForeignKey
ALTER TABLE "monica_memories" ADD CONSTRAINT "monica_memories_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monica_calibrations" ADD CONSTRAINT "monica_calibrations_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monica_calibrations" ADD CONSTRAINT "monica_calibrations_monicaReviewJobId_fkey" FOREIGN KEY ("monicaReviewJobId") REFERENCES "monica_review_jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monica_pending_actions" ADD CONSTRAINT "monica_pending_actions_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
