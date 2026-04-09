"use client";

import { useState, type ReactNode } from "react";

import { RestartButton } from "@/components/hiring/restart-button";
import { STAGE_LABELS } from "@/lib/constants";

type CandidateDetailActionPanelProps = {
  stageBadgeLabel: string;
  currentStageLabel: string;
  nextStageLabel?: string | null;
  stageActionUrl: string;
  deleteActionUrl: string;
  approveFormId: string;
  rejectFormId: string;
  moveFormId: string;
  deleteFormId: string;
  approveButtonLabel: string;
  approveButtonTitle: string;
  canApprove: boolean;
  stageOptions: string[];
  rejectionReason: string;
  moveReason: string;
  restartActionUrl?: string | null;
  userCanDelete: boolean;
  approveFields?: ReactNode;
  helperText?: ReactNode;
  defaultOpenPanel?: "reject" | "more" | null;
};

export function CandidateDetailActionPanel({
  stageBadgeLabel,
  currentStageLabel,
  nextStageLabel,
  stageActionUrl,
  deleteActionUrl,
  approveFormId,
  rejectFormId,
  moveFormId,
  deleteFormId,
  approveButtonLabel,
  approveButtonTitle,
  canApprove,
  stageOptions,
  rejectionReason,
  moveReason,
  restartActionUrl = null,
  userCanDelete,
  approveFields,
  helperText,
  defaultOpenPanel = null,
}: CandidateDetailActionPanelProps) {
  const [openPanel, setOpenPanel] = useState<"reject" | "more" | null>(defaultOpenPanel);
  const isRejectOpen = openPanel === "reject";
  const isMoreOpen = openPanel === "more";

  return (
    <div className="rounded-xl border border-[#d7e5f8] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#0f172a]">Actions</h3>
          <p className="mt-1 text-xs text-slate-600">
            <span className="font-medium text-[#0f172a]">Current stage:</span> {currentStageLabel}
            {nextStageLabel ? (
              <>
                <span className="px-2 text-slate-300">|</span>
                <span className="font-medium text-[#0f172a]">Next normal step:</span> {nextStageLabel}
              </>
            ) : null}
          </p>
        </div>
        <span className="rounded-full bg-[#E6EFF9] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#004AAD]">
          {stageBadgeLabel}
        </span>
      </div>

      <form id={approveFormId} action={stageActionUrl} method="post" className="hidden">
        <input type="hidden" name="action" value="approve" />
      </form>
      <form id={rejectFormId} action={stageActionUrl} method="post" className="hidden">
        <input type="hidden" name="action" value="reject" />
      </form>
      <form id={moveFormId} action={stageActionUrl} method="post" className="hidden">
        <input type="hidden" name="action" value="move" />
      </form>
      <form id={deleteFormId} action={deleteActionUrl} method="post" className="hidden" />

      {approveFields ? <div className="mt-4">{approveFields}</div> : null}

      <div className="mt-4 rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#004AAD]">Primary action</p>
        <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-center">
          <button
            form={approveFormId}
            className="h-11 flex-1 rounded-md bg-[#004AAD] px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
            type="submit"
            disabled={!canApprove}
            title={approveButtonTitle}
          >
            {approveButtonLabel}
          </button>
          <p className="text-xs text-slate-500 lg:max-w-xs">{approveButtonTitle}</p>
        </div>
      </div>

      {restartActionUrl ? (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-800">
            Restart
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Reopen this candidate to AI interview and send a fresh invite.
          </p>
          <div className="mt-3">
            <RestartButton actionUrl={restartActionUrl} />
          </div>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOpenPanel(isRejectOpen ? null : "reject")}
          aria-controls={`${rejectFormId}-panel`}
          aria-expanded={isRejectOpen}
          className="h-10 rounded-md border border-red-200 bg-white px-4 text-sm font-semibold text-red-700 transition hover:bg-red-50"
        >
          Reject
        </button>

        <button
          type="button"
          onClick={() => setOpenPanel(isMoreOpen ? null : "more")}
          aria-controls={`${moveFormId}-panel`}
          aria-expanded={isMoreOpen}
          className="h-10 rounded-md border border-[#d7e5f8] bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Manual override
        </button>
      </div>

      {isRejectOpen ? (
        <div id={`${rejectFormId}-panel`} className="mt-3 rounded-lg border border-red-200 bg-[#fff7f7] p-3">
          <p className="text-sm font-semibold text-[#0f172a]">Reject candidate</p>
          <p className="mt-1 text-xs text-slate-600">Add a reason, then confirm the rejection.</p>
          <input
            name="reason"
            form={rejectFormId}
            defaultValue={rejectionReason}
            className="mt-3 h-10 w-full rounded-md border border-[#f3c7c7] bg-white px-3 text-sm"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <button form={rejectFormId} className="h-10 rounded-md bg-red-600 px-4 text-sm font-semibold text-white" type="submit">
              Confirm reject
            </button>
            <button
              type="button"
              onClick={() => setOpenPanel(null)}
              className="h-10 rounded-md border border-transparent px-2 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {isMoreOpen ? (
        <div id={`${moveFormId}-panel`} className="mt-3 rounded-lg border border-[#d7e5f8] bg-[#f8fbff] p-3">
          <p className="text-sm font-semibold text-[#0f172a]">Manual stage change</p>
          <p className="mt-1 text-xs text-slate-600">Use this only when you need to override the normal flow.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-[170px_1fr]">
            <select
              name="toStage"
              form={moveFormId}
              defaultValue=""
              required
              className="h-10 w-full rounded-md border border-[#c8d9f3] bg-white px-3 text-sm"
            >
              <option value="">Select stage</option>
              {stageOptions.map((option) => (
                <option key={option} value={option}>
                  {STAGE_LABELS[option] ?? option}
                </option>
              ))}
            </select>
            <input
              type="text"
              name="moveReason"
              form={moveFormId}
              defaultValue={moveReason}
              className="h-10 w-full rounded-md border border-[#c8d9f3] bg-white px-3 text-sm"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button form={moveFormId} className="h-10 rounded-md border border-[#c8d9f3] bg-white px-4 text-sm font-semibold text-[#004AAD]" type="submit">
              Update stage manually
            </button>
            <button
              type="button"
              onClick={() => setOpenPanel(null)}
              className="h-10 rounded-md border border-transparent px-2 text-sm font-medium text-slate-600"
            >
              Cancel
            </button>
          </div>

          {userCanDelete ? (
            <div className="mt-4 rounded-lg border border-red-200 bg-white p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-red-700">Danger zone</p>
              <p className="mt-1 text-sm text-slate-600">Delete candidate permanently.</p>
              <button
                form={deleteFormId}
                className="mt-3 h-10 rounded-md border border-red-300 bg-white px-4 text-sm font-semibold text-red-700"
                type="submit"
                title="Delete candidate permanently"
              >
                Delete permanently
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {helperText ? <div className="mt-3">{helperText}</div> : null}
    </div>
  );
}
