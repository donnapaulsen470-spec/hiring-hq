import { prisma } from "@/lib/db";
import { writeMemory } from "@/lib/monica-memory";

export interface CalibrationRow {
  monicaScore: number | null;
  humanOverride: boolean;
}

export interface BandAccuracy {
  total: number;
  correct: number;
  accuracy: number;
}

export function computeBandAccuracy(
  rows: CalibrationRow[],
  min: number,
  max: number,
): BandAccuracy {
  const inBand = rows.filter(
    (r) => r.monicaScore !== null && r.monicaScore >= min && r.monicaScore <= max,
  );

  if (inBand.length === 0) {
    return { total: 0, correct: 0, accuracy: 0 };
  }

  const correct = inBand.filter((r) => !r.humanOverride).length;
  const accuracy = correct / inBand.length;

  return { total: inBand.length, correct, accuracy };
}

export interface BandResult {
  band: string;
  min: number;
  max: number;
  accuracy: BandAccuracy;
}

export function identifyBias(bands: BandResult[]): "too_strict" | "too_lenient" | "well_calibrated" {
  const ACCURACY_THRESHOLD = 0.7;

  const lowBand = bands.find((b) => b.min < 50);
  const highBand = bands.find((b) => b.max > 70);

  const lowInaccurate =
    lowBand !== undefined &&
    lowBand.accuracy.total > 0 &&
    lowBand.accuracy.accuracy < ACCURACY_THRESHOLD;

  const highInaccurate =
    highBand !== undefined &&
    highBand.accuracy.total > 0 &&
    highBand.accuracy.accuracy < ACCURACY_THRESHOLD;

  if (lowInaccurate && !highInaccurate) return "too_strict";
  if (highInaccurate && !lowInaccurate) return "too_lenient";
  if (lowInaccurate && highInaccurate) return "too_strict"; // dominant low-band failure

  return "well_calibrated";
}

export async function recalibrateScoring(): Promise<void> {
  const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

  const rows = await prisma.monicaCalibration.findMany({
    where: {
      resolvedAt: { not: null, gte: since },
      monicaScore: { not: null },
    },
    select: {
      monicaScore: true,
      humanOverride: true,
    },
  });

  const bands: BandResult[] = [
    { band: "low", min: 0, max: 40, accuracy: computeBandAccuracy(rows, 0, 40) },
    { band: "mid", min: 41, max: 70, accuracy: computeBandAccuracy(rows, 41, 70) },
    { band: "high", min: 71, max: 100, accuracy: computeBandAccuracy(rows, 71, 100) },
  ];

  const bias = identifyBias(bands);

  const bandSummary = bands
    .map((b) => `${b.band}(${b.accuracy.correct}/${b.accuracy.total})`)
    .join(", ");

  await writeMemory({
    candidateId: null,
    type: "rubric_adjustment",
    content: `Scoring recalibration: bias=${bias}; bands=${bandSummary}`,
    source: "recalibration_cron",
    confidence: 0.9,
  });
}
