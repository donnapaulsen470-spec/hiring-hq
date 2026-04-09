import { prisma } from "@/lib/db";
import { getCalibrationStats, shouldEarnAutoMode, shouldLoseAutoMode } from "@/lib/monica-calibration";

// ---------- types ----------

export type HighStakesInput = {
  actionType: string;
  candidateScore?: number;
  targetStage?: string;
  totalDecisions?: number;
  replyContent?: string;
  overridingHumanDecision?: boolean;
};

export type EvaluateActionResult =
  | { allowed: true; mode: string }
  | { allowed: false; reason: string; pendingActionId?: string };

// ---------- pure helpers ----------

const HIGH_STAKES_STAGES = new Set(["offer", "hired"]);
const COLD_START_THRESHOLD = 10;
const COMPENSATION_RE = /salary|compensation|ctc|lpa|package|offer letter|pay|remuneration/i;
const HIGH_SCORE_REJECT_THRESHOLD = 50;

export function isHighStakes(input: HighStakesInput): boolean {
  if (input.overridingHumanDecision) return true;

  if (input.actionType === "reject" && typeof input.candidateScore === "number") {
    if (input.candidateScore > HIGH_SCORE_REJECT_THRESHOLD) return true;
  }

  if (input.targetStage !== undefined && HIGH_STAKES_STAGES.has(input.targetStage)) {
    return true;
  }

  if (typeof input.totalDecisions === "number" && input.totalDecisions < COLD_START_THRESHOLD) {
    return true;
  }

  if (input.replyContent !== undefined && COMPENSATION_RE.test(input.replyContent)) {
    return true;
  }

  return false;
}

export function evaluateActionSync(input: {
  trustMode: string;
  isHighStakes: boolean;
}): { allowed: boolean; reason?: string } {
  if (input.trustMode === "draft") {
    return { allowed: false, reason: "draft_mode" };
  }

  if (input.isHighStakes) {
    return { allowed: false, reason: "high_stakes" };
  }

  // auto + not high stakes
  return { allowed: true };
}

// ---------- async gateway ----------

export async function evaluateAction(input: {
  actionType: string;
  candidateId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any>;
  reason: string;
  candidateScore?: number;
  targetStage?: string;
  totalDecisions?: number;
  replyContent?: string;
  overridingHumanDecision?: boolean;
}): Promise<EvaluateActionResult> {
  const trust = await prisma.monicaTrustLevel.findUnique({
    where: { actionType: input.actionType },
  });

  const mode = trust?.mode ?? "draft";

  const highStakes = isHighStakes({
    actionType: input.actionType,
    candidateScore: input.candidateScore,
    targetStage: input.targetStage,
    totalDecisions: input.totalDecisions ?? trust?.totalDecisions,
    replyContent: input.replyContent,
    overridingHumanDecision: input.overridingHumanDecision,
  });

  const sync = evaluateActionSync({ trustMode: mode, isHighStakes: highStakes });

  if (sync.allowed) {
    return { allowed: true, mode };
  }

  // Queue as pending action for human review
  const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const pending = await prisma.monicaPendingAction.create({
    data: {
      actionType: input.actionType,
      candidateId: input.candidateId,
      payload: input.payload,
      reason: input.reason,
      trustConfidence: trust?.confidence ?? 0,
      status: "pending",
      expiresAt,
    },
  });

  return {
    allowed: false,
    reason: sync.reason ?? "blocked",
    pendingActionId: pending.id,
  };
}

// ---------- pending action decisions ----------

export async function approvePendingAction(
  actionId: string,
  decidedBy: string,
): Promise<{ id: string; actionType: string; candidateId: string; payload: unknown }> {
  const action = await prisma.monicaPendingAction.update({
    where: { id: actionId },
    data: {
      status: "approved",
      decidedBy,
      decidedAt: new Date(),
    },
  });

  return {
    id: action.id,
    actionType: action.actionType,
    candidateId: action.candidateId,
    payload: action.payload,
  };
}

export async function rejectPendingAction(
  actionId: string,
  decidedBy: string,
  feedbackNote?: string,
): Promise<{ id: string }> {
  const action = await prisma.monicaPendingAction.update({
    where: { id: actionId },
    data: {
      status: "rejected",
      decidedBy,
      decidedAt: new Date(),
    },
  });

  if (feedbackNote) {
    // Link feedback to the most recent calibration for this candidate if one exists
    const calibration = await prisma.monicaCalibration.findFirst({
      where: {
        candidateId: action.candidateId,
        monicaAction: action.actionType,
        resolvedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (calibration) {
      await prisma.monicaCalibration.update({
        where: { id: calibration.id },
        data: {
          humanOverride: true,
          feedbackNote,
          resolvedAt: new Date(),
        },
      });
    }
  }

  return { id: action.id };
}

// ---------- trust management ----------

export async function revokeTrust(
  actionType: string,
): Promise<{ actionType: string; mode: string; minDecisions: number }> {
  const existing = await prisma.monicaTrustLevel.findUnique({ where: { actionType } });

  const updated = await prisma.monicaTrustLevel.upsert({
    where: { actionType },
    update: {
      revokedAt: new Date(),
      mode: "draft",
      minDecisions: (existing?.minDecisions ?? 30) * 2,
    },
    create: {
      actionType,
      revokedAt: new Date(),
      mode: "draft",
      minDecisions: 60,
    },
  });

  return { actionType: updated.actionType, mode: updated.mode, minDecisions: updated.minDecisions };
}

export async function restoreTrust(
  actionType: string,
): Promise<{ actionType: string; mode: string }> {
  const updated = await prisma.monicaTrustLevel.upsert({
    where: { actionType },
    update: {
      revokedAt: null,
    },
    create: {
      actionType,
      revokedAt: null,
    },
  });

  return { actionType: updated.actionType, mode: updated.mode };
}

// ---------- trust recomputation (used by cron) ----------

export async function recomputeTrustForActionType(
  actionType: string,
  windowDays = 90,
): Promise<{ actionType: string; oldMode: string; newMode: string; changed: boolean }> {
  const trust = await prisma.monicaTrustLevel.findUnique({ where: { actionType } });
  if (!trust) {
    return { actionType, oldMode: "draft", newMode: "draft", changed: false };
  }

  const stats = await getCalibrationStats(actionType, windowDays);

  let newMode = trust.mode;

  if (trust.mode === "auto") {
    if (shouldLoseAutoMode({ confidence: stats.confidence, threshold: trust.threshold })) {
      newMode = "draft";
    }
  } else if (trust.mode === "draft") {
    if (
      shouldEarnAutoMode({
        confidence: stats.confidence,
        threshold: trust.threshold,
        totalDecisions: stats.total,
        minDecisions: trust.minDecisions,
        revokedAt: trust.revokedAt,
      })
    ) {
      newMode = "auto";
    }
  }

  const changed = newMode !== trust.mode;

  if (changed) {
    await prisma.monicaTrustLevel.update({
      where: { actionType },
      data: {
        mode: newMode,
        confidence: stats.confidence,
        totalDecisions: stats.total,
        correctDecisions: stats.correct,
        lastComputedAt: new Date(),
      },
    });
  } else {
    await prisma.monicaTrustLevel.update({
      where: { actionType },
      data: {
        confidence: stats.confidence,
        totalDecisions: stats.total,
        correctDecisions: stats.correct,
        lastComputedAt: new Date(),
      },
    });
  }

  return { actionType, oldMode: trust.mode, newMode, changed };
}
