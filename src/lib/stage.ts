import { addDays } from "date-fns";

import type { Platform } from "@prisma/client";

import { createOrRotateAuditSubmission } from "@/lib/audit-submission";
import { createOrRotateBackgroundVerificationRecord } from "@/lib/background-verification";
import {
  listAuditAssignmentTemplateKeys,
  resolveAuditAssignmentTemplateKey,
} from "@/lib/audit-assignment-template";
import { createCallScheduleLink } from "@/lib/call-schedule-link";
import { TEMPLATE_KEYS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { queueEmail } from "@/lib/email-queue";
import { createOrRotateNdaRecord } from "@/lib/nda";
import { getSetting } from "@/lib/settings";
import { formatDateIST } from "@/lib/utils";

type TransitionInput = {
  candidateId: string;
  toStage: string;
  changedBy: string;
  reason?: string;
  data?: Record<string, unknown>;
};

export async function transitionCandidate(input: TransitionInput) {
  const current = await prisma.candidate.findUnique({
    where: { id: input.candidateId },
  });
  if (!current || current.deletedAt) {
    throw new Error("Candidate not found");
  }

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const candidate = await tx.candidate.update({
      where: { id: input.candidateId },
      data: {
        ...(input.data ?? {}),
        stage: input.toStage,
        stageUpdatedAt: now,
      },
    });

    await tx.stageHistory.create({
      data: {
        candidateId: input.candidateId,
        fromStage: current.stage,
        toStage: input.toStage,
        changedBy: input.changedBy,
        reason: input.reason,
      },
    });

    return candidate;
  });

  return updated;
}

export async function rejectCandidate(
  candidateId: string,
  changedBy: string,
  reason: string,
  templateKey: string,
) {
  const current = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });
  if (!current || current.deletedAt) {
    throw new Error("Candidate not found");
  }

  await transitionCandidate({
    candidateId,
    toStage: "rejected",
    changedBy,
    reason,
    data: {
      rejectedAt: new Date(),
      rejectedStage: current.stage,
      rejectionReason: reason,
    },
  });

  await queueEmail(templateKey, candidateId);
}

/** Hardcoded fallback — used when the DB setting is missing. */
const APPROVE_TEMPLATE_FALLBACK: Record<string, string> = {
  ai_interview: TEMPLATE_KEYS.aiInterviewInvite,
  zia_call: TEMPLATE_KEYS.ziaCallInvite,
  founder_call_2: TEMPLATE_KEYS.founderCall2Invite,
  technical_review: TEMPLATE_KEYS.technicalReviewUpdate,
  nda_audit: TEMPLATE_KEYS.ndaAuditInvite,
  founder_call: TEMPLATE_KEYS.founderCallInvite,
  background_verification: TEMPLATE_KEYS.backgroundVerificationRequest,
  offer: TEMPLATE_KEYS.offerLetter,
};

async function getApproveTemplate(stage: string): Promise<string | null> {
  const dbValue = await getSetting(`stage_email_approve:${stage}`, "");
  if (dbValue) return dbValue;
  return APPROVE_TEMPLATE_FALLBACK[stage] ?? null;
}

/** Hardcoded fallback for rejection templates. */
const REJECT_TEMPLATE_FALLBACK: Record<string, string> = {
  applied: TEMPLATE_KEYS.rejectedScreening,
  ai_interview: TEMPLATE_KEYS.rejectedScreening,
  interview_review: TEMPLATE_KEYS.rejectedInterview,
  zia_call: TEMPLATE_KEYS.rejectedInterview,
  zia_review: TEMPLATE_KEYS.rejectedInterview,
  founder_call: TEMPLATE_KEYS.rejectedInterview,
  founder_call_2: TEMPLATE_KEYS.rejectedInterview,
  founder_review: TEMPLATE_KEYS.rejectedInterview,
  technical_review: TEMPLATE_KEYS.rejectedInterview,
  background_verification: TEMPLATE_KEYS.rejectedInterview,
  nda_audit: TEMPLATE_KEYS.rejectedAudit,
  audit_pending: TEMPLATE_KEYS.rejectedAudit,
  audit_review: TEMPLATE_KEYS.rejectedAudit,
};

export async function getRejectionTemplate(stage: string) {
  const dbValue = await getSetting(`stage_email_reject:${stage}`, "");
  if (dbValue) return dbValue;
  return REJECT_TEMPLATE_FALLBACK[stage] ?? TEMPLATE_KEYS.rejectedScreening;
}

type LoiWorkLocationMode = "in_office" | "hybrid";

function toWorkLocationModeLabel(mode: LoiWorkLocationMode) {
  return mode === "hybrid" ? "Hybrid" : "In-office";
}

const approvePath: Record<string, string> = {
  applied: "ai_interview",
  ai_interview: "interview_review",
  interview_pending: "interview_review",
  interview_review: "zia_call",
  zia_call: "zia_review",
  zia_review: "nda_audit",
  nda_audit: "audit_pending",
  audit_pending: "audit_review",
  audit_review: "technical_review",
  technical_review: "founder_call",
  founder_call: "founder_review",
  founder_review: "background_verification",
  founder_call_2: "background_verification",
  background_verification: "offer",
  offer: "hired",
};

async function buildAuditStartData(
  current: {
    auditBrand: string | null;
    auditBrandUrl?: string | null;
  },
  extraVars: Record<string, string>,
) {
  const auditBrand = (extraVars.auditBrand ?? current.auditBrand ?? "").trim();
  if (!auditBrand) {
    throw new Error("Audit brand is required before starting audit");
  }

  const daysRaw = await getSetting("default_audit_deadline_days", "5");
  const days = Number.parseInt(daysRaw, 10) || 5;
  const deadline = addDays(new Date(), days);

  const data: Record<string, unknown> = {
    auditSentAt: new Date(),
    auditDeadline: deadline,
    auditBrand,
  };

  const auditBrandUrl = (
    extraVars.auditBrandUrl ??
    current.auditBrandUrl ??
    ""
  ).trim();
  if (auditBrandUrl) {
    data.auditBrandUrl = auditBrandUrl;
  }

  return data;
}

async function resolveAiInterviewAccessForCandidate(candidate: {
  candidateId: string;
  roleId: string | null;
  platform: string | null;
  level: "junior" | "senior";
  changedBy: string;
}): Promise<{ interviewLink: string; usesInternalAssessmentFlow: boolean }> {
  void candidate.candidateId;
  void candidate.changedBy;

  if (candidate.roleId) {
    const role = await prisma.role.findUnique({
      where: { id: candidate.roleId },
      select: { title: true, interviewLink: true },
    });

    if (role?.interviewLink?.trim()) {
      return {
        interviewLink: role.interviewLink.trim(),
        usesInternalAssessmentFlow: false,
      };
    }

    const roleLabel = role?.title ?? "this role";
    throw new Error(
      `Interview link is missing for ${roleLabel}. Update it in Roles.`,
    );
  }

  const inferred = await prisma.role.findFirst({
    where: {
      platform: (candidate.platform === "both" || candidate.platform === null ? "meta" : candidate.platform) as Platform,
      level: candidate.level,
      status: { in: ["open", "paused"] },
    },
    orderBy: { createdAt: "desc" },
    select: { title: true, interviewLink: true },
  });

  if (inferred?.interviewLink?.trim()) {
    return {
      interviewLink: inferred.interviewLink.trim(),
      usesInternalAssessmentFlow: false,
    };
  }

  throw new Error("Interview link is missing for this role. Add it in Roles.");
}

export async function prepareAiInterviewStageData(
  candidateId: string,
  changedBy: string,
) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      roleId: true,
      platform: true,
      level: true,
      deletedAt: true,
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  const { interviewLink } = await resolveAiInterviewAccessForCandidate({
    candidateId: candidate.id,
    roleId: candidate.roleId,
    platform: candidate.platform,
    level: candidate.level,
    changedBy,
  });

  return {
    interviewLink,
    interviewSentAt: new Date(),
    interviewCompletedAt: null,
    interviewRemindedAt: null,
    interviewNotes: null,
  } satisfies Record<string, unknown>;
}

export async function approveCandidate(
  candidateId: string,
  changedBy: string,
  extraVars: Record<string, string> = {},
) {
  const current = await prisma.candidate.findUnique({
    where: { id: candidateId },
    include: {
      role: {
        select: {
          auditAssignmentTemplateKey: true,
        },
      },
    },
  });
  if (!current || current.deletedAt) {
    throw new Error("Candidate not found");
  }

  if (current.stage === "ai_interview") {
    throw new Error(
      "AI interview moves automatically after completion or review",
    );
  }
  const requestedNextStage = (extraVars.nextStage ?? "").trim();
  const founderReviewBranches = new Set([
    "background_verification",
    "founder_call_2",
  ]);
  if (
    current.stage === "founder_review" &&
    !founderReviewBranches.has(requestedNextStage)
  ) {
    throw new Error(
      "Choose the next step after founder review before approving",
    );
  }
  const toStage =
    current.stage === "founder_review" &&
    founderReviewBranches.has(requestedNextStage)
      ? requestedNextStage
      : approvePath[current.stage];
  if (!toStage) {
    return current;
  }

  const data: Record<string, unknown> = {};
  let callScheduleLink = "";
  const reviewerNote = (extraVars.reviewerNote ?? "").trim();
  const ziaReviewNote = (extraVars.ziaReviewNote ?? "").trim();

  if (toStage === "ai_interview") {
    Object.assign(
      data,
      await prepareAiInterviewStageData(candidateId, changedBy),
    );
  }

  if (toStage === "interview_pending" || toStage === "interview_review") {
    data.interviewCompletedAt = new Date();
  }

  if (
    (current.stage === "interview_review" ||
      current.stage === "interview_pending") &&
    reviewerNote
  ) {
    data.interviewNotes = reviewerNote;
  }

  if (
    toStage === "zia_call" ||
    toStage === "founder_call" ||
    toStage === "founder_call_2" ||
    toStage === "technical_review"
  ) {
    callScheduleLink = await createCallScheduleLink(
      candidateId,
      toStage as "zia_call" | "founder_call" | "founder_call_2" | "technical_review",
    );
  }

  if (toStage === "zia_call") {
    data.ziaCallLink = callScheduleLink;
    data.ziaCallScheduledAt = null;
    data.ziaCallCompletedAt = null;
    data.ziaFeedback = null;
  }

  if (toStage === "founder_call") {
    data.founderCallScheduledAt = null;
    data.founderCallCompletedAt = null;
    data.founderCallLink = callScheduleLink;
  }

  if (toStage === "founder_call_2") {
    data.founderCall2ScheduledAt = null;
    data.founderCall2CompletedAt = null;
    data.founderCall2Link = callScheduleLink;
  }

  if (toStage === "zia_review") {
    data.ziaCallCompletedAt = current.ziaCallCompletedAt ?? new Date();
  }

  if (toStage === "technical_review") {
    data.technicalReviewerSlug = extraVars.technicalReviewerSlug || null;
    data.technicalReviewScheduledAt = null;
    data.technicalReviewCompletedAt = null;
    data.technicalReviewLink = callScheduleLink;
  }

  if (toStage === "nda_audit") {
    data.ndaSentAt = new Date();
    data.ndaSignedAt = null;
    data.auditSentAt = null;
    data.auditDeadline = null;
    data.auditSubmittedAt = null;
    data.auditFeedback = null;

    if (current.stage === "zia_review" && ziaReviewNote) {
      data.ziaFeedback = ziaReviewNote;
    }

    if (extraVars.auditBrand || current.auditBrand) {
      data.auditBrand = extraVars.auditBrand ?? current.auditBrand ?? "";
    }
    if (
      extraVars.auditBrandUrl ||
      (current as Record<string, unknown>).auditBrandUrl
    ) {
      data.auditBrandUrl =
        extraVars.auditBrandUrl ??
        ((current as Record<string, unknown>).auditBrandUrl as string);
    }
  }

  if (toStage === "audit_pending") {
    Object.assign(
      data,
      await buildAuditStartData(
        {
          auditBrand: current.auditBrand,
          auditBrandUrl:
            ((current as Record<string, unknown>).auditBrandUrl as string) ??
            null,
        },
        extraVars,
      ),
    );
  }

  let auditSubmissionLink = "";

  if (toStage === "audit_pending") {
    const auditSubmission = await createOrRotateAuditSubmission(candidateId);
    auditSubmissionLink = auditSubmission.link;
  }

  let backgroundVerificationLink = "";

  if (toStage === "background_verification") {
    const verification =
      await createOrRotateBackgroundVerificationRecord(candidateId);
    data.backgroundVerificationRequestedAt = new Date();
    data.backgroundVerificationSubmittedAt = null;
    data.backgroundVerificationPayslipsVerifiedAt = null;
    data.backgroundVerificationCompletedAt = null;
    data.backgroundVerificationCandidateFollowedUpAt = null;
    backgroundVerificationLink = verification.link;
  }

  if (toStage === "offer") {
    const designation = (extraVars.designation ?? "").trim();
    const initialCtcInr = (extraVars.initialCtcInr ?? "").trim();
    const dateOfJoining = (extraVars.dateOfJoining ?? "").trim();
    const workLocationModeRaw = (extraVars.workLocationMode ?? "").trim();

    if (
      !designation ||
      !initialCtcInr ||
      !dateOfJoining ||
      !workLocationModeRaw
    ) {
      throw new Error(
        "Letter of Intent fields are required: designation, initial CTC, joining date, and work mode",
      );
    }

    if (
      workLocationModeRaw !== "in_office" &&
      workLocationModeRaw !== "hybrid"
    ) {
      throw new Error("Invalid work location mode for Letter of Intent");
    }

    const workLocationMode = workLocationModeRaw as LoiWorkLocationMode;

    const [offerAddress, probationRaw] = await Promise.all([
      getSetting("offer_work_location_address", ""),
      getSetting("offer_probation_months", "6"),
    ]);

    data.offerSentAt = new Date();
    data.offerDetails = {
      kind: "letter_of_intent",
      designation,
      initialCtcInr,
      dateOfJoining,
      workLocationMode,
      workLocationAddress: offerAddress,
      probationMonths: Number.parseInt(probationRaw, 10) || 6,
    };
  }

  let templateKey = await getApproveTemplate(toStage);
  if (toStage === "audit_pending") {
    const availableTemplateKeys = await listAuditAssignmentTemplateKeys();
    templateKey = resolveAuditAssignmentTemplateKey({
      platform: current.platform,
      auditAssignmentTemplateKey:
        current.role?.auditAssignmentTemplateKey ?? null,
      availableTemplateKeys,
    });
  }

  const updated = await transitionCandidate({
    candidateId,
    toStage,
    changedBy,
    reason:
      (current.stage === "interview_review" ||
        current.stage === "interview_pending") &&
      reviewerNote
        ? reviewerNote
        : toStage === "audit_pending"
          ? "Audit access shared by HR"
          : "Approved",
    data,
  });

  if (templateKey) {
    let ndaLink = "";
    if (toStage === "nda_audit") {
      const ndaRecord = await createOrRotateNdaRecord(candidateId);
      ndaLink = ndaRecord.link;
    }

    const emailVars: Record<string, string> = {
      ...extraVars,
    };

    if (
      (toStage === "zia_call" || toStage === "founder_call" || toStage === "technical_review") &&
      callScheduleLink
    ) {
      emailVars.callScheduleLink = callScheduleLink;
      if (toStage === "zia_call") {
        emailVars.ziaCallLink = callScheduleLink;
      }
    }

    if (toStage === "nda_audit") {
      emailVars.ndaLink = ndaLink;
    } else {
      emailVars.auditBrand = (updated.auditBrand as string | null) ?? "";
      emailVars.auditBrandUrl =
        ((updated as Record<string, unknown>).auditBrandUrl as string) ?? "";
      emailVars.auditDeadline = updated.auditDeadline
        ? formatDateIST(updated.auditDeadline)
        : "";
    }

    if (toStage === "audit_pending") {
      emailVars.auditSubmissionLink = auditSubmissionLink;
    }

    if (toStage === "background_verification") {
      emailVars.backgroundVerificationLink = backgroundVerificationLink;
    }

    if (toStage === "offer") {
      const designation = (extraVars.designation ?? "").trim();
      const initialCtcInr = (extraVars.initialCtcInr ?? "").trim();
      const dateOfJoining = (extraVars.dateOfJoining ?? "").trim();
      const workLocationMode = (
        extraVars.workLocationMode ?? ""
      ).trim() as LoiWorkLocationMode;

      emailVars.designation = designation;
      emailVars.initialCtcInr = initialCtcInr;
      emailVars.dateOfJoining = dateOfJoining;
      emailVars.workLocationMode = workLocationMode;
      emailVars.workLocationModeLabel =
        toWorkLocationModeLabel(workLocationMode);
    }

    await queueEmail(templateKey, candidateId, emailVars, {
      delaySeconds: toStage === "background_verification" ? 0 : undefined,
    });
  }

  return updated;
}

export async function rejectCandidateAtCurrentStage(
  candidateId: string,
  changedBy: string,
  reason: string,
) {
  const current = await prisma.candidate.findUnique({
    where: { id: candidateId },
  });
  if (!current || current.deletedAt) {
    throw new Error("Candidate not found");
  }

  const template = await getRejectionTemplate(current.stage);
  await rejectCandidate(candidateId, changedBy, reason, template);
}
