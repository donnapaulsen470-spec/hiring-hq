-- AlterTable
ALTER TABLE "candidates" ADD COLUMN "technicalReviewerSlug" TEXT;
ALTER TABLE "candidates" ADD COLUMN "technicalReviewScheduledAt" TIMESTAMP(3);
ALTER TABLE "candidates" ADD COLUMN "technicalReviewLink" TEXT;
ALTER TABLE "candidates" ADD COLUMN "technicalReviewCompletedAt" TIMESTAMP(3);
