-- CreateEnum
CREATE TYPE "MonicaReviewJobStatus" AS ENUM ('pending', 'running', 'completed', 'failed', 'cancelled');

-- CreateEnum
CREATE TYPE "MonicaReviewTrigger" AS ENUM ('application_received', 'manual_rerun');

-- CreateTable
CREATE TABLE "monica_review_jobs" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "MonicaReviewJobStatus" NOT NULL DEFAULT 'pending',
    "trigger" "MonicaReviewTrigger" NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "provider" TEXT,
    "score" INTEGER,
    "summary" TEXT,
    "errorMessage" TEXT,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lockExpiresAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "monica_review_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "monica_review_jobs_candidateId_createdAt_idx" ON "monica_review_jobs"("candidateId", "createdAt");

-- CreateIndex
CREATE INDEX "monica_review_jobs_status_createdAt_idx" ON "monica_review_jobs"("status", "createdAt");

-- CreateIndex
CREATE INDEX "monica_review_jobs_status_lockExpiresAt_lockedAt_idx" ON "monica_review_jobs"("status", "lockExpiresAt", "lockedAt");

-- CreateIndex
CREATE UNIQUE INDEX "monica_review_jobs_active_candidate_idx" ON "monica_review_jobs"("candidateId")
WHERE "status" IN ('pending', 'running');

-- AddForeignKey
ALTER TABLE "monica_review_jobs" ADD CONSTRAINT "monica_review_jobs_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
