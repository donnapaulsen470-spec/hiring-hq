import { prisma } from "@/lib/db";

export const TRUST_HYSTERESIS = 0.05;

export function computeTrustConfidence(correctDecisions: number, totalDecisions: number): number {
  if (totalDecisions === 0) return 0;
  return correctDecisions / totalDecisions;
}

export function shouldEarnAutoMode(input: {
  confidence: number;
  threshold: number;
  totalDecisions: number;
  minDecisions: number;
  revokedAt: Date | null;
}): boolean {
  if (input.revokedAt !== null) return false;
  if (input.totalDecisions < input.minDecisions) return false;
  if (input.confidence < input.threshold) return false;
  return true;
}

export function shouldLoseAutoMode(input: { confidence: number; threshold: number }): boolean {
  return input.confidence < input.threshold - TRUST_HYSTERESIS;
}

export async function createCalibrationEntry(input: {
  candidateId: string;
  monicaReviewJobId?: string | null;
  monicaScore?: number | null;
  monicaAction: string;
}) {
  return prisma.monicaCalibration.create({
    data: {
      candidateId: input.candidateId,
      monicaReviewJobId: input.monicaReviewJobId ?? null,
      monicaScore: input.monicaScore ?? null,
      monicaAction: input.monicaAction,
    },
  });
}

export async function resolveCalibrationOutcome(
  id: string,
  input: {
    actualOutcome?: string | null;
    outcomeStage?: string | null;
    humanOverride?: boolean;
    overrideDirection?: string | null;
    feedbackType?: string | null;
    feedbackNote?: string | null;
  },
) {
  return prisma.monicaCalibration.update({
    where: { id },
    data: {
      ...input,
      resolvedAt: new Date(),
    },
  });
}

export async function getUnresolvedCalibrations(limit = 50) {
  return prisma.monicaCalibration.findMany({
    where: { resolvedAt: null },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
}

export async function getCalibrationStats(
  actionType: string,
  windowDays = 30,
): Promise<{ total: number; correct: number; confidence: number }> {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const rows = await prisma.monicaCalibration.findMany({
    where: {
      monicaAction: actionType,
      resolvedAt: { not: null, gte: since },
    },
    select: {
      humanOverride: true,
    },
  });

  const total = rows.length;
  const correct = rows.filter((r) => !r.humanOverride).length;
  const confidence = computeTrustConfidence(correct, total);

  return { total, correct, confidence };
}

export async function getTrustLevel(actionType: string) {
  return prisma.monicaTrustLevel.findUnique({
    where: { actionType },
  });
}

export async function getAllTrustLevels() {
  return prisma.monicaTrustLevel.findMany({
    orderBy: { actionType: "asc" },
  });
}
