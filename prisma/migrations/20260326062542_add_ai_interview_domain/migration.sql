-- CreateEnum
CREATE TYPE "public"."AssessmentVersionStatus" AS ENUM ('draft', 'published', 'archived');

-- CreateEnum
CREATE TYPE "public"."AssessmentInviteType" AS ENUM ('candidate_specific', 'generic');

-- CreateEnum
CREATE TYPE "public"."AssessmentInviteUseStatus" AS ENUM ('claimed', 'started', 'completed', 'expired', 'abandoned');

-- CreateEnum
CREATE TYPE "public"."AssessmentAttemptStatus" AS ENUM ('not_started', 'precheck_in_progress', 'in_progress', 'interrupted', 'completed', 'processing', 'failed', 'abandoned');

-- CreateEnum
CREATE TYPE "public"."AssessmentAttemptReviewStatus" AS ENUM ('pending_packet', 'ready_for_review', 'passed', 'failed');

-- CreateEnum
CREATE TYPE "public"."AssessmentAttemptJobType" AS ENUM ('finalize_transcript', 'finalize_media', 'run_evaluation', 'generate_review_packet', 'purge_media');

-- CreateEnum
CREATE TYPE "public"."AssessmentInterviewSessionStatus" AS ENUM ('active', 'reconnecting', 'completed', 'expired');

-- CreateEnum
CREATE TYPE "public"."AssessmentDecision" AS ENUM ('pass', 'fail');

-- AlterEnum
ALTER TYPE "public"."Source" ADD VALUE 'manual_link';

-- AlterTable
ALTER TABLE "public"."candidates" ADD COLUMN     "currentCompany" TEXT;

-- AlterTable
ALTER TABLE "public"."roles" ADD COLUMN     "aiAssessmentId" TEXT;

-- CreateTable
CREATE TABLE "public"."assessments" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "defaultRoleId" TEXT,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "allowGenericLink" BOOLEAN NOT NULL DEFAULT false,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_versions" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "status" "public"."AssessmentVersionStatus" NOT NULL DEFAULT 'draft',
    "introQuestionCount" INTEGER NOT NULL,
    "followUpMode" TEXT NOT NULL,
    "followUpMaxPerQuestion" INTEGER NOT NULL DEFAULT 1,
    "totalDurationMinutes" INTEGER NOT NULL,
    "promptConfig" JSONB NOT NULL,
    "publishedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessment_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_skills" (
    "id" TEXT NOT NULL,
    "assessmentVersionId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    "difficulty" TEXT NOT NULL,
    "timeLimitMinutes" INTEGER NOT NULL,
    "rubric" JSONB NOT NULL,

    CONSTRAINT "assessment_skills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_questions" (
    "id" TEXT NOT NULL,
    "assessmentSkillId" TEXT NOT NULL,
    "questionText" TEXT NOT NULL,
    "displayOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "assessment_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_invites" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "pinnedAssessmentVersionId" TEXT,
    "type" "public"."AssessmentInviteType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "tokenLastFour" TEXT NOT NULL,
    "sourceLabel" TEXT,
    "allowReuse" BOOLEAN NOT NULL DEFAULT false,
    "maxUses" INTEGER,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessment_invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_invite_uses" (
    "id" TEXT NOT NULL,
    "assessmentInviteId" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "resolvedAssessmentVersionId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "claimedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "public"."AssessmentInviteUseStatus" NOT NULL DEFAULT 'claimed',

    CONSTRAINT "assessment_invite_uses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_attempts" (
    "id" TEXT NOT NULL,
    "assessmentId" TEXT NOT NULL,
    "assessmentVersionId" TEXT NOT NULL,
    "assessmentInviteId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "status" "public"."AssessmentAttemptStatus" NOT NULL DEFAULT 'not_started',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "totalDurationSeconds" INTEGER,
    "overallScore" INTEGER,
    "technicalScore" INTEGER,
    "communicationScore" INTEGER,
    "summaryText" TEXT,
    "improvementAreasText" TEXT,
    "redFlagsText" TEXT,
    "reviewStatus" "public"."AssessmentAttemptReviewStatus" NOT NULL DEFAULT 'pending_packet',
    "sourceType" TEXT NOT NULL,
    "proctoringScore" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessment_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_questions" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "assessmentSkillId" TEXT,
    "parentQuestionId" TEXT,
    "questionText" TEXT NOT NULL,
    "askedAt" TIMESTAMP(3) NOT NULL,
    "responseStartedAt" TIMESTAMP(3),
    "responseEndedAt" TIMESTAMP(3),
    "transcriptSnippet" TEXT,
    "score" INTEGER,
    "evaluatorNotes" TEXT,

    CONSTRAINT "attempt_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_question_evidence" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "attemptQuestionId" TEXT NOT NULL,
    "transcriptChunkId" TEXT,
    "mediaId" TEXT,
    "proctoringEventId" TEXT,
    "evidenceType" TEXT NOT NULL,
    "startOffsetMs" INTEGER,
    "endOffsetMs" INTEGER,
    "notes" TEXT,

    CONSTRAINT "attempt_question_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_transcript_chunks" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "startedAtMs" INTEGER NOT NULL,
    "endedAtMs" INTEGER NOT NULL,
    "sequenceNumber" INTEGER NOT NULL,
    "isFinal" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "attempt_transcript_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_transcript_segments" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "speaker" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "startOffsetMs" INTEGER NOT NULL,
    "endOffsetMs" INTEGER NOT NULL,
    "firstChunkSequence" INTEGER NOT NULL,
    "lastChunkSequence" INTEGER NOT NULL,
    "status" TEXT NOT NULL,

    CONSTRAINT "attempt_transcript_segments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_media" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "storagePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "metadata" JSONB,

    CONSTRAINT "attempt_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_proctoring_events" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "detectedAt" TIMESTAMP(3) NOT NULL,
    "details" JSONB,
    "screenshotMediaId" TEXT,

    CONSTRAINT "attempt_proctoring_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_skill_evaluations" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "assessmentSkillId" TEXT NOT NULL,
    "technicalScore" INTEGER,
    "summary" TEXT,
    "strengths" TEXT,
    "gaps" TEXT,
    "rubricMatch" JSONB,
    "citationJson" JSONB,

    CONSTRAINT "attempt_skill_evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_candidate_snapshots" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "currentCompany" TEXT,
    "currentLocation" TEXT NOT NULL,
    "totalExperience" TEXT NOT NULL,
    "expectedCtc" TEXT NOT NULL,
    "resumePath" TEXT NOT NULL,
    "resumeOriginalName" TEXT NOT NULL,
    "roleTitle" TEXT,
    "platform" "public"."Platform" NOT NULL,
    "level" "public"."Level" NOT NULL,
    "snapshotJson" JSONB,

    CONSTRAINT "attempt_candidate_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_evaluation_runs" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "promptVersion" TEXT NOT NULL,
    "inputVersionHash" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "outputJson" JSONB,
    "errorMessage" TEXT,

    CONSTRAINT "assessment_evaluation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_consent_records" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "acceptedCamera" BOOLEAN NOT NULL DEFAULT false,
    "acceptedMic" BOOLEAN NOT NULL DEFAULT false,
    "acceptedScreenShare" BOOLEAN NOT NULL DEFAULT false,
    "acceptedTranscript" BOOLEAN NOT NULL DEFAULT false,
    "acceptedProctoring" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "assessment_consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_media_retention_jobs" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "jobType" TEXT NOT NULL,
    "purgeAfter" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "lockedAt" TIMESTAMP(3),
    "lockExpiresAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "errorMessage" TEXT,

    CONSTRAINT "assessment_media_retention_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_media_access_logs" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "viewerUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_media_access_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."attempt_skill_criterion_scores" (
    "id" TEXT NOT NULL,
    "attemptSkillEvaluationId" TEXT NOT NULL,
    "criterionKey" TEXT NOT NULL,
    "criterionLabel" TEXT NOT NULL,
    "score" INTEGER,
    "evidenceSummary" TEXT,

    CONSTRAINT "attempt_skill_criterion_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_attempt_jobs" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "jobType" "public"."AssessmentAttemptJobType" NOT NULL,
    "status" TEXT NOT NULL,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "lockedAt" TIMESTAMP(3),
    "lockedBy" TEXT,
    "lockExpiresAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessment_attempt_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_interview_sessions" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "sessionStatus" "public"."AssessmentInterviewSessionStatus" NOT NULL DEFAULT 'active',
    "currentPhase" TEXT NOT NULL,
    "currentQuestionIndex" INTEGER,
    "currentQuestionId" TEXT,
    "followUpUsed" BOOLEAN NOT NULL DEFAULT false,
    "heartbeatAt" TIMESTAMP(3),
    "leaseOwner" TEXT,
    "leaseExpiresAt" TIMESTAMP(3),
    "lastReconnectAt" TIMESTAMP(3),
    "lastClientEventAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assessment_interview_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."assessment_review_decisions" (
    "id" TEXT NOT NULL,
    "assessmentAttemptId" TEXT NOT NULL,
    "decision" "public"."AssessmentDecision" NOT NULL,
    "reason" TEXT,
    "reviewerNote" TEXT,
    "decidedBy" TEXT NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessment_review_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assessments_slug_key" ON "public"."assessments"("slug");

-- CreateIndex
CREATE INDEX "assessments_defaultRoleId_idx" ON "public"."assessments"("defaultRoleId");

-- CreateIndex
CREATE INDEX "assessments_isActive_idx" ON "public"."assessments"("isActive");

-- CreateIndex
CREATE INDEX "assessment_versions_assessmentId_status_idx" ON "public"."assessment_versions"("assessmentId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_versions_assessmentId_versionNumber_key" ON "public"."assessment_versions"("assessmentId", "versionNumber");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_versions_id_assessmentId_key" ON "public"."assessment_versions"("id", "assessmentId");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_versions_one_published_per_assessment" ON "public"."assessment_versions"("assessmentId") WHERE "status" = 'published';

-- CreateIndex
CREATE INDEX "assessment_skills_assessmentVersionId_idx" ON "public"."assessment_skills"("assessmentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_skills_assessmentVersionId_displayOrder_key" ON "public"."assessment_skills"("assessmentVersionId", "displayOrder");

-- CreateIndex
CREATE INDEX "assessment_questions_assessmentSkillId_isActive_idx" ON "public"."assessment_questions"("assessmentSkillId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_questions_assessmentSkillId_displayOrder_key" ON "public"."assessment_questions"("assessmentSkillId", "displayOrder");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_invites_tokenHash_key" ON "public"."assessment_invites"("tokenHash");

-- CreateIndex
CREATE INDEX "assessment_invites_assessmentId_type_idx" ON "public"."assessment_invites"("assessmentId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_invites_id_assessmentId_key" ON "public"."assessment_invites"("id", "assessmentId");

-- CreateIndex
CREATE INDEX "assessment_invites_pinnedAssessmentVersionId_idx" ON "public"."assessment_invites"("pinnedAssessmentVersionId");

-- CreateIndex
CREATE INDEX "assessment_invites_revokedAt_expiresAt_idx" ON "public"."assessment_invites"("revokedAt", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_invite_uses_assessmentAttemptId_key" ON "public"."assessment_invite_uses"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "assessment_invite_uses_assessmentInviteId_status_idx" ON "public"."assessment_invite_uses"("assessmentInviteId", "status");

-- CreateIndex
CREATE INDEX "assessment_invite_uses_assessmentId_claimedAt_idx" ON "public"."assessment_invite_uses"("assessmentId", "claimedAt");

-- CreateIndex
CREATE INDEX "assessment_invite_uses_candidateId_claimedAt_idx" ON "public"."assessment_invite_uses"("candidateId", "claimedAt");

-- CreateIndex
CREATE INDEX "assessment_invite_uses_resolvedAssessmentVersionId_idx" ON "public"."assessment_invite_uses"("resolvedAssessmentVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_attempts_id_assessmentId_candidateId_key" ON "public"."assessment_attempts"("id", "assessmentId", "candidateId");

-- CreateIndex
CREATE INDEX "assessment_attempts_assessmentId_status_idx" ON "public"."assessment_attempts"("assessmentId", "status");

-- CreateIndex
CREATE INDEX "assessment_attempts_candidateId_status_idx" ON "public"."assessment_attempts"("candidateId", "status");

-- CreateIndex
CREATE INDEX "assessment_attempts_reviewStatus_completedAt_idx" ON "public"."assessment_attempts"("reviewStatus", "completedAt");

-- CreateIndex
CREATE INDEX "assessment_attempts_assessmentVersionId_idx" ON "public"."assessment_attempts"("assessmentVersionId");

-- CreateIndex
CREATE INDEX "assessment_attempts_assessmentInviteId_idx" ON "public"."assessment_attempts"("assessmentInviteId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_questions_id_assessmentAttemptId_key" ON "public"."attempt_questions"("id", "assessmentAttemptId");

-- CreateIndex
CREATE INDEX "attempt_questions_assessmentAttemptId_askedAt_idx" ON "public"."attempt_questions"("assessmentAttemptId", "askedAt");

-- CreateIndex
CREATE INDEX "attempt_questions_assessmentSkillId_idx" ON "public"."attempt_questions"("assessmentSkillId");

-- CreateIndex
CREATE INDEX "attempt_questions_parentQuestionId_idx" ON "public"."attempt_questions"("parentQuestionId");

-- CreateIndex
CREATE INDEX "attempt_question_evidence_assessmentAttemptId_idx" ON "public"."attempt_question_evidence"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "attempt_question_evidence_attemptQuestionId_idx" ON "public"."attempt_question_evidence"("attemptQuestionId");

-- CreateIndex
CREATE INDEX "attempt_question_evidence_transcriptChunkId_idx" ON "public"."attempt_question_evidence"("transcriptChunkId");

-- CreateIndex
CREATE INDEX "attempt_question_evidence_mediaId_idx" ON "public"."attempt_question_evidence"("mediaId");

-- CreateIndex
CREATE INDEX "attempt_question_evidence_proctoringEventId_idx" ON "public"."attempt_question_evidence"("proctoringEventId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_transcript_chunks_id_assessmentAttemptId_key" ON "public"."attempt_transcript_chunks"("id", "assessmentAttemptId");

-- CreateIndex
CREATE INDEX "attempt_transcript_chunks_assessmentAttemptId_startedAtMs_idx" ON "public"."attempt_transcript_chunks"("assessmentAttemptId", "startedAtMs");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_transcript_chunks_assessmentAttemptId_sequenceNumbe_key" ON "public"."attempt_transcript_chunks"("assessmentAttemptId", "sequenceNumber");

-- CreateIndex
CREATE INDEX "attempt_transcript_segments_assessmentAttemptId_startOffset_idx" ON "public"."attempt_transcript_segments"("assessmentAttemptId", "startOffsetMs");

-- CreateIndex
CREATE INDEX "attempt_transcript_segments_assessmentAttemptId_firstChunkS_idx" ON "public"."attempt_transcript_segments"("assessmentAttemptId", "firstChunkSequence", "lastChunkSequence");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_media_id_assessmentAttemptId_key" ON "public"."attempt_media"("id", "assessmentAttemptId");

-- CreateIndex
CREATE INDEX "attempt_media_assessmentAttemptId_type_idx" ON "public"."attempt_media"("assessmentAttemptId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_proctoring_events_id_assessmentAttemptId_key" ON "public"."attempt_proctoring_events"("id", "assessmentAttemptId");

-- CreateIndex
CREATE INDEX "attempt_proctoring_events_assessmentAttemptId_detectedAt_idx" ON "public"."attempt_proctoring_events"("assessmentAttemptId", "detectedAt");

-- CreateIndex
CREATE INDEX "attempt_proctoring_events_screenshotMediaId_idx" ON "public"."attempt_proctoring_events"("screenshotMediaId");

-- CreateIndex
CREATE INDEX "attempt_skill_evaluations_assessmentSkillId_idx" ON "public"."attempt_skill_evaluations"("assessmentSkillId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_skill_evaluations_assessmentAttemptId_assessmentSki_key" ON "public"."attempt_skill_evaluations"("assessmentAttemptId", "assessmentSkillId");

-- CreateIndex
CREATE UNIQUE INDEX "attempt_candidate_snapshots_assessmentAttemptId_key" ON "public"."attempt_candidate_snapshots"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "assessment_evaluation_runs_assessmentAttemptId_startedAt_idx" ON "public"."assessment_evaluation_runs"("assessmentAttemptId", "startedAt");

-- CreateIndex
CREATE INDEX "assessment_evaluation_runs_status_startedAt_idx" ON "public"."assessment_evaluation_runs"("status", "startedAt");

-- CreateIndex
CREATE INDEX "assessment_consent_records_assessmentAttemptId_acceptedAt_idx" ON "public"."assessment_consent_records"("assessmentAttemptId", "acceptedAt");

-- CreateIndex
CREATE INDEX "assessment_media_retention_jobs_status_purgeAfter_idx" ON "public"."assessment_media_retention_jobs"("status", "purgeAfter");

-- CreateIndex
CREATE INDEX "assessment_media_retention_jobs_assessmentAttemptId_idx" ON "public"."assessment_media_retention_jobs"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "assessment_media_access_logs_assessmentAttemptId_occurredAt_idx" ON "public"."assessment_media_access_logs"("assessmentAttemptId", "occurredAt");

-- CreateIndex
CREATE INDEX "assessment_media_access_logs_mediaId_occurredAt_idx" ON "public"."assessment_media_access_logs"("mediaId", "occurredAt");

-- CreateIndex
CREATE INDEX "attempt_skill_criterion_scores_attemptSkillEvaluationId_idx" ON "public"."attempt_skill_criterion_scores"("attemptSkillEvaluationId");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_attempt_jobs_idempotencyKey_key" ON "public"."assessment_attempt_jobs"("idempotencyKey");

-- CreateIndex
CREATE INDEX "assessment_attempt_jobs_assessmentAttemptId_jobType_idx" ON "public"."assessment_attempt_jobs"("assessmentAttemptId", "jobType");

-- CreateIndex
CREATE INDEX "assessment_attempt_jobs_status_lockExpiresAt_lockedAt_idx" ON "public"."assessment_attempt_jobs"("status", "lockExpiresAt", "lockedAt");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_interview_sessions_assessmentAttemptId_key" ON "public"."assessment_interview_sessions"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "assessment_interview_sessions_sessionStatus_heartbeatAt_idx" ON "public"."assessment_interview_sessions"("sessionStatus", "heartbeatAt");

-- CreateIndex
CREATE INDEX "assessment_interview_sessions_currentQuestionId_idx" ON "public"."assessment_interview_sessions"("currentQuestionId");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_review_decisions_assessmentAttemptId_key" ON "public"."assessment_review_decisions"("assessmentAttemptId");

-- CreateIndex
CREATE INDEX "assessment_review_decisions_decision_decidedAt_idx" ON "public"."assessment_review_decisions"("decision", "decidedAt");

-- CreateIndex
CREATE INDEX "roles_aiAssessmentId_idx" ON "public"."roles"("aiAssessmentId");

-- AddForeignKey
ALTER TABLE "public"."roles" ADD CONSTRAINT "roles_aiAssessmentId_fkey" FOREIGN KEY ("aiAssessmentId") REFERENCES "public"."assessments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessments" ADD CONSTRAINT "assessments_defaultRoleId_fkey" FOREIGN KEY ("defaultRoleId") REFERENCES "public"."roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_versions" ADD CONSTRAINT "assessment_versions_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "public"."assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_skills" ADD CONSTRAINT "assessment_skills_assessmentVersionId_fkey" FOREIGN KEY ("assessmentVersionId") REFERENCES "public"."assessment_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_questions" ADD CONSTRAINT "assessment_questions_assessmentSkillId_fkey" FOREIGN KEY ("assessmentSkillId") REFERENCES "public"."assessment_skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invites" ADD CONSTRAINT "assessment_invites_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "public"."assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invites" ADD CONSTRAINT "assessment_invites_pinnedAssessmentVersionId_assessmentId_fkey" FOREIGN KEY ("pinnedAssessmentVersionId", "assessmentId") REFERENCES "public"."assessment_versions"("id", "assessmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invite_uses" ADD CONSTRAINT "assessment_invite_uses_assessmentInviteId_assessmentId_fkey" FOREIGN KEY ("assessmentInviteId", "assessmentId") REFERENCES "public"."assessment_invites"("id", "assessmentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invite_uses" ADD CONSTRAINT "assessment_invite_uses_resolvedAssessmentVersionId_assessmentId_fkey" FOREIGN KEY ("resolvedAssessmentVersionId", "assessmentId") REFERENCES "public"."assessment_versions"("id", "assessmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invite_uses" ADD CONSTRAINT "assessment_invite_uses_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_invite_uses" ADD CONSTRAINT "assessment_invite_uses_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessmentVersionId_assessmentId_fkey" FOREIGN KEY ("assessmentVersionId", "assessmentId") REFERENCES "public"."assessment_versions"("id", "assessmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessmentInviteId_assessmentId_fkey" FOREIGN KEY ("assessmentInviteId", "assessmentId") REFERENCES "public"."assessment_invites"("id", "assessmentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_attempts" ADD CONSTRAINT "assessment_attempts_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_questions" ADD CONSTRAINT "attempt_questions_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_questions" ADD CONSTRAINT "attempt_questions_assessmentSkillId_fkey" FOREIGN KEY ("assessmentSkillId") REFERENCES "public"."assessment_skills"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_questions" ADD CONSTRAINT "attempt_questions_parentQuestionId_assessmentAttemptId_fkey" FOREIGN KEY ("parentQuestionId", "assessmentAttemptId") REFERENCES "public"."attempt_questions"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_question_evidence" ADD CONSTRAINT "attempt_question_evidence_attemptQuestionId_assessmentAttemptId_fkey" FOREIGN KEY ("attemptQuestionId", "assessmentAttemptId") REFERENCES "public"."attempt_questions"("id", "assessmentAttemptId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_question_evidence" ADD CONSTRAINT "attempt_question_evidence_transcriptChunkId_assessmentAttem_fkey" FOREIGN KEY ("transcriptChunkId", "assessmentAttemptId") REFERENCES "public"."attempt_transcript_chunks"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_question_evidence" ADD CONSTRAINT "attempt_question_evidence_mediaId_assessmentAttemptId_fkey" FOREIGN KEY ("mediaId", "assessmentAttemptId") REFERENCES "public"."attempt_media"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_question_evidence" ADD CONSTRAINT "attempt_question_evidence_proctoringEventId_assessmentAt_fkey" FOREIGN KEY ("proctoringEventId", "assessmentAttemptId") REFERENCES "public"."attempt_proctoring_events"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_transcript_chunks" ADD CONSTRAINT "attempt_transcript_chunks_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_transcript_segments" ADD CONSTRAINT "attempt_transcript_segments_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_media" ADD CONSTRAINT "attempt_media_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_proctoring_events" ADD CONSTRAINT "attempt_proctoring_events_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_proctoring_events" ADD CONSTRAINT "attempt_proctoring_events_screenshotMediaId_assessmentAt_fkey" FOREIGN KEY ("screenshotMediaId", "assessmentAttemptId") REFERENCES "public"."attempt_media"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_skill_evaluations" ADD CONSTRAINT "attempt_skill_evaluations_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_skill_evaluations" ADD CONSTRAINT "attempt_skill_evaluations_assessmentSkillId_fkey" FOREIGN KEY ("assessmentSkillId") REFERENCES "public"."assessment_skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_candidate_snapshots" ADD CONSTRAINT "attempt_candidate_snapshots_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_evaluation_runs" ADD CONSTRAINT "assessment_evaluation_runs_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_consent_records" ADD CONSTRAINT "assessment_consent_records_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_media_retention_jobs" ADD CONSTRAINT "assessment_media_retention_jobs_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_media_access_logs" ADD CONSTRAINT "assessment_media_access_logs_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_media_access_logs" ADD CONSTRAINT "assessment_media_access_logs_mediaId_assessmentAttemptId_fkey" FOREIGN KEY ("mediaId", "assessmentAttemptId") REFERENCES "public"."attempt_media"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_media_access_logs" ADD CONSTRAINT "assessment_media_access_logs_viewerUserId_fkey" FOREIGN KEY ("viewerUserId") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."attempt_skill_criterion_scores" ADD CONSTRAINT "attempt_skill_criterion_scores_attemptSkillEvaluationId_fkey" FOREIGN KEY ("attemptSkillEvaluationId") REFERENCES "public"."attempt_skill_evaluations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_attempt_jobs" ADD CONSTRAINT "assessment_attempt_jobs_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_interview_sessions" ADD CONSTRAINT "assessment_interview_sessions_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_interview_sessions" ADD CONSTRAINT "assessment_interview_sessions_currentQuestionId_assessmen_fkey" FOREIGN KEY ("currentQuestionId", "assessmentAttemptId") REFERENCES "public"."attempt_questions"("id", "assessmentAttemptId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_review_decisions" ADD CONSTRAINT "assessment_review_decisions_assessmentAttemptId_fkey" FOREIGN KEY ("assessmentAttemptId") REFERENCES "public"."assessment_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."assessment_review_decisions" ADD CONSTRAINT "assessment_review_decisions_decidedBy_fkey" FOREIGN KEY ("decidedBy") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateFunction
CREATE OR REPLACE FUNCTION "public"."guard_assessment_invite_use_attempt_lineage"()
RETURNS TRIGGER AS $$
DECLARE
    attempt_assessment_id TEXT;
    attempt_assessment_version_id TEXT;
    attempt_assessment_invite_id TEXT;
    attempt_candidate_id TEXT;
BEGIN
    SELECT "assessmentId", "assessmentVersionId", "assessmentInviteId", "candidateId"
    INTO attempt_assessment_id, attempt_assessment_version_id, attempt_assessment_invite_id, attempt_candidate_id
    FROM "public"."assessment_attempts"
    WHERE "id" = NEW."assessmentAttemptId";

    IF attempt_assessment_id IS NULL THEN
        RAISE EXCEPTION 'assessment_invite_uses requires an existing assessment_attempt';
    END IF;

    IF attempt_assessment_id IS DISTINCT FROM NEW."assessmentId"
       OR attempt_assessment_version_id IS DISTINCT FROM NEW."resolvedAssessmentVersionId"
       OR attempt_assessment_invite_id IS DISTINCT FROM NEW."assessmentInviteId"
       OR attempt_candidate_id IS DISTINCT FROM NEW."candidateId" THEN
        RAISE EXCEPTION 'assessment_invite_uses attempt lineage must match assessment_attempts';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateFunction
CREATE OR REPLACE FUNCTION "public"."guard_assessment_attempt_lineage_write"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."assessmentId" IS DISTINCT FROM OLD."assessmentId"
       OR NEW."assessmentVersionId" IS DISTINCT FROM OLD."assessmentVersionId"
       OR NEW."assessmentInviteId" IS DISTINCT FROM OLD."assessmentInviteId"
       OR NEW."candidateId" IS DISTINCT FROM OLD."candidateId" THEN
        RAISE EXCEPTION 'assessment_attempt lineage fields are immutable';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateFunction
CREATE OR REPLACE FUNCTION "public"."guard_assessment_attempt_review_status_write"()
RETURNS TRIGGER AS $$
BEGIN
    IF pg_trigger_depth() = 0 THEN
        IF NEW."reviewStatus" IN ('passed', 'failed') THEN
            RAISE EXCEPTION 'assessment_attempts.reviewStatus is derived from assessment_review_decisions';
        END IF;

        IF TG_OP = 'UPDATE'
           AND OLD."reviewStatus" IN ('passed', 'failed')
           AND NEW."reviewStatus" IS DISTINCT FROM OLD."reviewStatus" THEN
            RAISE EXCEPTION 'assessment_attempts.reviewStatus is derived from assessment_review_decisions';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateFunction
CREATE OR REPLACE FUNCTION "public"."guard_assessment_review_decision_reassignment"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."assessmentAttemptId" IS DISTINCT FROM OLD."assessmentAttemptId" THEN
        RAISE EXCEPTION 'assessment_review_decisions cannot be reassigned to a different assessment_attempt';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateFunction
CREATE OR REPLACE FUNCTION "public"."sync_assessment_attempt_review_status"()
RETURNS TRIGGER AS $$
DECLARE
    target_attempt_id TEXT;
    target_status "public"."AssessmentAttemptReviewStatus";
BEGIN
    IF TG_OP = 'DELETE' THEN
        target_attempt_id := OLD."assessmentAttemptId";
        target_status := 'ready_for_review';
    ELSE
        target_attempt_id := NEW."assessmentAttemptId";

        SELECT "reviewStatus"
        INTO target_status
        FROM "public"."assessment_attempts"
        WHERE "id" = target_attempt_id
        FOR UPDATE;

        IF target_status IS NULL THEN
            RAISE EXCEPTION 'assessment_attempt % missing for review decision', target_attempt_id;
        END IF;

        IF target_status = 'pending_packet' THEN
            RAISE EXCEPTION 'assessment_review_decisions require a ready review packet';
        END IF;

        target_status := CASE NEW."decision"
            WHEN 'pass' THEN 'passed'
            ELSE 'failed'
        END;
    END IF;

    UPDATE "public"."assessment_attempts"
    SET "reviewStatus" = target_status,
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE "id" = target_attempt_id;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- CreateTrigger
CREATE TRIGGER "assessment_invite_use_attempt_lineage_guard"
BEFORE INSERT OR UPDATE OF "assessmentAttemptId", "assessmentId", "resolvedAssessmentVersionId", "assessmentInviteId", "candidateId" ON "public"."assessment_invite_uses"
FOR EACH ROW
EXECUTE FUNCTION "public"."guard_assessment_invite_use_attempt_lineage"();

-- CreateTrigger
CREATE TRIGGER "assessment_attempt_lineage_guard"
BEFORE UPDATE OF "assessmentId", "assessmentVersionId", "assessmentInviteId", "candidateId" ON "public"."assessment_attempts"
FOR EACH ROW
EXECUTE FUNCTION "public"."guard_assessment_attempt_lineage_write"();

-- CreateTrigger
CREATE TRIGGER "assessment_attempt_review_status_guard"
BEFORE INSERT OR UPDATE OF "reviewStatus" ON "public"."assessment_attempts"
FOR EACH ROW
EXECUTE FUNCTION "public"."guard_assessment_attempt_review_status_write"();

-- CreateTrigger
CREATE TRIGGER "assessment_review_decision_reassignment_guard"
BEFORE UPDATE OF "assessmentAttemptId" ON "public"."assessment_review_decisions"
FOR EACH ROW
EXECUTE FUNCTION "public"."guard_assessment_review_decision_reassignment"();

-- CreateTrigger
CREATE TRIGGER "assessment_review_decision_status_sync"
AFTER INSERT OR UPDATE OR DELETE ON "public"."assessment_review_decisions"
FOR EACH ROW
EXECUTE FUNCTION "public"."sync_assessment_attempt_review_status"();
