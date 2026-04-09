import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  buildAnalyticsReport,
  buildAiInterviewAttemptAnalyticsWhere,
  buildSourceEffectiveness,
  buildStatusStrip,
  resolveAnalyticsRange,
  type AnalyticsCandidateSnapshot,
  type AnalyticsInterviewAttemptSnapshot,
  type AnalyticsRangePreset,
} from "@/lib/analytics";

function makeCandidate(input: Partial<AnalyticsCandidateSnapshot> & Pick<AnalyticsCandidateSnapshot, "id" | "createdAt" | "stage">): AnalyticsCandidateSnapshot {
  return {
    id: input.id,
    createdAt: input.createdAt,
    stage: input.stage,
    platform: input.platform ?? "meta",
    monicaScore: input.monicaScore ?? null,
    rolePlatform: input.rolePlatform ?? null,
    stageUpdatedAt: input.stageUpdatedAt ?? null,
    source: input.source ?? "other",
    firstName: input.firstName ?? "Aman",
    lastName: input.lastName ?? "Reddy",
    stageHistory: input.stageHistory ?? [],
  };
}

function makeAttempt(
  input: Partial<AnalyticsInterviewAttemptSnapshot> &
    Pick<AnalyticsInterviewAttemptSnapshot, "id" | "createdAt" | "status" | "reviewStatus">,
): AnalyticsInterviewAttemptSnapshot {
  return {
    id: input.id,
    createdAt: input.createdAt,
    startedAt: input.startedAt ?? null,
    completedAt: input.completedAt ?? null,
    reviewPacketCompletedAt: input.reviewPacketCompletedAt ?? null,
    status: input.status,
    reviewStatus: input.reviewStatus,
  };
}

test("resolveAnalyticsRange defaults to 7d and falls back on invalid custom input", () => {
  const now = new Date("2026-03-19T12:00:00+05:30");

  const fallback = resolveAnalyticsRange(
    {
      range: "custom",
      from: "2026-03-01",
    },
    {
      now,
      earliestCreatedAt: new Date("2026-01-10T09:00:00.000Z"),
    },
  );

  assert.equal(fallback.preset, "7d");
  assert.equal(fallback.fromInput, "2026-03-13");
  assert.equal(fallback.toInput, "2026-03-19");
  assert.equal(fallback.previousFromInput, "2026-03-06");
  assert.equal(fallback.previousToInput, "2026-03-12");
});

test("resolveAnalyticsRange returns max with no previous comparison window", () => {
  const now = new Date("2026-03-19T12:00:00+05:30");

  const resolved = resolveAnalyticsRange(
    { range: "max" },
    {
      now,
      earliestCreatedAt: new Date("2026-01-10T09:00:00.000Z"),
    },
  );

  assert.equal(resolved.preset, "max");
  assert.equal(resolved.previousFromInput, null);
  assert.equal(resolved.previousToInput, null);
});

test("buildSourceEffectiveness groups candidates by source and progression", () => {
  const candidates: AnalyticsCandidateSnapshot[] = [
    makeCandidate({
      id: "linkedin-1",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
      stage: "offer",
      source: "linkedin",
      firstName: "Asha",
      lastName: "Rao",
      platform: "meta",
      rolePlatform: "meta",
      monicaScore: 88,
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T00:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_review", createdAt: new Date("2026-03-03T00:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-04T00:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-05T00:00:00.000Z") },
        { fromStage: "zia_review", toStage: "nda_audit", createdAt: new Date("2026-03-06T00:00:00.000Z") },
        { fromStage: "nda_audit", toStage: "audit_pending", createdAt: new Date("2026-03-07T00:00:00.000Z") },
        { fromStage: "audit_pending", toStage: "audit_review", createdAt: new Date("2026-03-08T00:00:00.000Z") },
        { fromStage: "audit_review", toStage: "founder_call", createdAt: new Date("2026-03-09T00:00:00.000Z") },
        { fromStage: "founder_call", toStage: "offer", createdAt: new Date("2026-03-10T00:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "linkedin-2",
      createdAt: new Date("2026-03-02T00:00:00.000Z"),
      stage: "interview_review",
      source: "linkedin",
      firstName: "Rohan",
      lastName: "Mishra",
      platform: "meta",
      rolePlatform: "meta",
      monicaScore: 42,
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-03T00:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_review", createdAt: new Date("2026-03-04T00:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "referral-1",
      createdAt: new Date("2026-03-03T00:00:00.000Z"),
      stage: "applied",
      source: "referral",
      firstName: "Nisha",
      lastName: "Verma",
      platform: "google",
      rolePlatform: "google",
      monicaScore: null,
      stageHistory: [],
    }),
  ];

  const rows = buildSourceEffectiveness(candidates);
  const linkedin = rows.find((row) => row.source === "linkedin");
  const referral = rows.find((row) => row.source === "referral");

  assert.equal(linkedin?.applied, 2);
  assert.equal(linkedin?.reachedIntro, 1);
  assert.equal(linkedin?.reachedAudit, 1);
  assert.equal(linkedin?.offerOrHired, 1);
  assert.equal(linkedin?.avgScore, 65);
  assert.equal(referral?.applied, 1);
  assert.equal(referral?.avgScore, null);
});

test("buildStatusStrip reports active pipeline, delta, hire speed, close rate, and needs action", () => {
  const currentCandidates: AnalyticsCandidateSnapshot[] = [
    makeCandidate({
      id: "hired",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
      stage: "hired",
      source: "referral",
      firstName: "Ananya",
      lastName: "Shah",
      platform: "meta",
      rolePlatform: "meta",
      stageUpdatedAt: new Date("2026-03-05T00:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T00:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_review", createdAt: new Date("2026-03-03T00:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-03T12:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-04T00:00:00.000Z") },
        { fromStage: "zia_review", toStage: "nda_audit", createdAt: new Date("2026-03-04T06:00:00.000Z") },
        { fromStage: "nda_audit", toStage: "audit_pending", createdAt: new Date("2026-03-04T12:00:00.000Z") },
        { fromStage: "audit_pending", toStage: "audit_review", createdAt: new Date("2026-03-04T18:00:00.000Z") },
        { fromStage: "audit_review", toStage: "founder_call", createdAt: new Date("2026-03-04T18:00:00.000Z") },
        { fromStage: "founder_call", toStage: "offer", createdAt: new Date("2026-03-04T18:00:00.000Z") },
        { fromStage: "offer", toStage: "hired", createdAt: new Date("2026-03-05T00:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "offer",
      createdAt: new Date("2026-03-02T00:00:00.000Z"),
      stage: "offer",
      source: "linkedin",
      firstName: "Kabir",
      lastName: "Mehta",
      platform: "google",
      rolePlatform: "google",
      stageUpdatedAt: new Date("2026-03-03T00:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T12:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_review", createdAt: new Date("2026-03-02T18:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-03T00:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-03T06:00:00.000Z") },
        { fromStage: "zia_review", toStage: "nda_audit", createdAt: new Date("2026-03-03T12:00:00.000Z") },
        { fromStage: "nda_audit", toStage: "audit_pending", createdAt: new Date("2026-03-03T18:00:00.000Z") },
        { fromStage: "audit_pending", toStage: "audit_review", createdAt: new Date("2026-03-04T00:00:00.000Z") },
        { fromStage: "audit_review", toStage: "founder_call", createdAt: new Date("2026-03-04T06:00:00.000Z") },
        { fromStage: "founder_call", toStage: "offer", createdAt: new Date("2026-03-04T12:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "applied",
      createdAt: new Date("2026-03-03T00:00:00.000Z"),
      stage: "applied",
      source: "job_board",
      firstName: "Ishaan",
      lastName: "Kohli",
      platform: "meta",
      rolePlatform: "meta",
      stageUpdatedAt: new Date("2026-03-05T12:00:00.000Z"),
      stageHistory: [],
    }),
  ];

  const strip = buildStatusStrip(
    currentCandidates,
    currentCandidates.filter((candidate) => candidate.stage !== "hired" && candidate.stage !== "rejected"),
    [
      makeCandidate({
        id: "previous",
        createdAt: new Date("2026-02-27T00:00:00.000Z"),
        stage: "applied",
        source: "other",
        firstName: "Old",
        lastName: "Count",
        platform: "meta",
        rolePlatform: "meta",
        stageHistory: [],
      }),
    ],
    { preset: "7d" satisfies AnalyticsRangePreset, to: new Date("2026-03-06T00:00:00.000Z") },
  );

  assert.equal(strip.activePipeline, 2);
  assert.equal(strip.applied, 3);
  assert.equal(strip.appliedDelta, "+200%");
  assert.equal(strip.avgDaysToHire, "4.0d");
  assert.equal(strip.offerCloseRate, "50%");
  assert.equal(strip.needsActionCount, 1);
});

test("buildAnalyticsReport computes status strip, funnel, source effectiveness, and audit quality insights", () => {
  const currentCandidates: AnalyticsCandidateSnapshot[] = [
    makeCandidate({
      id: "meta-strong",
      createdAt: new Date("2026-03-01T00:00:00.000Z"),
      stage: "zia_review",
      platform: "meta",
      rolePlatform: "meta",
      source: "linkedin",
      firstName: "Asha",
      lastName: "Rao",
      monicaScore: 85,
      stageUpdatedAt: new Date("2026-03-11T03:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T00:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-03-02T06:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-03-03T00:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-04T00:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-05T00:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "meta-mid",
      createdAt: new Date("2026-03-01T12:00:00.000Z"),
      stage: "interview_review",
      platform: "meta",
      rolePlatform: "meta",
      source: "referral",
      firstName: "Rohan",
      lastName: "Mishra",
      monicaScore: 65,
      stageUpdatedAt: new Date("2026-03-10T03:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T12:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-03-02T18:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-03-03T12:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "google-fit",
      createdAt: new Date("2026-03-01T06:00:00.000Z"),
      stage: "nda_audit",
      platform: "google",
      rolePlatform: "google",
      source: "linkedin",
      firstName: "Nisha",
      lastName: "Verma",
      monicaScore: 45,
      stageUpdatedAt: new Date("2026-03-09T03:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T06:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-03-02T12:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-03-03T06:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-04T06:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-05T06:00:00.000Z") },
        { fromStage: "zia_review", toStage: "nda_audit", createdAt: new Date("2026-03-06T06:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "google-unscored",
      createdAt: new Date("2026-03-01T09:00:00.000Z"),
      stage: "rejected",
      platform: "google",
      rolePlatform: "google",
      source: "job_board",
      firstName: "Kabir",
      lastName: "Mehta",
      monicaScore: null,
      stageUpdatedAt: new Date("2026-03-08T03:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T09:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-03-02T15:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "rejected", createdAt: new Date("2026-03-03T15:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "shared-both",
      createdAt: new Date("2026-03-01T03:00:00.000Z"),
      stage: "hired",
      platform: "both",
      rolePlatform: "both",
      source: "manual_link",
      firstName: "Meera",
      lastName: "Nair",
      monicaScore: 90,
      stageUpdatedAt: new Date("2026-03-11T03:00:00.000Z"),
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-03-02T03:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-03-02T09:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-03-03T03:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-03-04T03:00:00.000Z") },
        { fromStage: "zia_call", toStage: "zia_review", createdAt: new Date("2026-03-05T03:00:00.000Z") },
        { fromStage: "zia_review", toStage: "nda_audit", createdAt: new Date("2026-03-06T03:00:00.000Z") },
        { fromStage: "nda_audit", toStage: "audit_pending", createdAt: new Date("2026-03-07T03:00:00.000Z") },
        { fromStage: "audit_pending", toStage: "audit_review", createdAt: new Date("2026-03-08T03:00:00.000Z") },
        { fromStage: "audit_review", toStage: "founder_call", createdAt: new Date("2026-03-09T03:00:00.000Z") },
        { fromStage: "founder_call", toStage: "founder_review", createdAt: new Date("2026-03-10T03:00:00.000Z") },
        { fromStage: "founder_review", toStage: "offer", createdAt: new Date("2026-03-11T03:00:00.000Z") },
        { fromStage: "offer", toStage: "hired", createdAt: new Date("2026-03-11T03:00:00.000Z") },
      ],
    }),
  ];

  const comparisonCandidates: AnalyticsCandidateSnapshot[] = [
    makeCandidate({
      id: "prev-meta",
      createdAt: new Date("2026-02-22T00:00:00.000Z"),
      stage: "interview_review",
      platform: "meta",
      rolePlatform: "meta",
      source: "linkedin",
      firstName: "Priya",
      lastName: "Sharma",
      monicaScore: 72,
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-02-23T00:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-02-23T06:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-02-24T00:00:00.000Z") },
      ],
    }),
    makeCandidate({
      id: "prev-google",
      createdAt: new Date("2026-02-22T03:00:00.000Z"),
      stage: "zia_call",
      platform: "google",
      rolePlatform: "google",
      source: "referral",
      firstName: "Arjun",
      lastName: "Sen",
      monicaScore: 81,
      stageHistory: [
        { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-02-23T03:00:00.000Z") },
        { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-02-23T09:00:00.000Z") },
        { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-02-24T03:00:00.000Z") },
        { fromStage: "interview_review", toStage: "zia_call", createdAt: new Date("2026-02-25T03:00:00.000Z") },
      ],
    }),
  ];

  const activeCandidates: AnalyticsCandidateSnapshot[] = [
    ...currentCandidates.filter((candidate) => candidate.stage !== "hired" && candidate.stage !== "rejected"),
    makeCandidate({
      id: "old-audit-review",
      createdAt: new Date("2026-02-10T00:00:00.000Z"),
      stage: "audit_review",
      platform: "meta",
      rolePlatform: "meta",
      source: "cold_outreach",
      firstName: "Vikram",
      lastName: "Das",
      stageUpdatedAt: new Date("2026-02-20T03:00:00.000Z"),
    }),
  ];

  const report = buildAnalyticsReport({
    preset: "7d" satisfies AnalyticsRangePreset,
    cohortCandidates: currentCandidates,
    comparisonCandidates,
    durationCandidates: currentCandidates,
    activeCandidates,
    aiInterviewAttempts: [
      makeAttempt({
        id: "invite-only",
        createdAt: new Date("2026-03-02T00:00:00.000Z"),
        status: "not_started",
        reviewStatus: "pending_packet",
      }),
      makeAttempt({
        id: "started",
        createdAt: new Date("2026-03-02T03:00:00.000Z"),
        startedAt: new Date("2026-03-02T03:05:00.000Z"),
        status: "in_progress",
        reviewStatus: "pending_packet",
      }),
      makeAttempt({
        id: "completed-processing",
        createdAt: new Date("2026-03-02T06:00:00.000Z"),
        startedAt: new Date("2026-03-02T06:05:00.000Z"),
        completedAt: new Date("2026-03-02T06:25:00.000Z"),
        status: "processing",
        reviewStatus: "pending_packet",
      }),
      makeAttempt({
        id: "review-ready",
        createdAt: new Date("2026-03-02T09:00:00.000Z"),
        startedAt: new Date("2026-03-02T09:05:00.000Z"),
        completedAt: new Date("2026-03-02T09:30:00.000Z"),
        reviewPacketCompletedAt: new Date("2026-03-02T09:40:00.000Z"),
        status: "completed",
        reviewStatus: "ready_for_review",
      }),
    ],
    range: {
      from: new Date("2026-03-01T00:00:00.000Z"),
      to: new Date("2026-03-12T03:00:00.000Z"),
    },
  });

  assert.equal(report.statusStrip.applied, 5);
  assert.equal(report.statusStrip.appliedDelta, "+150%");
  assert.equal(report.statusStrip.avgDaysToHire, "10.0d");
  assert.equal(report.statusStrip.offerCloseRate, "100%");
  assert.equal(report.statusStrip.needsActionCount, 2);
  assert.equal(report.sourceEffectiveness.find((row) => row.source === "linkedin")?.applied, 2);
  assert.equal(report.sourceEffectiveness.find((row) => row.source === "manual_link")?.offerOrHired, 1);
  assert.equal(report.aiInterview.invited, 4);
  assert.equal(report.aiInterview.started, 3);
  assert.equal(report.aiInterview.completed, 2);
  assert.equal(report.aiInterview.reviewReady, 1);

  assert.equal(report.funnel.meta.rows[0]?.count, 2);
  assert.equal(report.funnel.meta.rows.length, 5);
  assert.equal(report.funnel.meta.rows[2]?.count, 1);
  assert.equal(report.funnel.google.rows[1]?.count, 1);
  assert.equal(report.funnel.google.rows[3]?.count, 0);

  const appliedStage = report.stageDurations.find((row) => row.stage === "applied");
  const ndaStage = report.stageDurations.find((row) => row.stage === "nda_audit");
  const auditReviewStage = report.stageDurations.find((row) => row.stage === "audit_review");

  assert.equal(appliedStage?.averageHours, 24);
  assert.equal(ndaStage?.currentlyWaitingCount, 1);
  assert.equal(auditReviewStage?.currentlyWaitingCount, 1);

  const metaStrongBand = report.quality.meta.bands.find((band) => band.key === "80+");
  const googleUnscoredBand = report.quality.google.bands.find((band) => band.key === "Unscored");

  assert.equal(metaStrongBand?.count, 1);
  assert.equal(metaStrongBand?.shareOfChannel, "50%");
  assert.equal(metaStrongBand?.auditProgressionRate, "0%");
  assert.equal(googleUnscoredBand?.count, 1);
  assert.equal(googleUnscoredBand?.auditProgressionRate, "0%");

  const offerAcceptance = report.operatingSignals.offerAcceptance;
  assert.equal(offerAcceptance.offerCount, 1);
  assert.equal(offerAcceptance.hiredCount, 1);
  assert.equal(offerAcceptance.acceptanceRate, "100%");

  const ageingAuditReview = report.operatingSignals.stageAgeing.rows.find((row) => row.stage === "audit_review");
  const ageingInterviewReview = report.operatingSignals.stageAgeing.rows.find((row) => row.stage === "interview_review");
  assert.equal(ageingAuditReview?.averageLabel, "480.0h");
  assert.equal(ageingInterviewReview?.averageLabel, "48.0h");
  assert.equal(report.operatingSignals.stageAgeing.slowestStage?.stage, "audit_review");
  assert.equal(report.operatingSignals.stageAgeing.rows.find((row) => row.stage === "audit_review")?.candidateNames[0]?.label, "Vikram Das");

  const biggestLeak = report.operatingSignals.dropOff.biggestLeak;
  assert.equal(biggestLeak?.fromLabel, "Introduction Reached");
  assert.equal(biggestLeak?.toLabel, "Founder Reached");
  assert.equal(biggestLeak?.dropOffPercent, 67);
  assert.equal(report.aiInterview.summary, "4 invited, 3 started, 2 completed, 1 review ready.");
});

test("buildAnalyticsReport omits previous-period language for max view", () => {
  const report = buildAnalyticsReport({
    preset: "max" satisfies AnalyticsRangePreset,
    cohortCandidates: [
      makeCandidate({
        id: "meta-max",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        stage: "interview_review",
        platform: "meta",
        rolePlatform: "meta",
        source: "linkedin",
        firstName: "Aman",
        lastName: "Rao",
        monicaScore: 88,
        stageHistory: [
          { fromStage: "applied", toStage: "ai_interview", createdAt: new Date("2026-01-02T00:00:00.000Z") },
          { fromStage: "ai_interview", toStage: "interview_pending", createdAt: new Date("2026-01-02T06:00:00.000Z") },
          { fromStage: "interview_pending", toStage: "interview_review", createdAt: new Date("2026-01-03T00:00:00.000Z") },
        ],
      }),
    ],
    comparisonCandidates: [],
    durationCandidates: [],
    activeCandidates: [],
    aiInterviewAttempts: [],
  });

  assert.equal(report.statusStrip.appliedDelta, "—");
  assert.equal(report.aiInterview.summary, "No AI interview activity in this range.");
});

test("buildAnalyticsReport counts AI interview throughput by milestone timestamp, not invite creation time", () => {
  const range = {
    from: new Date("2026-03-10T00:00:00.000Z"),
    to: new Date("2026-03-16T23:59:59.999Z"),
  };

  const report = buildAnalyticsReport({
    preset: "7d" satisfies AnalyticsRangePreset,
    cohortCandidates: [],
    comparisonCandidates: [],
    durationCandidates: [],
    activeCandidates: [],
    aiInterviewAttempts: [
      makeAttempt({
        id: "backlog-cleared",
        createdAt: new Date("2026-03-01T00:00:00.000Z"),
        startedAt: new Date("2026-03-12T09:00:00.000Z"),
        completedAt: new Date("2026-03-14T09:00:00.000Z"),
        reviewPacketCompletedAt: new Date("2026-03-15T09:00:00.000Z"),
        status: "completed",
        reviewStatus: "ready_for_review",
      }),
      makeAttempt({
        id: "fresh-invite",
        createdAt: new Date("2026-03-13T09:00:00.000Z"),
        status: "not_started",
        reviewStatus: "pending_packet",
      }),
    ],
    range,
  });

  assert.equal(report.aiInterview.invited, 1);
  assert.equal(report.aiInterview.started, 1);
  assert.equal(report.aiInterview.completed, 1);
  assert.equal(report.aiInterview.reviewReady, 1);
  assert.equal(report.aiInterview.summary, "1 invited, 1 started, 1 completed, 1 review ready.");
});

test("buildAiInterviewAttemptAnalyticsWhere keeps deleted candidates out and matches runtime milestones", () => {
  const range = {
    from: new Date("2026-03-10T00:00:00.000Z"),
    to: new Date("2026-03-16T23:59:59.999Z"),
  };

  const where = buildAiInterviewAttemptAnalyticsWhere(range);

  assert.deepEqual(where.candidate, {
    is: {
      deletedAt: null,
    },
  });
  assert.deepEqual(where.OR, [
    {
      createdAt: {
        gte: range.from,
        lte: range.to,
      },
    },
    {
      startedAt: {
        gte: range.from,
        lte: range.to,
      },
    },
    {
      completedAt: {
        gte: range.from,
        lte: range.to,
      },
    },
    {
      jobs: {
        some: {
          jobType: "generate_review_packet",
          status: "completed",
          completedAt: {
            gte: range.from,
            lte: range.to,
          },
        },
      },
    },
  ]);
});

test("analytics page copy stays focused on the minimal dashboard", () => {
  const pageSource = readFileSync(path.join(process.cwd(), "src/app/analytics/page.tsx"), "utf8");

  assert.match(pageSource, /Hiring pipeline overview/);
  assert.match(pageSource, /Status strip/);
  assert.match(pageSource, /Source effectiveness/);
  assert.match(pageSource, /Candidate quality/);
  assert.match(pageSource, /AI interview runtime/);
  assert.doesNotMatch(pageSource, /What needs attention first/);
  assert.doesNotMatch(pageSource, /Hiring analytics in one simple view/);
  assert.doesNotMatch(pageSource, /Attempts created in this range/);
});
