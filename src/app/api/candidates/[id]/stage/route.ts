import { NextResponse } from "next/server";
import { addDays } from "date-fns";

import { getSessionUser } from "@/lib/auth";
import { createOrRotateBackgroundVerificationRecord, getBackgroundVerificationApprovalError } from "@/lib/background-verification";
import { listAuditAssignmentTemplateKeys, resolveAuditAssignmentTemplateKey } from "@/lib/audit-assignment-template";
import { createOrRotateAuditSubmission } from "@/lib/audit-submission";
import { createCallScheduleLink } from "@/lib/call-schedule-link";
import { canManuallyMoveStage } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { queueEmail } from "@/lib/email-queue";
import { getIntroductionReviewApprovalError } from "@/lib/introduction-review";
import { getInterviewReviewApprovalError } from "@/lib/interview-review";
import { createOrRotateNdaRecord } from "@/lib/nda";
import { assertSameOrigin, getRequestOrigin } from "@/lib/request-security";
import { getSetting } from "@/lib/settings";
import { getStageRouteErrorCode } from "@/lib/stage-route-errors";
import { approveCandidate, prepareAiInterviewStageData, rejectCandidateAtCurrentStage, transitionCandidate } from "@/lib/stage";
import { formatDateIST } from "@/lib/utils";

function redirect303(request: Request, to: string) {
  return NextResponse.redirect(new URL(to, getRequestOrigin(request)), 303);
}

async function assertApproveGate(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      stage: true,
      ndaSignedAt: true,
      deletedAt: true,
      backgroundVerificationCompletedAt: true,
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  if (candidate.stage === "nda_audit" && !candidate.ndaSignedAt) {
    throw new Error("NDA is pending candidate acceptance");
  }

  return candidate;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const session = await getSessionUser();
  if (!session) {
    return redirect303(request, "/login");
  }

  const { id } = await context.params;
  const formData = await request.formData();
  const action = String(formData.get("action") ?? "");
  const reason = String(formData.get("reason") ?? "Rejected by reviewer").trim();
  const toStage = String(formData.get("toStage") ?? "").trim();
  const templateKey = String(formData.get("templateKey") ?? "").trim();
  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  try {
    if (action === "approve") {
      const candidate = await assertApproveGate(id);
      if (candidate.stage === "ai_interview") {
        throw new Error("AI interview moves automatically after completion or review");
      }
      const interviewReviewApprovalError = getInterviewReviewApprovalError(candidate.stage, formData);

      if (interviewReviewApprovalError) {
        throw new Error(interviewReviewApprovalError);
      }

      const introductionReviewApprovalError = getIntroductionReviewApprovalError(candidate.stage, formData);

      if (introductionReviewApprovalError) {
        throw new Error(introductionReviewApprovalError);
      }

      const designation = String(formData.get("designation") ?? "").trim();
      const initialCtcInr = String(formData.get("initialCtcInr") ?? "").trim();
      const dateOfJoining = String(formData.get("dateOfJoining") ?? "").trim();
      const workLocationMode = String(formData.get("workLocationMode") ?? "").trim();
      const founderReviewNextStage = String(formData.get("founderReviewNextStage") ?? "").trim();
      if (candidate.stage === "founder_review" && !["background_verification", "founder_call_2"].includes(founderReviewNextStage)) {
        throw new Error("Choose the next step after founder review before approving");
      }
      const backgroundVerificationApprovalError = getBackgroundVerificationApprovalError({
        stage: candidate.stage,
        completedAt: candidate.backgroundVerificationCompletedAt,
        designation,
        initialCtcInr,
        dateOfJoining,
        workLocationMode,
      });

      if (backgroundVerificationApprovalError) {
        throw new Error(backgroundVerificationApprovalError);
      }

      await approveCandidate(id, session.email, {
        auditBrand: String(formData.get("auditBrand") ?? "").trim(),
        auditBrandUrl: String(formData.get("auditBrandUrl") ?? "").trim(),
        designation,
        initialCtcInr,
        dateOfJoining,
        nextStage:
          candidate.stage === "founder_review" && ["background_verification", "founder_call_2"].includes(founderReviewNextStage)
            ? founderReviewNextStage
            : "",
        technicalReviewerSlug: String(formData.get("technicalReviewerSlug") ?? "").trim(),
        reviewerNote: String(formData.get("reviewerNote") ?? "").trim(),
        workLocationMode,
        ziaReviewNote: String(formData.get("ziaReviewNote") ?? "").trim(),
      });
    } else if (action === "reject") {
      await rejectCandidateAtCurrentStage(id, session.email, reason || "Rejected by reviewer");
    } else if (action === "queue_email") {
      if (session.role !== "admin") {
        throw new Error("Only admins can queue emails");
      }

      await queueEmail(templateKey || "application_received", id);
    } else if (action === "move" && toStage) {
      if (toStage === "hired" || toStage === "rejected") {
        throw new Error("Use Approve or Reject action for final outcomes");
      }

      const candidate = await prisma.candidate.findUnique({
        where: { id },
        select: {
          stage: true,
          interviewLink: true,
          ndaSignedAt: true,
          platform: true,
          auditBrand: true,
          auditBrandUrl: true,
          deletedAt: true,
          founderCall2ScheduledAt: true,
          role: {
            select: {
              auditAssignmentTemplateKey: true,
            },
          },
        },
      });

      if (!candidate || candidate.deletedAt) {
        throw new Error("Candidate not found");
      }

      if (
        !canManuallyMoveStage({
          currentStage: candidate.stage,
          targetStage: toStage,
        })
      ) {
        throw new Error("Manual stage change is not allowed for this transition");
      }

      const moveData: Record<string, unknown> = {};
      let callScheduleLink = "";

      if (toStage === "audit_pending") {
        if (!candidate.ndaSignedAt) {
          throw new Error("NDA is pending candidate acceptance");
        }

        const auditBrand = String(candidate.auditBrand ?? "").trim();
        if (!auditBrand) {
          throw new Error("Audit brand is required before starting audit");
        }

        const daysRaw = await getSetting("default_audit_deadline_days", "5");
        const days = Number.parseInt(daysRaw, 10) || 5;
        moveData.auditSentAt = new Date();
        moveData.auditDeadline = addDays(new Date(), days);
        moveData.auditBrand = auditBrand;

        if (candidate.auditBrandUrl) {
          moveData.auditBrandUrl = candidate.auditBrandUrl;
        }
      }

      if (toStage === "nda_audit") {
        moveData.ndaSentAt = new Date();
        moveData.ndaSignedAt = null;
        moveData.auditSentAt = null;
        moveData.auditDeadline = null;
        moveData.auditSubmittedAt = null;
        moveData.auditFeedback = null;
      }

      if (toStage === "ai_interview") {
        Object.assign(moveData, await prepareAiInterviewStageData(id, session.email));
      }

      if (toStage === "zia_call" || toStage === "founder_call") {
        callScheduleLink = await createCallScheduleLink(id, toStage as "zia_call" | "founder_call");
      }

      if (toStage === "founder_call_2") {
        callScheduleLink = await createCallScheduleLink(id, "founder_call_2");
        moveData.founderCall2ScheduledAt = null;
        moveData.founderCall2CompletedAt = null;
        moveData.founderCall2Link = callScheduleLink;
      }

      if (toStage === "technical_review") {
        callScheduleLink = await createCallScheduleLink(id, "technical_review");
        moveData.technicalReviewScheduledAt = null;
        moveData.technicalReviewCompletedAt = null;
        moveData.technicalReviewLink = callScheduleLink;
      }

      if (toStage === "zia_call") {
        moveData.ziaCallScheduledAt = null;
        moveData.ziaCallCompletedAt = null;
        moveData.ziaCallLink = callScheduleLink;
      }

      if (toStage === "founder_call") {
        moveData.founderCallScheduledAt = null;
        moveData.founderCallCompletedAt = null;
        moveData.founderCallLink = callScheduleLink;
      }

      if (toStage === "background_verification") {
        moveData.backgroundVerificationRequestedAt = new Date();
        moveData.backgroundVerificationSubmittedAt = null;
        moveData.backgroundVerificationPayslipsVerifiedAt = null;
        moveData.backgroundVerificationCompletedAt = null;
        moveData.backgroundVerificationCandidateFollowedUpAt = null;
      }

      let auditAssignmentTemplateKey = "";
      if (toStage === "audit_pending") {
        const availableTemplateKeys = await listAuditAssignmentTemplateKeys();
        auditAssignmentTemplateKey = resolveAuditAssignmentTemplateKey({
          platform: candidate.platform,
          auditAssignmentTemplateKey: candidate.role?.auditAssignmentTemplateKey ?? null,
          availableTemplateKeys,
        });
      }

      const moved = await transitionCandidate({
        candidateId: id,
        toStage,
        changedBy: session.email,
        reason: String(formData.get("moveReason") ?? "Stage updated manually"),
        data: Object.keys(moveData).length > 0 ? moveData : undefined,
      });

      if (toStage === "nda_audit") {
        const ndaRecord = await createOrRotateNdaRecord(id);
        await queueEmail("nda_audit_invite", id, {
          ndaLink: ndaRecord.link,
        });
      }

      if (toStage === "ai_interview") {
        await queueEmail("ai_interview_invite", id, {
          interviewLink: moved.interviewLink ?? "",
        });
      }

      if (toStage === "audit_pending") {
        const auditSubmission = await createOrRotateAuditSubmission(id);
        await queueEmail(auditAssignmentTemplateKey, id, {
          auditBrand: (moved.auditBrand as string | null) ?? "",
          auditBrandUrl: ((moved as Record<string, unknown>).auditBrandUrl as string) ?? "",
          auditDeadline: moved.auditDeadline ? formatDateIST(moved.auditDeadline) : "",
          auditSubmissionLink: auditSubmission.link,
        });
      }

      if (toStage === "background_verification") {
        const verification = await createOrRotateBackgroundVerificationRecord(id);
        await queueEmail("background_verification_request", id, {
          backgroundVerificationLink: verification.link,
        }, {
          autoSend: true,
          delaySeconds: 0,
        });
      }

      if (toStage === "zia_call" || toStage === "founder_call") {
        await queueEmail(toStage === "zia_call" ? "zia_call_invite" : "founder_call_invite", id, {
          callScheduleLink,
          ziaCallLink: callScheduleLink,
        });
      }

      if (toStage === "founder_call_2") {
        await queueEmail("founder_call_2_invite", id, {
          callScheduleLink,
        });
      }

      if (toStage === "technical_review") {
        await queueEmail("technical_review_update", id);
      }
    }
  } catch (error) {
    console.error("[candidate-stage]", {
      candidateId: id,
      action,
      toStage,
      templateKey,
      error,
    });
    const url = new URL(referer, getRequestOrigin(request));
    url.searchParams.set("error", getStageRouteErrorCode(error));
    return NextResponse.redirect(url, 303);
  }

  return NextResponse.redirect(new URL(referer, getRequestOrigin(request)), 303);
}
