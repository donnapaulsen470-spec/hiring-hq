import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  applyMonicaReviewStageDecisionWithDependencies,
  getMonicaReviewDisplayState,
  processPendingMonicaReviewJobsWithDependencies,
} from "@/lib/monica-review";

const applyRoutePath = path.join(process.cwd(), "src/app/api/apply/route.ts");
const scoreRoutePath = path.join(process.cwd(), "src/app/api/candidates/[id]/score/route.ts");
const cronPath = path.join(process.cwd(), "src/lib/cron.ts");
const claimRoutePath = path.join(process.cwd(), "src/app/api/assistant/reviews/claim/route.ts");
const completeRoutePath = path.join(process.cwd(), "src/app/api/assistant/reviews/[id]/complete/route.ts");
const failRoutePath = path.join(process.cwd(), "src/app/api/assistant/reviews/[id]/fail/route.ts");
const resumeRoutePath = path.join(process.cwd(), "src/app/api/assistant/reviews/[id]/resume/route.ts");
const monicaReviewPath = path.join(process.cwd(), "src/lib/monica-review.ts");

test("getMonicaReviewDisplayState returns pending when the first review job is still active", () => {
  const state = getMonicaReviewDisplayState({
    monicaScore: null,
    monicaEvaluation: null,
    jobs: [{ status: "pending", createdAt: new Date("2026-03-19T10:00:00.000Z") }],
  });

  assert.deepEqual(state, {
    status: "pending",
    rerunInProgress: false,
    score: null,
    summary: null,
    message: "Review pending",
  });
});

test("getMonicaReviewDisplayState preserves the current score while a rerun is in progress", () => {
  const state = getMonicaReviewDisplayState({
    monicaScore: 84,
    monicaEvaluation: {
      summary: "Strong profile with clear Meta execution depth.",
      jobId: "job-completed",
      completedAt: "2026-03-19T10:10:00.000Z",
    },
    jobs: [
      { status: "running", createdAt: new Date("2026-03-19T10:20:00.000Z") },
      { status: "completed", createdAt: new Date("2026-03-19T10:10:00.000Z") },
    ],
  });

  assert.deepEqual(state, {
    status: "completed",
    rerunInProgress: true,
    score: 84,
    summary: "Strong profile with clear Meta execution depth.",
    message: null,
  });
});

test("getMonicaReviewDisplayState returns failed when no completed review exists and the latest job failed", () => {
  const state = getMonicaReviewDisplayState({
    monicaScore: null,
    monicaEvaluation: null,
    jobs: [{ status: "failed", createdAt: new Date("2026-03-19T10:30:00.000Z") }],
  });

  assert.deepEqual(state, {
    status: "failed",
    rerunInProgress: false,
    score: null,
    summary: null,
    message: "Assistant review failed. Please re-run.",
  });
});

test("application submit route queues a Monica review job and wakes the internal worker", () => {
  const source = readFileSync(applyRoutePath, "utf8");

  assert.match(source, /createMonicaReviewJob/);
  assert.match(source, /trigger:\s*"application_received"/);
  assert.match(source, /kickOffMonicaReviewProcessing/);
  assert.doesNotMatch(source, /scoreCandidate\(/);
});

test("manual Monica rerun route enqueues a review job and wakes the internal worker", () => {
  const source = readFileSync(scoreRoutePath, "utf8");

  assert.match(source, /createMonicaReviewJob/);
  assert.match(source, /trigger:\s*"manual_rerun"/);
  assert.match(source, /kickOffMonicaReviewProcessing/);
  assert.doesNotMatch(source, /scoreCandidate\(/);
  assert.doesNotMatch(source, /scored=1/);
});

test("Monica review worker processes queued jobs through dependency hooks", async () => {
  const events: string[] = [];
  const completedAt = new Date("2026-03-20T09:00:00.000Z");

  const result = await processPendingMonicaReviewJobsWithDependencies(
    { limit: 2 },
    {
      claimNextJob: async () => {
        const next = events.includes("claimed:first")
          ? null
          : {
              id: "job-1",
              candidate: { id: "candidate-1" },
            };

        if (next) {
          events.push("claimed:first");
        }

        return next;
      },
      scoreCandidate: async (candidateId) => {
        events.push(`scored:${candidateId}`);
        return {
          score: 78,
          summary: "Strong execution across core hiring criteria.",
        };
      },
      completeJob: async (jobId, payload) => {
        events.push(`completed:${jobId}:${payload.score}`);
      },
      failJob: async (jobId) => {
        events.push(`failed:${jobId}`);
      },
      now: () => completedAt,
    },
  );

  assert.deepEqual(result, { claimed: 1, completed: 1, failed: 0 });
  assert.deepEqual(events, ["claimed:first", "scored:candidate-1", "completed:job-1:78"]);
});

test("Monica review auto-approves applied candidates at 60 or above", async () => {
  const events: string[] = [];

  await applyMonicaReviewStageDecisionWithDependencies("candidate-1", 68, {
    prisma: {
      candidate: {
        findUnique: async () => ({
          stage: "applied",
          deletedAt: null,
        }),
      },
    },
    approveCandidate: async () => {
      events.push("approve");
      return {} as never;
    },
    rejectCandidateAtCurrentStage: async () => {
      events.push("reject");
      return {} as never;
    },
    transitionCandidate: async () => {
      events.push("transition");
      return {} as never;
    },
  });

  assert.deepEqual(events, ["approve"]);
});

test("Monica review keeps mid-score candidates in applied for manual review", async () => {
  const events: string[] = [];

  await applyMonicaReviewStageDecisionWithDependencies("candidate-2", 55, {
    prisma: {
      candidate: {
        findUnique: async () => ({
          stage: "applied",
          deletedAt: null,
        }),
      },
    },
    approveCandidate: async () => {
      events.push("approve");
      return {} as never;
    },
    rejectCandidateAtCurrentStage: async () => {
      events.push("reject");
      return {} as never;
    },
    transitionCandidate: async () => {
      events.push("transition");
      return {} as never;
    },
  });

  assert.deepEqual(events, ["transition"]);
});

test("cron keeps Monica review processing in the dedicated worker schedule", () => {
  const source = readFileSync(cronPath, "utf8");
  const workerSource = readFileSync(path.join(process.cwd(), "scripts/cron-worker.ts"), "utf8");

  assert.match(source, /MONICA_REVIEW_CRON/);
  assert.match(source, /processPendingMonicaReviewJobs/);
  assert.match(workerSource, /startCronJobs/);
});

test("Monica review API routes exist for claim, complete, fail, and resume access", () => {
  assert.equal(existsSync(claimRoutePath), true);
  assert.equal(existsSync(completeRoutePath), true);
  assert.equal(existsSync(failRoutePath), true);
  assert.equal(existsSync(resumeRoutePath), true);
});

test("Monica review completion advances the candidate stage inside the same transaction", () => {
  const source = readFileSync(monicaReviewPath, "utf8");

  assert.match(source, /await tx\.candidate\.update\(/);
  assert.match(source, /await prisma\.\$transaction\(async \(tx\) => \{[\s\S]*await applyMonicaReviewStageDecision\(/);
  assert.doesNotMatch(source, /\n  await applyMonicaReviewStageDecision\(result\.candidateId, input\.score\);\n\n  return result;/);
});
