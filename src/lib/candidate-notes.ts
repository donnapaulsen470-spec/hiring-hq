import { STAGE_LABELS } from "@/lib/constants";

export type CandidateNoteThreadItem = {
  title: string;
  body: string;
  context: string;
  createdAt: Date | null;
};

type CandidateNoteInput = {
  interviewNotes?: string | null;
  ziaFeedback?: string | null;
  auditFeedback?: string | null;
  stageHistory: Array<{
    changedBy: string;
    createdAt: Date;
    reason: string | null;
    toStage: string;
  }>;
};

const GENERIC_STAGE_REASONS = new Set(["Approved", "Stage updated manually"]);

function pushThreadItemIfPresent(
  items: CandidateNoteThreadItem[],
  title: string,
  body?: string | null,
  context?: string,
  createdAt?: Date | null,
) {
  const trimmed = body?.trim();
  if (!trimmed) {
    return;
  }

  items.push({
    title,
    body: trimmed,
    context: context ?? "Saved by the team",
    createdAt: createdAt ?? null,
  });
}

export function buildCandidateNotes(input: CandidateNoteInput) {
  const threadItems: CandidateNoteThreadItem[] = [];
  const savedBodies = new Set<string>();
  const stageEventsByReason = new Map<
    string,
    CandidateNoteInput["stageHistory"][number]
  >();

  for (const event of input.stageHistory) {
    const reason = event.reason?.trim();
    if (!reason || GENERIC_STAGE_REASONS.has(reason)) {
      continue;
    }

    const existing = stageEventsByReason.get(reason);
    if (!existing || existing.createdAt.getTime() < event.createdAt.getTime()) {
      stageEventsByReason.set(reason, event);
    }
  }

  const pushSavedNote = (
    title: string,
    body?: string | null,
    fallbackContext?: string,
  ) => {
    const trimmed = body?.trim();
    if (!trimmed) {
      return;
    }

    const matchedEvent = stageEventsByReason.get(trimmed);
    pushThreadItemIfPresent(
      threadItems,
      title,
      trimmed,
      matchedEvent ? `By ${matchedEvent.changedBy}` : fallbackContext,
      matchedEvent?.createdAt ?? null,
    );
    savedBodies.add(trimmed);
  };

  pushSavedNote(
    "AI review note",
    input.interviewNotes,
    "Saved while approving the AI review",
  );
  pushSavedNote(
    "Introduction call note",
    input.ziaFeedback,
    "Saved while approving the introduction call",
  );
  pushSavedNote(
    "Audit note",
    input.auditFeedback,
    "Saved during the audit stage",
  );

  for (const event of input.stageHistory) {
    const reason = event.reason?.trim();
    if (!reason || GENERIC_STAGE_REASONS.has(reason)) {
      continue;
    }

    if (savedBodies.has(reason)) {
      continue;
    }

    pushThreadItemIfPresent(
      threadItems,
      `${STAGE_LABELS[event.toStage] ?? event.toStage} note`,
      reason,
      `By ${event.changedBy}`,
      event.createdAt,
    );
  }

  threadItems.sort(
    (left, right) =>
      (right.createdAt?.getTime() ?? Number.NEGATIVE_INFINITY) -
      (left.createdAt?.getTime() ?? Number.NEGATIVE_INFINITY),
  );

  return {
    threadItems,
  };
}
