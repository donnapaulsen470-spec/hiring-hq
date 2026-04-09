export const AI_INTERVIEW_EXPIRY_REJECTION_REASON = "AI interview not completed in 14 days";

export const MAX_AI_INTERVIEW_RESTARTS = 1;

export function canRestartAiInterviewExpiryCandidate(input: {
  stage: string;
  rejectedStage: string | null;
  rejectionReason: string | null;
  previousRestartCount?: number;
}) {
  if (input.stage !== "rejected") return false;
  if (input.rejectedStage !== "ai_interview") return false;
  if (input.rejectionReason?.trim() !== AI_INTERVIEW_EXPIRY_REJECTION_REASON) return false;
  if ((input.previousRestartCount ?? 0) >= MAX_AI_INTERVIEW_RESTARTS) return false;
  return true;
}
