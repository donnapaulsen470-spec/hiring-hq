const STAGE_ROUTE_ERROR_MESSAGES = {
  candidate_not_found: "Candidate not found",
  nda_pending: "NDA is pending candidate acceptance",
  ai_interview_auto: "AI interview moves automatically after completion or review",
  ai_review_checklist_incomplete: "Complete AI Review checklist to approve candidate",
  ai_review_note_required: "Add a short reviewer note before approving candidate",
  introduction_review_checklist_incomplete: "Complete the Introduction Call checklist before approving",
  introduction_review_note_required: "Add a short introduction review note before approving",
  founder_review_next_stage_required: "Choose the next step after founder review before approving",
  background_verification_incomplete: "Background verification must be complete before sending Letter of Intent",
  loi_fields_required: "Letter of Intent fields are required",
  invalid_work_location_mode: "Invalid work location mode",
  queue_email_admin_only: "Only admins can queue emails",
  final_outcome_requires_action: "Use Approve or Reject action for final outcomes",
  manual_stage_change_not_allowed: "Manual stage change is not allowed for this transition",
  audit_brand_required: "Audit brand is required before starting audit",
  stage_update_failed: "Stage update failed. Please try again.",
} as const;

const STAGE_ROUTE_ERROR_CODES_BY_MESSAGE = new Map<string, keyof typeof STAGE_ROUTE_ERROR_MESSAGES>([
  ["Candidate not found", "candidate_not_found"],
  ["NDA is pending candidate acceptance", "nda_pending"],
  ["AI interview moves automatically after completion or review", "ai_interview_auto"],
  ["Complete AI Review checklist to approve candidate", "ai_review_checklist_incomplete"],
  ["Add a short reviewer note before approving candidate", "ai_review_note_required"],
  ["Complete the Introduction Call checklist before approving", "introduction_review_checklist_incomplete"],
  ["Add a short introduction review note before approving", "introduction_review_note_required"],
  ["Choose the next step after founder review before approving", "founder_review_next_stage_required"],
  ["Background verification must be complete before sending Letter of Intent", "background_verification_incomplete"],
  ["Letter of Intent fields are required", "loi_fields_required"],
  ["Invalid work location mode", "invalid_work_location_mode"],
  ["Only admins can queue emails", "queue_email_admin_only"],
  ["Use Approve or Reject action for final outcomes", "final_outcome_requires_action"],
  ["Manual stage change is not allowed for this transition", "manual_stage_change_not_allowed"],
  ["Audit brand is required before starting audit", "audit_brand_required"],
]);

export type StageRouteErrorCode = keyof typeof STAGE_ROUTE_ERROR_MESSAGES;

export function getStageRouteErrorCode(error: unknown): StageRouteErrorCode {
  if (error instanceof Error) {
    return STAGE_ROUTE_ERROR_CODES_BY_MESSAGE.get(error.message) ?? "stage_update_failed";
  }

  return "stage_update_failed";
}

export function getStageRouteErrorMessage(code: string) {
  return STAGE_ROUTE_ERROR_MESSAGES[code as StageRouteErrorCode] ?? null;
}
