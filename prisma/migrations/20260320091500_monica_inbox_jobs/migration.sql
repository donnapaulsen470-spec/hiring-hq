-- CreateEnum
CREATE TYPE "MonicaInboxJobStatus" AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled');

-- CreateTable
CREATE TABLE "monica_inbox_jobs" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "sourceMessageId" TEXT,
    "status" "MonicaInboxJobStatus" NOT NULL DEFAULT 'pending',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "provider" TEXT,
    "errorMessage" TEXT,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lockExpiresAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monica_inbox_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "monica_inbox_jobs_candidateId_createdAt_idx" ON "monica_inbox_jobs"("candidateId", "createdAt");

-- CreateIndex
CREATE INDEX "monica_inbox_jobs_status_createdAt_idx" ON "monica_inbox_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "monica_inbox_jobs_status_lockExpiresAt_lockedAt_idx" ON "monica_inbox_jobs"("status", "lockExpiresAt", "lockedAt");

-- CreateIndex
CREATE INDEX "monica_inbox_jobs_sourceMessageId_idx" ON "monica_inbox_jobs"("sourceMessageId");

-- CreateIndex
CREATE UNIQUE INDEX "monica_inbox_jobs_active_candidate_idx" ON "monica_inbox_jobs"("candidateId")
WHERE "status" IN ('pending', 'running');

-- AddForeignKey
ALTER TABLE "monica_inbox_jobs" ADD CONSTRAINT "monica_inbox_jobs_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "monica_inbox_jobs" ADD CONSTRAINT "monica_inbox_jobs_sourceMessageId_fkey" FOREIGN KEY ("sourceMessageId") REFERENCES "candidate_email_messages"("messageId") ON DELETE SET NULL ON UPDATE CASCADE;
