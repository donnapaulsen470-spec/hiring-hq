export const MIN_ATTEMPT_REVIEW_NOTE_LENGTH = 15;

export function getInterviewReviewApprovalError(stage: string, formData: FormData) {
  if (stage !== "interview_review" && stage !== "interview_pending") {
    return null;
  }

  const checklistFields = [
    "aiReviewChecklistScore",
    "aiReviewChecklistTranscript",
    "aiReviewChecklistRecommendation",
  ];

  const checklistComplete = checklistFields.every((field) => String(formData.get(field) ?? "").trim() === "confirmed");
  if (!checklistComplete) {
    return "Complete AI Review checklist to approve candidate";
  }

  const reviewerNote = String(formData.get("reviewerNote") ?? "").trim();
  if (reviewerNote.length < MIN_ATTEMPT_REVIEW_NOTE_LENGTH) {
    return "Add a short reviewer note before approving candidate";
  }

  return null;
}

export function getAttemptReviewDecisionError(formData: FormData) {
  const decision = String(formData.get("decision") ?? "").trim();
  if (decision !== "pass" && decision !== "fail") {
    return "Choose pass or fail before saving this decision";
  }

  const reviewerNote = String(formData.get("reviewerNote") ?? "").trim();
  if (reviewerNote.length < MIN_ATTEMPT_REVIEW_NOTE_LENGTH) {
    return "Add a short reviewer note before saving this decision";
  }

  return null;
}
