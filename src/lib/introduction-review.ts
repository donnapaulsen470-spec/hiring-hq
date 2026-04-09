const INTRODUCTION_REVIEW_CHECKLIST_FIELDS = [
  "ziaReviewChecklistCommunication",
  "ziaReviewChecklistExperience",
  "ziaReviewChecklistDepth",
  "ziaReviewChecklistLogistics",
  "ziaReviewChecklistRecommendation",
] as const;

export function getIntroductionReviewApprovalError(stage: string, formData: FormData) {
  if (stage !== "zia_review") {
    return null;
  }

  const checklistComplete = INTRODUCTION_REVIEW_CHECKLIST_FIELDS.every(
    (field) => String(formData.get(field) ?? "").trim() === "confirmed",
  );

  if (!checklistComplete) {
    return "Complete the Introduction Call checklist before approving";
  }

  const reviewNote = String(formData.get("ziaReviewNote") ?? "").trim();
  if (reviewNote.length < 20) {
    return "Add a short introduction review note before approving";
  }

  return null;
}
