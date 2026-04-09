import { prisma } from "@/lib/db";
import { getUnresolvedCalibrations, resolveCalibrationOutcome } from "@/lib/monica-calibration";

// Stage → outcome mapping
const STAGE_TO_OUTCOME: Record<string, string> = {
  hired: "hired",
  offer_extended: "hired",
  rejected: "rejected_later",
  rejected_after_interview: "rejected_later",
  rejected_after_review: "rejected_later",
  zia_call: "still_active",
  founder_call: "still_active",
  founder_call_2: "still_active",
  ai_interview: "still_active",
  background_verification: "still_active",
  nda_review: "still_active",
  audit_assignment: "still_active",
};

export function determineOutcome(stage: string): string {
  return STAGE_TO_OUTCOME[stage] ?? "still_active";
}

export interface OverrideInput {
  monicaAction: string;
  currentStage: string;
}

export interface OverrideResult {
  hasOverride: boolean;
  direction: "promoted" | "demoted" | null;
}

const REJECT_ACTIONS = new Set(["reject", "rejected", "reject_candidate"]);
const ADVANCE_ACTIONS = new Set(["advance", "advance_candidate", "send_email"]);
const REJECT_STAGES = new Set(["rejected", "rejected_after_interview", "rejected_after_review"]);
const ACTIVE_STAGES = new Set([
  "zia_call",
  "founder_call",
  "founder_call_2",
  "hired",
  "offer_extended",
  "background_verification",
  "ai_interview",
]);

export function detectOverride(input: OverrideInput): OverrideResult {
  const { monicaAction, currentStage } = input;

  // Monica wanted to reject but human moved candidate forward
  if (REJECT_ACTIONS.has(monicaAction) && ACTIVE_STAGES.has(currentStage)) {
    return { hasOverride: true, direction: "promoted" };
  }

  // Monica wanted to advance but human rejected
  if (ADVANCE_ACTIONS.has(monicaAction) && REJECT_STAGES.has(currentStage)) {
    return { hasOverride: true, direction: "demoted" };
  }

  return { hasOverride: false, direction: null };
}

export async function updateCalibrationOutcomes(): Promise<void> {
  const unresolved = await getUnresolvedCalibrations(50);

  for (const calibration of unresolved) {
    const candidate = await prisma.candidate.findUnique({
      where: { id: calibration.candidateId },
      select: { stage: true },
    });

    if (!candidate) continue;

    const currentStage = candidate.stage;
    const actualOutcome = determineOutcome(currentStage);
    const override = detectOverride({
      monicaAction: calibration.monicaAction,
      currentStage,
    });

    await resolveCalibrationOutcome(calibration.id, {
      actualOutcome,
      outcomeStage: currentStage,
      humanOverride: override.hasOverride,
      overrideDirection: override.direction,
    });
  }
}
