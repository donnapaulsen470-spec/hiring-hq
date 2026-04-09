type CompletionStageInput = {
  hasInternalAttempt: boolean;
  hasLegacyInterviewLink: boolean;
};

type VeloxCompletionInput = {
  hasInternalAttempt: boolean;
};

type InternalAssessmentFlowInput = {
  roleAiAssessmentId: string | null | undefined;
};

type InterviewPendingBypassInput = {
  hasInternalAttempt: boolean;
  allowRecoveryBypass?: boolean;
};

export function isInternalAiInterviewLink(interviewLink: string | null | undefined) {
  const value = interviewLink?.trim() ?? "";
  if (!value) {
    return false;
  }

  if (/\/ai-interview\//.test(value)) {
    return true;
  }

  if (value.startsWith("/interview/")) {
    return true;
  }

  return /localhost:3001.*\/interview\//i.test(value);
}

export function getCompletionStage(input: CompletionStageInput) {
  if (input.hasInternalAttempt || !input.hasLegacyInterviewLink) {
    return "interview_pending" as const;
  }

  return "interview_review" as const;
}

export function canVeloxApplyCompletion(input: VeloxCompletionInput) {
  return !input.hasInternalAttempt;
}

export function shouldUseInternalAssessmentFlow(input: InternalAssessmentFlowInput) {
  return Boolean(input.roleAiAssessmentId?.trim());
}

export function canReviewerBypassInterviewPending(input: InterviewPendingBypassInput) {
  if (!input.hasInternalAttempt) {
    return true;
  }

  return Boolean(input.allowRecoveryBypass);
}
