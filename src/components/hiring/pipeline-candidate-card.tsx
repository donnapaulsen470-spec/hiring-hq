import { Check, Eye, Mail, X } from "lucide-react";

import { CandidateActionIconButton } from "@/components/hiring/candidate-action-icon-button";
import { canApproveFromPipelineBoard } from "@/lib/constants";
import { daysSince, formatDateIST } from "@/lib/utils";

type PipelineCandidateCardProps = {
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    platform: string | null;
    level: "senior" | "junior";
    stage: string;
    stageUpdatedAt: Date;
    createdAt: Date;
    monicaScore: number | null;
    role: {
      title: string;
    } | null;
  };
  siblingApplicationLabel: string | null;
  isAdmin: boolean;
};

export function PipelineCandidateCard({ candidate, siblingApplicationLabel, isAdmin }: PipelineCandidateCardProps) {
  const stageAge = `${daysSince(candidate.stageUpdatedAt)}d`;
  const score = candidate.monicaScore ?? "-";

  return (
    <article data-candidate-card="1" className="rounded-[22px] border border-[#d7e5f8] bg-white px-4 py-4 text-xs transition">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold leading-tight text-slate-900">
            {candidate.firstName} {candidate.lastName}
          </p>
          <p className="mt-2 text-[11px] leading-snug text-slate-600">{candidate.role?.title ?? "Unassigned"}</p>
        </div>
        <span
          data-card-age="1"
          className="shrink-0 rounded-xl bg-slate-100 px-3 py-1 text-[11px] font-semibold leading-none text-slate-700"
        >
          {stageAge}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {candidate.platform ? (
          <span className="rounded-xl bg-[#E6EFF9] px-2.5 py-1 text-[10px] font-medium capitalize leading-none text-[#004AAD]">
            {candidate.platform}
          </span>
        ) : null}
        <span className="rounded-xl bg-[#E6EFF9] px-2.5 py-1 text-[10px] font-medium capitalize leading-none text-[#004AAD]">
          {candidate.level}
        </span>
        {siblingApplicationLabel ? (
          <span className="rounded-xl bg-amber-100 px-2.5 py-1 text-[10px] font-semibold leading-none text-amber-800">
            {siblingApplicationLabel}
          </span>
        ) : null}
      </div>

      <div data-card-meta-row="1" className="mt-3 flex items-center justify-between gap-2 border-t border-[#eef4fb] pt-3">
        <p className="text-[11px] font-medium text-slate-500">{formatDateIST(candidate.createdAt)}</p>
        <span
          data-card-score-chip="1"
          className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold leading-none text-emerald-700"
        >
          Score {score}
        </span>
      </div>

      <div data-card-actions="1" className="mt-3 flex items-center gap-1.5">
        {canApproveFromPipelineBoard(candidate.stage) ? (
          <form action={`/api/candidates/${candidate.id}/stage`} method="post">
            <input type="hidden" name="action" value="approve" />
            <CandidateActionIconButton ariaLabel="Approve candidate" dataShortcut="approve" tone="primary">
              <Check size={14} strokeWidth={2.25} />
            </CandidateActionIconButton>
          </form>
        ) : null}

        <form action={`/api/candidates/${candidate.id}/stage`} method="post">
          <input type="hidden" name="action" value="reject" />
          <input type="hidden" name="reason" value="Not a fit for current role requirements" />
          <CandidateActionIconButton ariaLabel="Reject candidate" dataShortcut="reject" tone="danger">
            <X size={14} strokeWidth={2.25} />
          </CandidateActionIconButton>
        </form>

        {isAdmin ? (
          <form action={`/api/candidates/${candidate.id}/stage`} method="post">
            <input type="hidden" name="action" value="queue_email" />
            <input type="hidden" name="templateKey" value="application_received" />
            <CandidateActionIconButton ariaLabel="Queue email" dataShortcut="queue-email" tone="primary">
              <Mail size={14} strokeWidth={2.25} />
            </CandidateActionIconButton>
          </form>
        ) : null}

        <CandidateActionIconButton
          ariaLabel={candidate.stage === "interview_review" ? "Open AI review" : "View candidate"}
          href={`/pipeline/${candidate.id}`}
          tone={candidate.stage === "interview_review" ? "highlight" : "neutral"}
        >
          <Eye size={14} strokeWidth={2.25} />
        </CandidateActionIconButton>
      </div>
    </article>
  );
}
