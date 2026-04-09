import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { normalizeScoringPayload, scoreCandidateWithDependencies } from "@/lib/ai-scoring";

const aiScoringPath = path.join(process.cwd(), "src/lib/ai-scoring.ts");

/** Stub settings so tests don't hit the real database. */
const mockSettingsDeps = {
  getScoringThresholds: async () => ({ advanceThreshold: 60, reviewThreshold: 40 }),
  getScoringWeights: async () => ({
    platformExperience: 30,
    spendScale: 25,
    agencyBrandQuality: 20,
    communication: 15,
    redFlags: 10,
  }),
  getSetting: async (_key: string, fallback = "") => fallback,
};

type ScoringResult = {
  score: number;
  recommendation: "advance" | "review" | "reject";
  summary: string;
  breakdown: {
    platformExperience: number;
    spendScale: number;
    agencyBrandQuality: number;
    communication: number;
    redFlags: number;
  };
  observations: string[];
};

function makeScoringResult(overrides: Partial<ScoringResult> = {}): ScoringResult {
  return {
    score: 72,
    recommendation: "advance",
    summary: "Strong platform ownership and clear outcomes.",
    breakdown: {
      platformExperience: 22,
      spendScale: 18,
      agencyBrandQuality: 14,
      communication: 12,
      redFlags: 6,
    },
    observations: ["Handled Meta and Google accounts at scale."],
    ...overrides,
  };
}

test("scoreCandidateWithDependencies reuses the stored score when fingerprints match", async () => {
  const existingResult = makeScoringResult({
    score: 85,
    summary: "Existing evaluation should be reused.",
  });
  const calls: string[] = [];

  const result = await scoreCandidateWithDependencies("candidate-1", {
    prisma: {
      candidate: {
        findUnique: async () => ({
          id: "candidate-1",
          deletedAt: null,
          stage: "applied",
          resumePath: "/resumes/arif.pdf",
          resumeFingerprint: "resume-v1",
          scoredResumeFingerprint: "resume-v1",
          monicaScore: 85,
          monicaEvaluation: existingResult,
          role: { title: "Sr Google" },
          platform: "google",
          level: "senior",
        }),
        update: async () => {
          calls.push("update");
          throw new Error("should not update when reusing a score");
        },
      },
    },
    extractResumeText: async () => {
      calls.push("extract");
      throw new Error("should not extract resume text when reusing a score");
    },
    scoreWithProvider: async () => {
      calls.push("score");
      throw new Error("should not rescore when fingerprints match");
    },
    approveCandidate: async () => {
      calls.push("approve");
      throw new Error("should not transition when reusing a score");
    },
    rejectCandidateAtCurrentStage: async () => {
      calls.push("reject");
      throw new Error("should not transition when reusing a score");
    },
    transitionCandidate: async () => {
      calls.push("transition");
      throw new Error("should not transition when reusing a score");
    },
  });

  assert.deepEqual(result, existingResult);
  assert.deepEqual(calls, []);
});

test("scoreCandidateWithDependencies rescored candidates update the stored fingerprint", async () => {
  const freshResult = makeScoringResult({ score: 79, recommendation: "review" });
  const updateCalls: Array<Record<string, unknown>> = [];
  const calls: string[] = [];
  const scoredAt = new Date("2026-03-19T10:00:00.000Z");

  const result = await scoreCandidateWithDependencies("candidate-2", {
    prisma: {
      candidate: {
        findUnique: async () => ({
          id: "candidate-2",
          deletedAt: null,
          stage: "applied",
          resumePath: "/resumes/arif-v2.pdf",
          resumeFingerprint: "resume-v2",
          scoredResumeFingerprint: "resume-v1",
          monicaScore: 85,
          monicaEvaluation: makeScoringResult({ score: 85 }),
          role: { title: "Sr Google" },
          platform: "google",
          level: "senior",
        }),
        update: async (args: { data?: Record<string, unknown> }) => {
          updateCalls.push((args.data ?? {}) as Record<string, unknown>);
          return {} as never;
        },
      },
    },
    extractResumeText: async () => {
      calls.push("extract");
      return "This is a sufficiently long resume text for the candidate to pass the minimum extraction length check during scoring.";
    },
    scoreWithProvider: async () => {
      calls.push("score");
      return freshResult;
    },
    approveCandidate: async () => {
      calls.push("approve");
      return {} as never;
    },
    rejectCandidateAtCurrentStage: async () => {
      calls.push("reject");
      return {} as never;
    },
    transitionCandidate: async () => {
      calls.push("transition");
      return {} as never;
    },
    now: () => scoredAt,
    ...mockSettingsDeps,
  });

  assert.deepEqual(result, freshResult);
  assert.deepEqual(calls, ["extract", "score", "approve"]);
  assert.equal(updateCalls.length, 1);
  assert.equal(updateCalls[0].monicaScore, 79);
  assert.equal(updateCalls[0].scoredResumeFingerprint, "resume-v2");
  assert.equal(updateCalls[0].scoredAt, scoredAt);
});

test("scoreCandidateWithDependencies rejects fresh low scores after rescoring", async () => {
  const freshResult = makeScoringResult({ score: 35, recommendation: "reject" });
  const calls: string[] = [];

  const result = await scoreCandidateWithDependencies("candidate-3", {
    prisma: {
      candidate: {
        findUnique: async () => ({
          id: "candidate-3",
          deletedAt: null,
          stage: "applied",
          resumePath: "/resumes/arif-v3.pdf",
          resumeFingerprint: "resume-v3",
          scoredResumeFingerprint: "resume-v1",
          monicaScore: 85,
          monicaEvaluation: makeScoringResult({ score: 85 }),
          role: { title: "Sr Google" },
          platform: "google",
          level: "senior",
        }),
        update: async () => ({} as never),
      },
    },
    extractResumeText: async () => {
      calls.push("extract");
      return "This is a sufficiently long resume text for the candidate to pass the minimum extraction length check during scoring.";
    },
    scoreWithProvider: async () => {
      calls.push("score");
      return freshResult;
    },
    approveCandidate: async () => {
      calls.push("approve");
      return {} as never;
    },
    rejectCandidateAtCurrentStage: async () => {
      calls.push("reject");
      return {} as never;
    },
    transitionCandidate: async () => {
      calls.push("transition");
      return {} as never;
    },
    now: () => new Date("2026-03-19T10:00:00.000Z"),
    ...mockSettingsDeps,
  });

  assert.deepEqual(result, freshResult);
  assert.deepEqual(calls, ["extract", "score", "reject"]);
});

test("normalizeScoringPayload trims observations to the supported limit", () => {
  const payload = normalizeScoringPayload({
    score: 72,
    recommendation: "advance",
    summary: "Clear strengths.",
    breakdown: {
      platformExperience: 22,
      spendScale: 18,
      agencyBrandQuality: 14,
      communication: 12,
      redFlags: 6,
    },
    observations: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
  }) as { observations: string[] };

  assert.equal(payload.observations.length, 8);
  assert.deepEqual(payload.observations, ["1", "2", "3", "4", "5", "6", "7", "8"]);
});

test("ai-scoring keeps the candidate repository contract free of explicit any", () => {
  const source = readFileSync(aiScoringPath, "utf8");

  assert.doesNotMatch(source, /findUnique:\s*\(\.\.\.args:\s*any\[\]\)/);
  assert.doesNotMatch(source, /update:\s*\(\.\.\.args:\s*any\[\]\)/);
  assert.doesNotMatch(source, /findMany\?:\s*\(\.\.\.args:\s*any\[\]\)/);
});
