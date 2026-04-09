/** Static fallback — prefer DB settings via getSetting("company_name") etc. */
export const BRAND_DEFAULTS = {
  name: "Hiring HQ",
  primary: "#004AAD",
  light: "#E6EFF9",
};

/** @deprecated Use BRAND_DEFAULTS or getSetting("brand_primary_color") */
export const BRAND = BRAND_DEFAULTS;

export const PIPELINE_STAGES = [
  "applied",
  "ai_interview",
  "interview_pending",
  "interview_review",
  "zia_call",
  "zia_review",
  "nda_audit",
  "audit_pending",
  "audit_review",
  "technical_review",
  "founder_call",
  "founder_review",
  "founder_call_2",
  "background_verification",
  "offer",
  "hired",
  "rejected",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];
export type ActivePipelineStage = Exclude<PipelineStage, "hired" | "rejected">;

export const STAGE_OPTIONS = PIPELINE_STAGES.filter(
  (stage): stage is ActivePipelineStage => stage !== "hired" && stage !== "rejected",
);
/** Static fallback — prefer DB setting "monica_email_account". */
export const CONTACT_EMAIL = "team@sampleco.local";

const ACTIVE_PIPELINE_STAGES = STAGE_OPTIONS;
const PIPELINE_STAGE_ORDER = ACTIVE_PIPELINE_STAGES;
const PIPELINE_STAGE_ORDER_INDEX = new Map(PIPELINE_STAGE_ORDER.map((stage, index) => [stage, index]));
const BOARD_APPROVE_STAGES = new Set<PipelineStage>(["applied"]);

export const STAGE_LABELS: Record<string, string> = {
  applied: "Applied",
  ai_interview: "AI Interview",
  interview_pending: "Interview Pending",
  interview_review: "AI Review",
  zia_call: "Introduction Call",
  zia_review: "Introduction Review",
  nda_audit: "NDA",
  audit_pending: "Audit In Progress",
  audit_review: "Audit Review",
  founder_call: "Founder Call",
  founder_review: "Founder Review",
  technical_review: "Technical Review",
  founder_call_2: "Founder Call 2",
  background_verification: "Background Verification",
  offer: "Letter of Intent",
  hired: "Hired",
  rejected: "Rejected",
};

export const REVIEW_STAGES = [
  "interview_review",
  "zia_review",
  "audit_review",
  "founder_review",
  "technical_review",
  "background_verification",
];

export function isKnownPipelineStage(stage: string): stage is PipelineStage {
  return PIPELINE_STAGES.includes(stage as PipelineStage);
}

export function canApproveFromPipelineBoard(stage: string) {
  return isKnownPipelineStage(stage) && BOARD_APPROVE_STAGES.has(stage);
}

export function getManualForwardStageOptions(input: {
  currentStage: string;
  hasInternalAiInterviewAttempt?: boolean;
}) {
  if (!isKnownPipelineStage(input.currentStage) || input.currentStage === "hired" || input.currentStage === "rejected") {
    return [] as PipelineStage[];
  }

  switch (input.currentStage) {
    case "applied":
      return ["ai_interview"];
    case "ai_interview":
      return input.hasInternalAiInterviewAttempt ? ["interview_pending"] : ["interview_pending", "interview_review"];
    case "interview_pending":
      return ["interview_review"];
    case "interview_review":
      return ["zia_call"];
    case "zia_call":
      return ["zia_review"];
    case "zia_review":
      return ["nda_audit"];
    case "nda_audit":
      return ["audit_pending"];
    case "audit_pending":
      return ["audit_review"];
    case "audit_review":
      return ["technical_review"];
    case "technical_review":
      return ["founder_call"];
    case "founder_call":
      return ["founder_review"];
    case "founder_review":
      return ["background_verification", "founder_call_2"];
    case "founder_call_2":
      return ["background_verification"];
    case "background_verification":
      return [];
    case "offer":
      return [];
    default:
      return [];
  }
}

export function canManuallyMoveStage(input: {
  currentStage: string;
  targetStage: string;
  hasInternalAiInterviewAttempt?: boolean;
}) {
  if (!isKnownPipelineStage(input.currentStage) || !isKnownPipelineStage(input.targetStage)) {
    return false;
  }

  if (input.currentStage === input.targetStage || input.targetStage === "hired" || input.targetStage === "rejected") {
    return false;
  }

  const currentStage = input.currentStage as ActivePipelineStage;
  const targetStage = input.targetStage as ActivePipelineStage;
  const currentIndex = PIPELINE_STAGE_ORDER_INDEX.get(currentStage);
  const targetIndex = PIPELINE_STAGE_ORDER_INDEX.get(targetStage);

  if (currentIndex === undefined || targetIndex === undefined) {
    return false;
  }

  if (targetIndex < currentIndex) {
    return true;
  }

  return getManualForwardStageOptions(input).includes(targetStage);
}

export function getManualStageOptions(input: {
  currentStage: string;
  hasInternalAiInterviewAttempt?: boolean;
}) {
  if (!isKnownPipelineStage(input.currentStage) || input.currentStage === "hired" || input.currentStage === "rejected") {
    return [] as PipelineStage[];
  }

  return PIPELINE_STAGE_ORDER.filter((stage) =>
    canManuallyMoveStage({
      currentStage: input.currentStage,
      targetStage: stage,
      hasInternalAiInterviewAttempt: input.hasInternalAiInterviewAttempt,
    }),
  );
}

export const DEFAULT_SLA_REVIEW_HOURS = 24;
export const DEFAULT_SLA_ESCALATION_HOURS = 48;

export const TEMPLATE_KEYS = {
  applicationReceived: "application_received",
  rejectedScreening: "rejected_screening",
  aiInterviewInvite: "ai_interview_invite",
  aiInterviewReminder: "ai_interview_reminder",
  aiInterviewExpired: "ai_interview_expired",
  rejectedInterview: "rejected_interview",
  ziaCallInvite: "zia_call_invite",
  ndaAuditInvite: "nda_audit_invite",
  auditAssignmentInvite: "audit_assignment_invite",
  auditAssignmentMeta: "audit_assignment_meta",
  auditAssignmentGoogle: "audit_assignment_google",
  rejectedAudit: "rejected_audit",
  founderCallInvite: "founder_call_invite",
  founderCall2Invite: "founder_call_2_invite",
  technicalReviewUpdate: "technical_review_update",
  backgroundVerificationRequest: "background_verification_request",
  backgroundVerificationPendingCandidate: "background_verification_pending_candidate",
  backgroundReferenceQuestionnaire: "background_reference_questionnaire",
  offerLetter: "offer_letter",
} as const;

export const PUBLIC_STATUS_LINK_FOOTER_TEMPLATE_KEYS = new Set<string>([
  TEMPLATE_KEYS.aiInterviewInvite,
  TEMPLATE_KEYS.aiInterviewReminder,
  TEMPLATE_KEYS.ziaCallInvite,
  TEMPLATE_KEYS.founderCallInvite,
  TEMPLATE_KEYS.founderCall2Invite,
  TEMPLATE_KEYS.technicalReviewUpdate,
  TEMPLATE_KEYS.backgroundVerificationRequest,
  TEMPLATE_KEYS.backgroundVerificationPendingCandidate,
  TEMPLATE_KEYS.ndaAuditInvite,
  TEMPLATE_KEYS.auditAssignmentInvite,
  TEMPLATE_KEYS.auditAssignmentMeta,
  TEMPLATE_KEYS.auditAssignmentGoogle,
  TEMPLATE_KEYS.offerLetter,
]);
