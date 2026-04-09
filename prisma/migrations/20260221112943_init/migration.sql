-- CreateEnum
CREATE TYPE "public"."UserRole" AS ENUM ('admin', 'reviewer');

-- CreateEnum
CREATE TYPE "public"."Platform" AS ENUM ('meta', 'google', 'both');

-- CreateEnum
CREATE TYPE "public"."Level" AS ENUM ('junior', 'senior');

-- CreateEnum
CREATE TYPE "public"."Source" AS ENUM ('linkedin', 'referral', 'cold_outreach', 'job_board', 'other');

-- CreateEnum
CREATE TYPE "public"."RoleStatus" AS ENUM ('open', 'paused', 'closed');

-- CreateEnum
CREATE TYPE "public"."EmailStatus" AS ENUM ('sent', 'failed');

-- CreateTable
CREATE TABLE "public"."users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "public"."UserRole" NOT NULL DEFAULT 'reviewer',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."roles" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "platform" "public"."Platform" NOT NULL,
    "level" "public"."Level" NOT NULL,
    "location" TEXT NOT NULL,
    "salaryMin" INTEGER NOT NULL,
    "salaryMax" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "requirements" TEXT NOT NULL,
    "headcount" INTEGER NOT NULL,
    "filledCount" INTEGER NOT NULL DEFAULT 0,
    "status" "public"."RoleStatus" NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."candidates" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "platform" "public"."Platform" NOT NULL,
    "level" "public"."Level" NOT NULL,
    "currentLocation" TEXT NOT NULL,
    "willingToRelocate" BOOLEAN NOT NULL DEFAULT false,
    "totalExperience" TEXT NOT NULL,
    "relevantExperience" TEXT,
    "hasAgencyExperience" BOOLEAN NOT NULL DEFAULT false,
    "hasNicheExperience" BOOLEAN NOT NULL DEFAULT false,
    "currentCtc" TEXT,
    "expectedCtc" TEXT NOT NULL,
    "noticePeriod" TEXT,
    "linkedinUrl" TEXT,
    "portfolioUrl" TEXT,
    "resumePath" TEXT NOT NULL,
    "resumeOriginalName" TEXT NOT NULL,
    "source" "public"."Source" NOT NULL DEFAULT 'other',
    "referredBy" TEXT,
    "coverNote" TEXT,
    "stage" TEXT NOT NULL DEFAULT 'applied',
    "stageUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rejectedAt" TIMESTAMP(3),
    "rejectedStage" TEXT,
    "rejectionReason" TEXT,
    "monicaScore" INTEGER,
    "monicaEvaluation" JSONB,
    "scoredAt" TIMESTAMP(3),
    "interviewLink" TEXT,
    "interviewSentAt" TIMESTAMP(3),
    "interviewRemindedAt" TIMESTAMP(3),
    "interviewCompletedAt" TIMESTAMP(3),
    "interviewNotes" TEXT,
    "ziaCallScheduledAt" TIMESTAMP(3),
    "ziaCallLink" TEXT,
    "ziaCallCompletedAt" TIMESTAMP(3),
    "ziaFeedback" TEXT,
    "ndaSentAt" TIMESTAMP(3),
    "ndaSignedAt" TIMESTAMP(3),
    "auditBrand" TEXT,
    "auditSentAt" TIMESTAMP(3),
    "auditDeadline" TIMESTAMP(3),
    "auditSubmittedAt" TIMESTAMP(3),
    "auditFeedback" TEXT,
    "offerSentAt" TIMESTAMP(3),
    "offerDetails" JSONB,
    "offerAcceptedAt" TIMESTAMP(3),
    "humanNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."email_templates" (
    "id" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "bodyHtml" TEXT NOT NULL,
    "variables" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "email_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."email_log" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "public"."EmailStatus" NOT NULL DEFAULT 'sent',
    "errorMessage" TEXT,

    CONSTRAINT "email_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."stage_history" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "fromStage" TEXT,
    "toStage" TEXT NOT NULL,
    "changedBy" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stage_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."app_settings" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "public"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "candidates_email_key" ON "public"."candidates"("email");

-- CreateIndex
CREATE INDEX "candidates_stage_idx" ON "public"."candidates"("stage");

-- CreateIndex
CREATE INDEX "candidates_platform_idx" ON "public"."candidates"("platform");

-- CreateIndex
CREATE INDEX "candidates_level_idx" ON "public"."candidates"("level");

-- CreateIndex
CREATE INDEX "candidates_createdAt_idx" ON "public"."candidates"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "email_templates_templateKey_key" ON "public"."email_templates"("templateKey");

-- CreateIndex
CREATE INDEX "email_log_candidateId_idx" ON "public"."email_log"("candidateId");

-- CreateIndex
CREATE INDEX "stage_history_candidateId_idx" ON "public"."stage_history"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "app_settings_key_key" ON "public"."app_settings"("key");

-- AddForeignKey
ALTER TABLE "public"."email_templates" ADD CONSTRAINT "email_templates_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "public"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."email_log" ADD CONSTRAINT "email_log_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."stage_history" ADD CONSTRAINT "stage_history_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
