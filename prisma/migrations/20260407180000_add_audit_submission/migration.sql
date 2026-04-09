-- CreateTable
CREATE TABLE "candidate_audit_submissions" (
    "id" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "tokenHash" TEXT,
    "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
    "tokenUsedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidate_audit_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "candidate_audit_files" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "candidate_audit_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "candidate_audit_submissions_candidateId_key" ON "candidate_audit_submissions"("candidateId");

-- CreateIndex
CREATE UNIQUE INDEX "candidate_audit_submissions_tokenHash_key" ON "candidate_audit_submissions"("tokenHash");

-- CreateIndex
CREATE INDEX "candidate_audit_submissions_tokenExpiresAt_idx" ON "candidate_audit_submissions"("tokenExpiresAt");

-- CreateIndex
CREATE INDEX "candidate_audit_files_submissionId_idx" ON "candidate_audit_files"("submissionId");

-- AddForeignKey
ALTER TABLE "candidate_audit_submissions" ADD CONSTRAINT "candidate_audit_submissions_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "candidate_audit_files" ADD CONSTRAINT "candidate_audit_files_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "candidate_audit_submissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
