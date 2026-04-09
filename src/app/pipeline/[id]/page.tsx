import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { CandidateDetailActionPanel } from "@/components/hiring/candidate-detail-action-panel";
import { CandidateConversationWorkspace } from "@/components/hiring/candidate-conversation-workspace";
import { CopyLinkButton } from "@/components/shared/copy-link-button";
import { TopNav } from "@/components/shared/top-nav";
import { requireSession } from "@/lib/auth";
import { canRestartAiInterviewExpiryCandidate } from "@/lib/candidate-restart";
import {
  buildCandidateNotes,
  type CandidateNoteThreadItem,
} from "@/lib/candidate-notes";
import { getInterviewersForStage } from "@/lib/calendar";
import { createCallScheduleLink } from "@/lib/call-schedule-link";
import { getManualStageOptions, STAGE_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getMonicaInboxDraftState } from "@/lib/monica-inbox";
import { getMonicaReviewDisplayState } from "@/lib/monica-review";
import { getNdaAuditAccessEmail } from "@/lib/nda";
import { getStageRouteErrorMessage } from "@/lib/stage-route-errors";
import { daysSince, formatDateIST, formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

const nextApproveStageByStage: Record<string, string> = {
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
  founder_call_2: "background_verification",
  background_verification: "offer",
  offer: "hired",
};

const postIntroductionCallStages = new Set([
  "zia_review",
  "nda_audit",
  "audit_pending",
  "audit_review",
  "founder_call",
  "founder_review",
  "technical_review",
  "founder_call_2",
  "background_verification",
  "offer",
  "hired",
]);

type LoiDetails = {
  kind?: string;
  designation?: string;
  initialCtcInr?: string;
  dateOfJoining?: string;
  workLocationMode?: string;
  workLocationAddress?: string;
  probationMonths?: number;
};

function readLoiDetails(value: unknown): LoiDetails | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  return value as LoiDetails;
}

function workLocationModeLabel(mode?: string) {
  if (mode === "hybrid") return "Hybrid";
  if (mode === "in_office") return "In-office";
  return "-";
}

function formatCompactValue(value: string | null) {
  return value ? value.replaceAll("_", " ") : "-";
}

function formatBackgroundReferenceRehireDecision(value: string) {
  if (value === "yes") return "Yes";
  if (value === "with_reservations") return "Yes, with reservations";
  if (value === "no") return "No";
  return value.replaceAll("_", " ");
}

type CandidateActivity = {
  label: string;
  at: Date;
};

function getLatestCandidateActivity(input: {
  createdAt: Date;
  latestStageEventAt: Date | null;
  latestConversationMessage: {
    direction: "inbound" | "outbound";
    occurredAt: Date;
  } | null;
  latestEmailLogAt: Date | null;
}): CandidateActivity {
  const events: CandidateActivity[] = [
    { label: "Applied", at: input.createdAt },
  ];

  if (input.latestStageEventAt) {
    events.push({ label: "Stage updated", at: input.latestStageEventAt });
  }

  if (input.latestConversationMessage) {
    events.push({
      label:
        input.latestConversationMessage.direction === "inbound"
          ? "Candidate replied"
          : "Reply sent",
      at: input.latestConversationMessage.occurredAt,
    });
  }

  if (input.latestEmailLogAt) {
    events.push({ label: "System email sent", at: input.latestEmailLogAt });
  }

  return events.sort(
    (left, right) => right.at.getTime() - left.at.getTime(),
  )[0];
}

function formatStageAgeLabel(date: Date) {
  const ageInDays = daysSince(date);
  if (ageInDays === 0) {
    return "Today";
  }

  return `${ageInDays}d`;
}

export default async function CandidateDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireSession();
  const { id } = await params;
  const query = await searchParams;

  const candidate = await prisma.candidate.findUnique({
    where: { id },
    include: {
      role: {
        select: {
          id: true,
          title: true,
        },
      },
      ndaRecord: {
        select: {
          token: true,
          tokenExpiresAt: true,
          acceptedAt: true,
          signedPdfPath: true,
          auditAccessEmail: true,
        },
      },
      backgroundVerification: {
        include: {
          references: {
            orderBy: { slot: "asc" },
          },
          payslips: {
            orderBy: { uploadedAt: "asc" },
          },
        },
      },
      auditSubmission: {
        include: {
          files: {
            orderBy: { uploadedAt: "asc" },
          },
        },
      },
      emailLogs: {
        orderBy: { sentAt: "desc" },
      },
      emailMessages: {
        orderBy: { occurredAt: "desc" },
        take: 30,
        include: {
          attachments: {
            orderBy: { createdAt: "asc" },
          },
        },
      },
      replyDrafts: {
        where: { status: "draft" },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      stageHistory: {
        orderBy: { createdAt: "desc" },
      },
      bookedSlots: {
        where: {
          stage: { in: ["founder_call", "founder_call_2", "technical_review"] },
          status: { in: ["reserved", "confirmed"] },
        },
        orderBy: { slotStart: "asc" },
        take: 6,
      },
      monicaReviewJobs: {
        select: {
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
      monicaInboxJobs: {
        select: {
          status: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

  if (!candidate || candidate.deletedAt) {
    notFound();
  }

  const reviewDisplay = getMonicaReviewDisplayState({
    monicaScore: candidate.monicaScore,
    monicaEvaluation: candidate.monicaEvaluation,
    jobs: candidate.monicaReviewJobs,
  });
  const hasActiveReviewJob = candidate.monicaReviewJobs.some(
    (job) => job.status === "pending" || job.status === "running",
  );
  const loiDetails = readLoiDetails(candidate.offerDetails);
  const hasLoiData = Boolean(
    loiDetails &&
    (loiDetails.kind === "letter_of_intent" ||
      loiDetails.designation ||
      loiDetails.initialCtcInr ||
      loiDetails.dateOfJoining),
  );

  const showAuditFields = [
    "nda_audit",
    "founder_review",
    "audit_pending",
    "audit_review",
  ].includes(candidate.stage);
  const isInterviewReviewStage = candidate.stage === "interview_review";
  const isZiaReviewStage = candidate.stage === "zia_review";
  const isBackgroundVerificationStage =
    candidate.stage === "background_verification";
  const isNdaStage = candidate.stage === "nda_audit";
  const isFounderReviewStage = candidate.stage === "founder_review";
  const isAuditReviewStage = candidate.stage === "audit_review";
  const techReviewers = isAuditReviewStage
    ? await getInterviewersForStage("technical_review", candidate.platform)
    : [];
  const ndaAccepted = Boolean(candidate.ndaSignedAt);
  const backgroundVerificationComplete = Boolean(
    candidate.backgroundVerificationCompletedAt,
  );
  const stageOptions = getManualStageOptions({ currentStage: candidate.stage });
  const canApprove =
    candidate.stage !== "ai_interview" &&
    (!isNdaStage || ndaAccepted) &&
    (!isBackgroundVerificationStage || backgroundVerificationComplete);
  const nextApproveStage = nextApproveStageByStage[candidate.stage] ?? null;
  const nextStageLabel = nextApproveStage
    ? (STAGE_LABELS[nextApproveStage] ?? nextApproveStage)
    : null;
  const callSchedulingStage =
    candidate.stage === "zia_call" ||
    candidate.stage === "founder_call" ||
    candidate.stage === "founder_call_2" ||
    candidate.stage === "technical_review"
      ? candidate.stage
      : null;
  const callScheduleLink = callSchedulingStage
    ? await createCallScheduleLink(candidate.id, callSchedulingStage)
    : "";
  const approveButtonLabel = isBackgroundVerificationStage
    ? "Send Letter of Intent"
    : isFounderReviewStage
      ? "Advance selected branch"
      : nextStageLabel
        ? `Approve to ${nextStageLabel}`
        : "Approve";
  const approveButtonTitle =
    candidate.stage === "ai_interview"
      ? "AI interview moves automatically after completion or review"
      : isNdaStage && !ndaAccepted
        ? "Waiting for candidate NDA acceptance"
        : isBackgroundVerificationStage && !backgroundVerificationComplete
          ? "Waiting for both reference responses and payslip verification"
          : isFounderReviewStage
            ? "Choose technical review, second founder call, or background verification before approving"
            : isInterviewReviewStage || candidate.stage === "interview_pending"
              ? "Complete AI Review checklist to approve candidate"
              : isZiaReviewStage
                ? "Complete Introduction Call checklist to approve candidate"
                : "Approve candidate";
  const approveFormId = `approve-${candidate.id}`;
  const rejectFormId = `reject-${candidate.id}`;
  const moveFormId = `move-${candidate.id}`;
  const deleteFormId = `delete-${candidate.id}`;
  const verifyPayslipsFormId = `verify-payslips-${candidate.id}`;
  const stageActionUrl = `/api/candidates/${candidate.id}/stage`;
  const deleteActionUrl = `/api/candidates/${candidate.id}/delete`;
  const previousRestartCount = candidate.stageHistory.filter(
    (e) => e.fromStage === "rejected" && e.toStage === "ai_interview" && e.reason === "Reopened after AI interview expiry",
  ).length;
  const restartActionUrl = canRestartAiInterviewExpiryCandidate({ ...candidate, previousRestartCount })
    ? `/api/candidates/${candidate.id}/restart`
    : null;

  const latestDraft = candidate.replyDrafts[0] ?? null;
  const latestConversationMessage = candidate.emailMessages[0] ?? null;
  const previousConversationMessages = candidate.emailMessages.slice(1);
  const latestActivity = getLatestCandidateActivity({
    createdAt: candidate.createdAt,
    latestStageEventAt: candidate.stageHistory[0]?.createdAt ?? null,
    latestConversationMessage: latestConversationMessage
      ? {
          direction: latestConversationMessage.direction,
          occurredAt: latestConversationMessage.occurredAt,
        }
      : null,
    latestEmailLogAt: candidate.emailLogs[0]?.sentAt ?? null,
  });
  const stageEnteredAt =
    candidate.stageHistory[0]?.createdAt ?? candidate.createdAt;
  const timeInStageLabel = formatStageAgeLabel(stageEnteredAt);
  const founderBookedSlot =
    candidate.bookedSlots.find((slot) => slot.stage === "founder_call") ?? null;
  const founderCall2BookedSlot =
    candidate.bookedSlots.find((slot) => slot.stage === "founder_call_2") ??
    null;
  const founderScheduledAt =
    candidate.founderCallScheduledAt ?? founderBookedSlot?.slotStart ?? null;
  const founderCallLink =
    candidate.founderCallLink ?? founderBookedSlot?.eventLink ?? "";
  const founderCall2ScheduledAt =
    candidate.founderCall2ScheduledAt ??
    founderCall2BookedSlot?.slotStart ??
    null;
  const founderCall2Link =
    candidate.founderCall2Link ?? founderCall2BookedSlot?.eventLink ?? "";
  const introCallCompleted =
    Boolean(candidate.ziaCallCompletedAt) ||
    postIntroductionCallStages.has(candidate.stage);
  const ndaAuditAccessEmail = getNdaAuditAccessEmail({
    auditAccessEmail: candidate.ndaRecord?.auditAccessEmail ?? null,
    stageHistoryReasons: candidate.stageHistory.map((event) => event.reason),
  });
  const visibleNotes = buildCandidateNotes({
    interviewNotes: candidate.interviewNotes,
    ziaFeedback: candidate.ziaFeedback,
    auditFeedback: candidate.auditFeedback,
    stageHistory: candidate.stageHistory,
  });
  const inboxDraftState = getMonicaInboxDraftState({
    hasDraft: Boolean(latestDraft),
    jobs: candidate.monicaInboxJobs,
  });

  const errorText =
    typeof query.error === "string"
      ? getStageRouteErrorMessage(query.error) ?? decodeURIComponent(query.error)
      : "";
  const reviewQueued = query.reviewQueued === "1";
  const reviewPending = query.reviewPending === "1";
  const sentNow = query.sent === "1";
  const publicStatusSent = query.publicStatusSent === "1";
  const approveFields =
    showAuditFields ||
    isBackgroundVerificationStage ||
    isZiaReviewStage ||
    isInterviewReviewStage ||
    candidate.stage === "interview_pending" ? (
      <>
        {showAuditFields ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              name="auditBrand"
              form={approveFormId}
              defaultValue={candidate.auditBrand ?? ""}
              placeholder="Audit brand"
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
            />
            <input
              type="text"
              name="auditBrandUrl"
              form={approveFormId}
              defaultValue={candidate.auditBrandUrl ?? ""}
              placeholder="Audit URL"
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
            />
          </div>
        ) : null}

        {isAuditReviewStage && techReviewers.length > 0 ? (
          <div>
            <label className="text-[11px] text-slate-600">
              Tech reviewer for audit discussion call
            </label>
            <select
              name="technicalReviewerSlug"
              form={approveFormId}
              defaultValue={candidate.technicalReviewerSlug ?? ""}
              className="mt-1 h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
            >
              <option value="">Auto (platform default)</option>
              {techReviewers.map((reviewer) => (
                <option key={reviewer.slug} value={reviewer.slug}>
                  {reviewer.name} ({reviewer.roleLabel})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {isFounderReviewStage ? (
          <div className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0f172a]">
                  Founder review branch
                </p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Choose the next step after the founder call. Background
                  Verification proceeds to LOI. Founder Call 2 is a second
                  founder conversation.
                  Choose the next step after the founder call. Founder Call 2
                  is the second founder conversation.
                </p>
              </div>
              <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                Decision
              </span>
            </div>

            <select
              name="founderReviewNextStage"
              form={approveFormId}
              defaultValue=""
              required
              className="mt-3 h-9 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
            >
              <option value="">Select next step</option>
              <option value="background_verification">
                Background Verification
              </option>
              <option value="founder_call_2">
                Second Founder Call
                {candidate.platform === "meta"
                  ? " with Krishna"
                  : candidate.platform === "google"
                    ? " with Bhanu"
                    : ""}
              </option>
            </select>
          </div>
        ) : null}

        {isBackgroundVerificationStage ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              name="designation"
              form={approveFormId}
              defaultValue=""
              placeholder="Designation"
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
              required
            />
            <input
              type="text"
              name="initialCtcInr"
              form={approveFormId}
              defaultValue=""
              placeholder="Initial CTC (INR)"
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
              required
            />
            <input
              type="date"
              name="dateOfJoining"
              form={approveFormId}
              defaultValue=""
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
              required
            />
            <select
              name="workLocationMode"
              form={approveFormId}
              defaultValue=""
              className="h-8 w-full rounded-md border border-[#c8d9f3] px-2 text-xs"
              required
            >
              <option value="">Work mode</option>
              <option value="in_office">In-office</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
        ) : null}

        {isInterviewReviewStage || candidate.stage === "interview_pending" ? (
          <div className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0f172a]">
                  AI Review checklist
                </p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Confirm the AI interview summary before moving this candidate
                  to Zia call.
                </p>
              </div>
              <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                Required
              </span>
            </div>

            <div className="mt-3 space-y-2">
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="aiReviewChecklistScore"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  I checked the AI score and recommendation against the
                  candidate profile.
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="aiReviewChecklistTranscript"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  I reviewed the interview transcript or notes for
                  communication, clarity, and role fit.
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="aiReviewChecklistRecommendation"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  I agree this candidate is ready for the Zia call and I can
                  defend that decision.
                </span>
              </label>
            </div>

            <div className="mt-3">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="reviewer-note"
              >
                Reviewer note
              </label>
              <textarea
                id="reviewer-note"
                name="reviewerNote"
                form={approveFormId}
                defaultValue=""
                required
                minLength={15}
                rows={3}
                placeholder="Add a short note on why this candidate should move to Zia call."
                className="mt-1 w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-xs text-slate-700"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Minimum 15 characters.
              </p>
            </div>
          </div>
        ) : null}

        {isZiaReviewStage ? (
          <div className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[#0f172a]">
                  Introduction Call checklist
                </p>
                <p className="mt-1 text-[11px] text-slate-600">
                  Complete this before moving the candidate to NDA.
                </p>
              </div>
              <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                Required
              </span>
            </div>

            <div className="mt-3 space-y-2">
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="ziaReviewChecklistCommunication"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>Candidate communicated clearly and confidently.</span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="ziaReviewChecklistExperience"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  Candidate has relevant hands-on experience for this role.
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="ziaReviewChecklistDepth"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  Candidate explained past account work with enough depth.
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="ziaReviewChecklistLogistics"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  Candidate expectations on CTC, notice, and work setup are
                  workable.
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-md border border-[#d7e5f8] bg-white px-3 py-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  name="ziaReviewChecklistRecommendation"
                  form={approveFormId}
                  value="confirmed"
                  required
                  className="mt-0.5 h-4 w-4 rounded border-[#c8d9f3] text-[#004AAD]"
                />
                <span>
                  I am confident this candidate should move to NDA and audit.
                </span>
              </label>
            </div>

            <div className="mt-3">
              <label
                className="block text-xs font-medium text-slate-700"
                htmlFor="zia-review-note"
              >
                Review note
              </label>
              <textarea
                id="zia-review-note"
                name="ziaReviewNote"
                form={approveFormId}
                defaultValue={candidate.ziaFeedback ?? ""}
                required
                minLength={20}
                rows={3}
                placeholder="Add a short note on why this candidate should move to NDA."
                className="mt-1 w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-xs text-slate-700"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Minimum 20 characters.
              </p>
            </div>
          </div>
        ) : null}
      </>
    ) : null;

  const helperText =
    candidate.stage === "ai_interview" ? (
      <p className="text-[11px] text-slate-600">
        AI interview moves automatically after completion or review. Use manual
        stage change only for recovery.
      </p>
    ) : isNdaStage && !ndaAccepted ? (
      <p className="text-[11px] text-amber-700">
        NDA pending. Share audit only after NDA is signed.
      </p>
    ) : isNdaStage && ndaAccepted ? (
      <p className="text-[11px] text-slate-600">
        Access shared by HR. Click approve to start audit timeline.
      </p>
    ) : isBackgroundVerificationStage && !backgroundVerificationComplete ? (
      <p className="text-[11px] text-amber-700">
        Waiting for both reference responses and payslip verification before
        sending LOI.
      </p>
    ) : null;

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {errorText ? (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorText}
          </div>
        ) : null}
        {reviewQueued ? (
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            Monica review queued.
          </div>
        ) : null}
        {reviewPending ? (
          <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-700">
            Monica review is already in progress.
          </div>
        ) : null}
        {sentNow ? (
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            Reply sent to candidate.
          </div>
        ) : null}
        {publicStatusSent ? (
          <div className="mb-4 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
            Public status link sent to candidate.
          </div>
        ) : null}

        <div className="mb-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-[#0f172a]">
                {candidate.firstName} {candidate.lastName}
              </h1>
              <p className="text-sm text-slate-600">{candidate.email}</p>
              <p className="text-xs text-slate-500">
                Role: {candidate.role?.title ?? "Unassigned"}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href={`/api/candidates/${candidate.id}/resume`}
                className="rounded-md border border-[#c8d9f3] px-3 py-2 text-xs text-[#004AAD]"
              >
                View Resume
              </a>
              <Link
                href="/pipeline"
                className="rounded-md border border-[#c8d9f3] px-3 py-2 text-xs text-[#004AAD]"
              >
                Back to pipeline
              </Link>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <HeaderMetric
              label="Current stage"
              value={STAGE_LABELS[candidate.stage] ?? candidate.stage}
            />
            <HeaderMetric
              label="Source"
              value={formatCompactValue(candidate.source)}
            />
            <HeaderMetric
              label="Last activity"
              value={latestActivity.label}
              hint={formatDateTimeIST(latestActivity.at)}
            />
            <HeaderMetric
              label="In stage"
              value={timeInStageLabel}
              hint={`Since ${formatDateTimeIST(stageEnteredAt)}`}
            />
          </div>
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-3">
          <section className="space-y-4 lg:col-span-2">
            <CandidateDetailActionPanel
              stageBadgeLabel={STAGE_LABELS[candidate.stage] ?? candidate.stage}
              currentStageLabel={
                STAGE_LABELS[candidate.stage] ?? candidate.stage
              }
              nextStageLabel={nextStageLabel}
              stageActionUrl={stageActionUrl}
              deleteActionUrl={deleteActionUrl}
              approveFormId={approveFormId}
              rejectFormId={rejectFormId}
              moveFormId={moveFormId}
              deleteFormId={deleteFormId}
              approveButtonLabel={approveButtonLabel}
              approveButtonTitle={approveButtonTitle}
              canApprove={canApprove}
              stageOptions={stageOptions}
              rejectionReason={
                candidate.rejectionReason ??
                "Not a fit for current role requirements"
              }
              moveReason="Manual stage change"
              restartActionUrl={restartActionUrl}
              userCanDelete={user.role === "admin"}
              approveFields={approveFields}
              helperText={helperText}
            />

            <form
              id={verifyPayslipsFormId}
              action={`/api/candidates/${candidate.id}/background-verification/verify-payslips`}
              method="post"
              className="hidden"
            />

            <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#0f172a]">
                    Profile
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Core hiring context stays visible here.
                  </p>
                </div>
                <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                  {STAGE_LABELS[candidate.stage] ?? candidate.stage}
                </span>
              </div>

              <div className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
                <Field
                  label="Role"
                  value={candidate.role?.title ?? "Unassigned"}
                />
                <Field
                  label="Platform"
                  value={formatCompactValue(candidate.platform)}
                />
                <Field
                  label="Level"
                  value={formatCompactValue(candidate.level)}
                />
                <Field
                  label="Source"
                  value={formatCompactValue(candidate.source)}
                />
                <Field
                  label="Location"
                  value={candidate.currentLocation || "-"}
                />
                <Field label="Phone" value={candidate.phone || "-"} />
                <Field
                  label="Total Experience"
                  value={candidate.totalExperience || "-"}
                />
                <Field
                  label="Relevant Experience"
                  value={candidate.relevantExperience || "-"}
                />
                <Field
                  label="Current CTC"
                  value={candidate.currentCtc || "-"}
                />
                <Field
                  label="Expected CTC"
                  value={candidate.expectedCtc || "-"}
                />
                <Field
                  label="Notice Period"
                  value={candidate.noticePeriod || "-"}
                />
                <Field
                  label="Applied At"
                  value={formatDateIST(candidate.createdAt)}
                />
                <Field
                  label="Agency Experience"
                  value={candidate.hasAgencyExperience ? "Yes" : "No"}
                />
                <Field
                  label="Niche Experience"
                  value={candidate.hasNicheExperience ? "Yes" : "No"}
                />
                <Field
                  label="Open to Relocate"
                  value={candidate.willingToRelocate ? "Yes" : "No"}
                />
                <Field
                  label="LinkedIn"
                  value={
                    candidate.linkedinUrl ? (
                      <a
                        href={candidate.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#004AAD] underline"
                      >
                        Open profile
                      </a>
                    ) : (
                      "-"
                    )
                  }
                />
                <Field
                  label="Portfolio"
                  value={
                    candidate.portfolioUrl ? (
                      <a
                        href={candidate.portfolioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#004AAD] underline"
                      >
                        Open portfolio
                      </a>
                    ) : (
                      "-"
                    )
                  }
                />
                <Field
                  label="Referred By"
                  value={candidate.referredBy || "-"}
                />
              </div>
            </section>

            <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0f172a]">
                    Notes
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Latest review notes and stage context stay in one feed.
                  </p>
                </div>
                <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                  Visible
                </span>
              </div>

              <div className="mt-4">
                <NoteThread items={visibleNotes.threadItems} />
              </div>

              <form
                action={`/api/candidates/${candidate.id}/notes`}
                method="post"
                className="mt-5 space-y-2 border-t border-[#eef3fb] pt-4"
              >
                <label
                  className="block text-xs font-medium text-slate-700"
                  htmlFor="human-notes"
                >
                  General notes
                </label>
                <textarea
                  id="human-notes"
                  name="humanNotes"
                  defaultValue={candidate.humanNotes ?? ""}
                  rows={5}
                  className="w-full rounded-md border border-[#c8d9f3] px-3 py-2 text-sm"
                  placeholder="Add anything the next reviewer should know."
                />
                <button
                  className="rounded-md bg-[#004AAD] px-3 py-2 text-xs font-semibold text-white"
                  type="submit"
                >
                  Save Notes
                </button>
              </form>
            </section>

            {candidate.ziaCallScheduledAt || candidate.ziaCallCompletedAt ? (
              <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  Introduction Call Details
                </h3>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-1 text-slate-800">
                      {introCallCompleted ? "Completed" : "Scheduled"}
                    </p>
                  </div>
                  {candidate.ziaCallCompletedAt ? (
                    <div>
                      <p className="text-xs text-slate-500">Completed At</p>
                      <p className="mt-1 text-slate-800">
                        {candidate.ziaCallCompletedAt.toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                  ) : null}
                  {candidate.ziaCallScheduledAt ? (
                    <div>
                      <p className="text-xs text-slate-500">Scheduled For</p>
                      <p className="mt-1 text-slate-800">
                        {candidate.ziaCallScheduledAt.toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                  ) : null}
                  {candidate.ziaCallLink ? (
                    <div>
                      <p className="text-xs text-slate-500">Meet Link</p>
                      <a
                        href={candidate.ziaCallLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 text-xs text-[#004AAD] underline"
                      >
                        Join Call
                      </a>
                    </div>
                  ) : null}
                  {candidate.ziaFeedback ? (
                    <div className="sm:col-span-3">
                      <p className="text-xs text-slate-500">Review Note</p>
                      <p className="mt-1 whitespace-pre-wrap text-slate-800">
                        {candidate.ziaFeedback}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {founderScheduledAt ? (
              <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  Founder Call Details
                </h3>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Scheduled</p>
                    <p className="mt-1 text-slate-800">
                      {founderScheduledAt.toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  {founderCallLink ? (
                    <div>
                      <p className="text-xs text-slate-500">Meet Link</p>
                      <a
                        href={founderCallLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 text-xs text-[#004AAD] underline"
                      >
                        Join Call
                      </a>
                    </div>
                  ) : null}
                  {candidate.founderCallCompletedAt ? (
                    <div>
                      <p className="text-xs text-slate-500">Completed</p>
                      <p className="mt-1 text-slate-800">
                        {candidate.founderCallCompletedAt.toLocaleString(
                          "en-IN",
                          {
                            timeZone: "Asia/Kolkata",
                            dateStyle: "medium",
                            timeStyle: "short",
                          },
                        )}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {founderCall2ScheduledAt ? (
              <div className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-5">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  Second Founder Call Details
                </h3>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Scheduled</p>
                    <p className="mt-1 text-slate-800">
                      {founderCall2ScheduledAt.toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  {founderCall2Link ? (
                    <div>
                      <p className="text-xs text-slate-500">Meet Link</p>
                      <a
                        href={founderCall2Link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 text-xs text-[#004AAD] underline"
                      >
                        Join Call
                      </a>
                    </div>
                  ) : null}
                  {candidate.founderCall2CompletedAt ? (
                    <div>
                      <p className="text-xs text-slate-500">Completed</p>
                      <p className="mt-1 text-slate-800">
                        {candidate.founderCall2CompletedAt.toLocaleString(
                          "en-IN",
                          {
                            timeZone: "Asia/Kolkata",
                            dateStyle: "medium",
                            timeStyle: "short",
                          },
                        )}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {candidate.ndaRecord ? (
              <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  NDA Status
                </h3>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-4">
                  <div>
                    <p className="text-xs text-slate-500">Status</p>
                    <p className="mt-1 text-slate-800">
                      {candidate.ndaRecord.acceptedAt
                        ? candidate.stage === "nda_audit"
                          ? "Signed. Waiting for HR to share audit access."
                          : "Signed"
                        : "Pending Signature"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Link Expires</p>
                    <p className="mt-1 text-slate-800">
                      {formatDateTimeIST(candidate.ndaRecord.tokenExpiresAt)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">Audit Access Email</p>
                    {ndaAuditAccessEmail ? (
                      <a
                        href={`mailto:${ndaAuditAccessEmail}`}
                        className="mt-1 block truncate text-[#004AAD] underline"
                        title={ndaAuditAccessEmail}
                      >
                        {ndaAuditAccessEmail}
                      </a>
                    ) : (
                      <p className="mt-1 text-slate-800">Not captured</p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Actions</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {!candidate.ndaRecord.acceptedAt &&
                      candidate.ndaRecord.token ? (
                        <a
                          href={`/n/${candidate.ndaRecord.token}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-[#004AAD] underline"
                        >
                          Open NDA Link
                        </a>
                      ) : null}
                      {candidate.ndaRecord.signedPdfPath ? (
                        <a
                          href={`/api/candidates/${candidate.id}/nda`}
                          className="text-xs text-[#004AAD] underline"
                        >
                          View Signed NDA
                        </a>
                      ) : null}
                    </div>
                  </div>
                </div>
              </section>
            ) : null}

            {candidate.auditSubmission ? (
              <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      Audit Submission
                    </h3>
                    {candidate.auditBrand ? (
                      <p className="mt-1 text-xs text-slate-500">
                        Brand: {candidate.auditBrand}
                        {candidate.auditBrandUrl ? (
                          <>
                            {" "}
                            (<a href={candidate.auditBrandUrl} target="_blank" rel="noopener noreferrer" className="text-[#004AAD] underline">{candidate.auditBrandUrl}</a>)
                          </>
                        ) : null}
                      </p>
                    ) : null}
                  </div>
                  <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                    {candidate.auditSubmission.submittedAt ? "Submitted" : "Pending"}
                  </span>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">Files</p>
                    <p className="mt-1 text-slate-800">
                      {candidate.auditSubmission.files.length > 0
                        ? `${candidate.auditSubmission.files.length} file${candidate.auditSubmission.files.length === 1 ? "" : "s"} uploaded`
                        : "No files yet"}
                    </p>
                    {candidate.auditSubmission.files.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {candidate.auditSubmission.files.map((file) => (
                          <a
                            key={file.id}
                            href={`/api/audit/files/${file.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-[#004AAD] underline"
                          >
                            {file.originalName}
                          </a>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  {candidate.auditSubmission.notes ? (
                    <div>
                      <p className="text-xs text-slate-500">Candidate Notes</p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-slate-800">
                        {candidate.auditSubmission.notes}
                      </p>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}

            {candidate.backgroundVerification ? (
              <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      Background Verification
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Both references and payslips must clear before Letter of
                      Intent is sent.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                    {backgroundVerificationComplete ? "Complete" : "Pending"}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Candidate Submission
                    </p>
                    <p className="mt-1 text-slate-800">
                      {candidate.backgroundVerification.submittedAt
                        ? formatDateTimeIST(
                            candidate.backgroundVerification.submittedAt,
                          )
                        : "Pending"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Payslips</p>
                    <p className="mt-1 text-slate-800">
                      {candidate.backgroundVerification.payslipsVerifiedAt
                        ? "Verified"
                        : candidate.backgroundVerification.payslips.length > 0
                          ? "Uploaded. Waiting for review."
                          : "Pending upload"}
                    </p>
                    {candidate.backgroundVerification.payslips.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {candidate.backgroundVerification.payslips.map(
                          (payslip) => (
                            <a
                              key={payslip.id}
                              href={`/api/background-verification/payslips/${payslip.id}`}
                              className="text-xs text-[#004AAD] underline"
                            >
                              {payslip.originalName}
                            </a>
                          ),
                        )}
                      </div>
                    ) : null}
                    {!candidate.backgroundVerification.payslipsVerifiedAt &&
                    candidate.backgroundVerification.payslips.length > 0 ? (
                      <button
                        form={verifyPayslipsFormId}
                        type="submit"
                        className="mt-2 rounded-md border border-[#c8d9f3] px-2 py-1 text-xs font-semibold text-[#004AAD]"
                      >
                        Mark Payslips Verified
                      </button>
                    ) : null}
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">
                      Candidate Follow-up
                    </p>
                    <p className="mt-1 text-slate-800">
                      {candidate.backgroundVerification.candidateFollowedUpAt
                        ? formatDateTimeIST(
                            candidate.backgroundVerification
                              .candidateFollowedUpAt,
                          )
                        : "Not sent"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {candidate.backgroundVerification.references.map(
                    (reference) => (
                      <div
                        key={reference.id}
                        className="rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#0f172a]">
                              Reference {reference.slot}
                            </p>
                            <p className="text-xs text-slate-600">
                              {reference.name}
                            </p>
                          </div>
                          <span className="rounded-full border border-[#c8d9f3] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
                            {reference.respondedAt ? "Submitted" : "Pending"}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-xs text-slate-700">
                          <p>Email: {reference.email}</p>
                          <p>Phone: {reference.phone}</p>
                          <p>Relationship: {reference.relationship || "-"}</p>
                          <p>
                            Due:{" "}
                            {reference.responseDueAt
                              ? formatDateTimeIST(reference.responseDueAt)
                              : "-"}
                          </p>
                          {reference.respondentName ? (
                            <p>Responded By: {reference.respondentName}</p>
                          ) : null}
                          {reference.respondentRoleCompany ? (
                            <p>
                              Respondent Role: {reference.respondentRoleCompany}
                            </p>
                          ) : null}
                          {reference.workingRelationship ? (
                            <p>
                              Working Relationship:{" "}
                              {reference.workingRelationship}
                            </p>
                          ) : null}
                          {reference.workedTogetherDuration ? (
                            <p>
                              Worked Together:{" "}
                              {reference.workedTogetherDuration}
                            </p>
                          ) : null}
                          {reference.directlyManagedCandidate !== null &&
                          reference.directlyManagedCandidate !== undefined ? (
                            <p>
                              Direct Manager:{" "}
                              {reference.directlyManagedCandidate
                                ? "Yes"
                                : "No"}
                            </p>
                          ) : null}
                          {reference.rehireDecision ? (
                            <p>
                              Would Rehire:{" "}
                              {formatBackgroundReferenceRehireDecision(
                                reference.rehireDecision,
                              )}
                            </p>
                          ) : null}
                        </div>
                        {reference.reliabilityRating ||
                        reference.ownershipRating ||
                        reference.communicationRating ||
                        reference.professionalismRating ||
                        reference.roleFitRating ? (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <RatingChip
                              label="Reliability"
                              rating={reference.reliabilityRating}
                            />
                            <RatingChip
                              label="Ownership"
                              rating={reference.ownershipRating}
                            />
                            <RatingChip
                              label="Communication"
                              rating={reference.communicationRating}
                            />
                            <RatingChip
                              label="Professionalism"
                              rating={reference.professionalismRating}
                            />
                            <RatingChip
                              label="Role Fit"
                              rating={reference.roleFitRating}
                            />
                          </div>
                        ) : null}
                        <div className="mt-3 space-y-2 text-xs text-slate-700">
                          {reference.strengths ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                Strengths
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">
                                {reference.strengths}
                              </p>
                            </div>
                          ) : null}
                          {reference.improvementAreas ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                Improvement Areas
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">
                                {reference.improvementAreas}
                              </p>
                            </div>
                          ) : null}
                          {reference.concerns ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                Concerns
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">
                                {reference.concerns}
                              </p>
                            </div>
                          ) : null}
                          {reference.rehireDetails ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                Rehire Note
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">
                                {reference.rehireDetails}
                              </p>
                            </div>
                          ) : null}
                          {!reference.strengths &&
                          !reference.improvementAreas &&
                          !reference.concerns &&
                          !reference.rehireDetails &&
                          reference.comments ? (
                            <div>
                              <p className="font-semibold text-slate-800">
                                Comments
                              </p>
                              <p className="mt-1 whitespace-pre-wrap">
                                {reference.comments}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </section>
            ) : null}

            {hasLoiData ? (
              <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  Letter of Intent
                </h3>
                <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
                  <div>
                    <p className="text-xs text-slate-500">Designation</p>
                    <p className="mt-1 text-slate-800">
                      {loiDetails?.designation || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Initial CTC</p>
                    <p className="mt-1 text-slate-800">
                      {loiDetails?.initialCtcInr || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Date of Joining</p>
                    <p className="mt-1 text-slate-800">
                      {loiDetails?.dateOfJoining || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Work Mode</p>
                    <p className="mt-1 text-slate-800">
                      {workLocationModeLabel(loiDetails?.workLocationMode)}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-slate-500">Work Location</p>
                    <p className="mt-1 text-slate-800">
                      {loiDetails?.workLocationAddress ||
                        "Banjara Hills, Road No. 2, Hyderabad"}
                    </p>
                  </div>
                </div>
              </section>
            ) : null}

            <section className="rounded-xl border border-[#d7e5f8] bg-[#f8fbff] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0f172a]">
                    Public status link
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Reissue the candidate&apos;s public status link without
                    digging through old emails.
                  </p>
                </div>
                <form
                  action={`/api/candidates/${candidate.id}/public-status/resend`}
                  method="post"
                >
                  <button
                    type="submit"
                    className="h-9 rounded-md border border-[#c8d9f3] bg-white px-3 text-xs font-semibold text-[#004AAD] transition hover:bg-[#f6f9ff]"
                  >
                    Resend status link
                  </button>
                </form>
              </div>
            </section>

            {callSchedulingStage ? (
              <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
                <h3 className="text-sm font-semibold text-[#0f172a]">
                  {callSchedulingStage === "founder_call_2"
                    ? "Second Founder Call Scheduling Link"
                    : callSchedulingStage === "technical_review"
                      ? "Technical Review Call Scheduling Link"
                      : "Candidate Scheduling Link"}
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Share this link with the candidate. They will choose a slot
                  and enter their email to receive invite.
                  {callSchedulingStage === "technical_review"
                    ? " Senior media buyer will discuss the audit with the candidate."
                    : callSchedulingStage === "founder_call_2"
                      ? candidate.platform === "meta"
                        ? " Second founder slot is routed to Krishna."
                        : candidate.platform === "google"
                          ? " Second founder slot is routed to Bhanu."
                          : " Second founder page shows combined slots from Bhanu and Krishna."
                      : callSchedulingStage === "founder_call"
                        ? candidate.platform === "google"
                          ? " Founder slot is routed to Krishna."
                          : candidate.platform === "meta"
                            ? " Founder slot is routed to Bhanu."
                            : " Founder page shows combined slots from Bhanu and Krishna."
                        : ""}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href={callScheduleLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center rounded-md border border-[#c8d9f3] px-3 py-2 text-xs font-medium text-[#004AAD]"
                  >
                    Open scheduling link
                  </a>
                  <CopyLinkButton
                    value={callScheduleLink}
                    className="inline-flex items-center rounded-md border border-[#c8d9f3] bg-white px-3 py-2 text-xs font-semibold text-[#004AAD]"
                  />
                </div>
              </section>
            ) : null}

            <CandidateConversationWorkspace
              candidateId={candidate.id}
              emailThreadId={candidate.emailThreadId}
              latestConversationMessage={latestConversationMessage}
              previousConversationMessages={previousConversationMessages}
              latestDraft={
                latestDraft
                  ? {
                      subject: latestDraft.subject,
                      bodyText: latestDraft.bodyText,
                    }
                  : null
              }
              inboxDraftState={inboxDraftState}
              sentNow={sentNow}
            />

            <DropdownSection
              title="Stage Timeline"
              description="Who moved the candidate, when it happened, and why."
              badgeLabel="Audit"
            >
              <div className="divide-y divide-[#eef3fb]">
                {candidate.stageHistory.length > 0 ? (
                  candidate.stageHistory.map((event) => (
                    <div key={event.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0f172a]">
                            {event.fromStage
                              ? (STAGE_LABELS[event.fromStage] ??
                                event.fromStage)
                              : "Start"}{" "}
                            to {STAGE_LABELS[event.toStage] ?? event.toStage}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            By {event.changedBy}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTimeIST(event.createdAt)}
                        </p>
                      </div>
                      {event.reason ? (
                        <p className="mt-2 text-xs text-slate-600">
                          {event.reason}
                        </p>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="py-1 text-xs text-slate-500">
                    No stage updates yet.
                  </p>
                )}
              </div>
            </DropdownSection>

            <DropdownSection
              title="Delivery Timeline"
              description="System-sent emails and template delivery status stay here for audit."
              badgeLabel="Audit"
            >
              <div className="divide-y divide-[#eef3fb]">
                {candidate.emailLogs.length > 0 ? (
                  candidate.emailLogs.map((item) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0f172a]">
                            {item.subject}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            Template: {item.templateKey} | Status:{" "}
                            {formatCompactValue(item.status)}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTimeIST(item.sentAt)}
                        </p>
                      </div>
                      {item.errorMessage ? (
                        <p className="mt-2 text-xs text-red-700">
                          {item.errorMessage}
                        </p>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="py-1 text-xs text-slate-500">
                    No emails logged yet.
                  </p>
                )}
              </div>
            </DropdownSection>
          </section>

          <section className="space-y-4">
            <div className="rounded-xl border border-[#d7e5f8] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#0f172a]">
                Monica&apos;s Candidate Review
              </h3>
              <p className="mt-2 text-3xl font-semibold text-[#004AAD]">
                {reviewDisplay.score ?? "-"}
              </p>
              <p className="text-xs text-slate-500">Score / 100</p>

              {reviewDisplay.status === "completed" && reviewDisplay.summary ? (
                <>
                  <p className="mt-3 text-sm text-slate-700">
                    {reviewDisplay.summary}
                  </p>
                  {reviewDisplay.rerunInProgress ? (
                    <p className="mt-2 text-xs text-slate-500">
                      Monica re-run in progress.
                    </p>
                  ) : null}
                </>
              ) : (
                <div className="mt-2 space-y-2">
                  <p className="text-sm text-slate-500">
                    {reviewDisplay.message ?? "Review pending"}
                  </p>
                  {!hasActiveReviewJob ? (
                    <form
                      action={`/api/candidates/${candidate.id}/score`}
                      method="post"
                    >
                      <button
                        className="rounded-md bg-[#004AAD] px-3 py-2 text-xs font-semibold text-white"
                        type="submit"
                      >
                        Re-run Monica Review
                      </button>
                    </form>
                  ) : null}
                </div>
              )}
              {reviewDisplay.status === "completed" && !hasActiveReviewJob ? (
                <form
                  action={`/api/candidates/${candidate.id}/score`}
                  method="post"
                  className="mt-3"
                >
                  <button
                    className="rounded-md border border-[#c8d9f3] px-3 py-2 text-xs font-semibold text-[#004AAD]"
                    type="submit"
                  >
                    Re-run Monica Review
                  </button>
                </form>
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <div className="mt-1 break-all text-sm text-slate-800">{value}</div>
    </div>
  );
}

function DropdownSection({
  title,
  description,
  badgeLabel,
  children,
}: {
  title: string;
  description: string;
  badgeLabel?: string;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-[#d7e5f8] bg-white">
      <summary className="flex cursor-pointer list-none flex-wrap items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
        <div>
          <h3 className="text-sm font-semibold text-[#0f172a]">{title}</h3>
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        </div>
        <div className="flex items-center gap-3">
          {badgeLabel ? (
            <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#004AAD]">
              {badgeLabel}
            </span>
          ) : null}
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#c8d9f3] text-sm text-[#004AAD] transition group-open:rotate-180">
            ▾
          </span>
        </div>
      </summary>
      <div className="border-t border-[#eef3fb] p-4">{children}</div>
    </details>
  );
}

function NoteThread({ items }: { items: CandidateNoteThreadItem[] }) {
  if (items.length === 0) {
    return <p className="text-xs text-slate-500">No notes added yet.</p>;
  }

  return (
    <div className="border-l border-[#d7e5f8] pl-4">
      {items.map((item, index) => (
        <div
          key={`${item.title}-${item.createdAt?.toISOString() ?? "undated"}-${item.body}`}
          className={`relative pl-3 ${index === 0 ? "" : "pt-4"}`}
        >
          <span className="absolute -left-[22px] top-2 h-2.5 w-2.5 rounded-full border border-[#c8d9f3] bg-white" />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#004AAD]">
                {item.title}
              </p>
              <p className="mt-1 text-xs text-slate-500">{item.context}</p>
            </div>
            {item.createdAt ? (
              <p className="text-xs text-slate-500">
                {formatDateTimeIST(item.createdAt)}
              </p>
            ) : null}
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
            {item.body}
          </p>
        </div>
      ))}
    </div>
  );
}

function HeaderMetric({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-[#d7e5f8] bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <div className="mt-1 text-sm font-semibold text-[#0f172a]">{value}</div>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

function RatingChip({
  label,
  rating,
}: {
  label: string;
  rating: number | null | undefined;
}) {
  if (!rating) {
    return null;
  }

  return (
    <span className="rounded-full border border-[#c8d9f3] bg-white px-2.5 py-1 text-[11px] font-medium text-[#004AAD]">
      {label}: {rating}/5
    </span>
  );
}
