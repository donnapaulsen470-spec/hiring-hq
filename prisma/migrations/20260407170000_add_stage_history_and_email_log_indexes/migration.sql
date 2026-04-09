CREATE INDEX "email_log_candidateId_sentAt_idx" ON "email_log"("candidateId", "sentAt");

CREATE INDEX "stage_history_candidateId_createdAt_idx" ON "stage_history"("candidateId", "createdAt");
