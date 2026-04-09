import assert from "node:assert/strict";
import test from "node:test";

import {
  buildCandidatePublicStatus,
  buildPublicStatusToken,
  getPublicNextStep,
  getPublicStageLabel,
  getPublicStatusTokenHash,
  resolvePublicStatusTokenState,
} from "@/lib/public-status";

test("buildPublicStatusToken is deterministic for a candidate id and version", () => {
  const tokenA = buildPublicStatusToken("2f6a0c9c-5a42-46e9-8db7-f2a8e1d9b9b1", 1, "status-secret");
  const tokenB = buildPublicStatusToken("2f6a0c9c-5a42-46e9-8db7-f2a8e1d9b9b1", 1, "status-secret");

  assert.equal(tokenA, tokenB);
});

test("buildPublicStatusToken changes when the version changes", () => {
  const tokenV1 = buildPublicStatusToken("2f6a0c9c-5a42-46e9-8db7-f2a8e1d9b9b1", 1, "status-secret");
  const tokenV2 = buildPublicStatusToken("2f6a0c9c-5a42-46e9-8db7-f2a8e1d9b9b1", 2, "status-secret");

  assert.notEqual(tokenV1, tokenV2);
});

test("resolvePublicStatusTokenState rejects a tampered token signature", () => {
  const token = buildPublicStatusToken("candidate-1", 1, "status-secret");
  const tamperedToken = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;

  const state = resolvePublicStatusTokenState(
    {
      id: "candidate-1",
      publicStatusTokenVersion: 1,
      publicStatusTokenHash: getPublicStatusTokenHash(token, "status-secret"),
      publicStatusTokenRevokedAt: null,
    },
    tamperedToken,
    "status-secret",
  );

  assert.equal(state.state, "invalid");
});

test("resolvePublicStatusTokenState reports a revoked token as revoked", () => {
  const token = buildPublicStatusToken("candidate-1", 1, "status-secret");

  const state = resolvePublicStatusTokenState(
    {
      id: "candidate-1",
      publicStatusTokenVersion: 1,
      publicStatusTokenHash: getPublicStatusTokenHash(token, "status-secret"),
      publicStatusTokenRevokedAt: new Date("2026-03-29T00:00:00.000Z"),
    },
    token,
    "status-secret",
  );

  assert.equal(state.state, "revoked");
});

test("getPublicStageLabel collapses internal stages into candidate-safe milestones", () => {
  assert.equal(getPublicStageLabel("applied"), "Application received");
  assert.equal(getPublicStageLabel("interview_pending"), "Interview");
  assert.equal(getPublicStageLabel("interview_review"), "Interview");
  assert.equal(getPublicStageLabel("founder_review"), "Final interview");
  assert.equal(getPublicStageLabel("technical_review"), "Technical review call");
  assert.equal(getPublicStageLabel("founder_call_2"), "Final interview");
  assert.equal(getPublicStageLabel("background_verification"), "Background verification");
  assert.equal(getPublicStageLabel("offer"), "Letter of Intent");
});

test("getPublicNextStep returns the expected CTA labels for pending actions", () => {
  assert.equal(
    getPublicNextStep({
      stage: "ai_interview",
      interviewLink: "https://example.com/interview",
    })?.label,
    "Complete interview",
  );

  assert.equal(
    getPublicNextStep({
      stage: "zia_call",
      callLink: "https://example.com/call",
    })?.label,
    "Book call",
  );

  assert.equal(
    getPublicNextStep({
      stage: "nda_audit",
      ndaLink: "https://example.com/nda",
    })?.label,
    "Sign NDA",
  );

  assert.equal(
    getPublicNextStep({
      stage: "background_verification",
      backgroundVerificationLink: "https://example.com/background-verification",
    })?.label,
    "Submit background verification",
  );

  assert.equal(
    getPublicNextStep({
      stage: "offer",
    })?.label,
    "Review LOI",
  );
});

test("getPublicNextStep returns waiting-state messaging for internal review stages", () => {
  assert.deepEqual(
    getPublicNextStep({
      stage: "interview_review",
      interviewLink: "https://example.com/interview",
    }),
    {
      kind: "waiting",
      label: "No action needed right now",
      href: null,
      note: "Your interview is complete. Our team is reviewing it now.",
    },
  );

  assert.deepEqual(
    getPublicNextStep({
      stage: "zia_review",
      callLink: "https://example.com/call",
    }),
    {
      kind: "waiting",
      label: "No action needed right now",
      href: null,
      note: "Your introduction call is complete. We are reviewing the feedback now.",
    },
  );

  assert.deepEqual(
    getPublicNextStep({
      stage: "audit_review",
      auditLink: "https://example.com/audit",
    }),
    {
      kind: "waiting",
      label: "No action needed right now",
      href: null,
      note: "Your audit has been submitted. Our team is reviewing it now.",
    },
  );

  assert.deepEqual(
    getPublicNextStep({
      stage: "founder_review",
      callLink: "https://example.com/founder-call",
    }),
    {
      kind: "waiting",
      label: "No action needed right now",
      href: null,
      note: "Your final interview is complete. We are reviewing the next step now.",
    },
  );
});

test("getPublicNextStep supports second founder call scheduling", () => {
  assert.deepEqual(
    getPublicNextStep({
      stage: "founder_call_2",
      founderCall2Link: "https://example.com/founder-call-2",
    }),
    {
      kind: "call",
      label: "Book call",
      href: "https://example.com/founder-call-2",
      note: "Book your final interview slot.",
    },
  );
});

test("buildCandidatePublicStatus distinguishes background verification blockers by state", () => {
  const baseCandidate = {
    id: "candidate-1",
    firstName: "Aman",
    lastName: "Kumar",
    stage: "background_verification",
    stageUpdatedAt: new Date("2026-03-29T10:00:00.000Z"),
    currentLocation: "Hyderabad",
    currentCompany: null,
    role: {
      title: "Senior Media Buyer - Meta Ads",
    },
  };

  const pendingStatus = buildCandidatePublicStatus({
    candidate: {
      ...baseCandidate,
      backgroundVerificationRequestedAt: new Date("2026-03-29T10:00:00.000Z"),
    },
  });

  const submittedStatus = buildCandidatePublicStatus({
    candidate: {
      ...baseCandidate,
      backgroundVerificationRequestedAt: new Date("2026-03-29T10:00:00.000Z"),
      backgroundVerificationSubmittedAt: new Date("2026-03-30T10:00:00.000Z"),
    },
  });

  const completedStatus = buildCandidatePublicStatus({
    candidate: {
      ...baseCandidate,
      backgroundVerificationRequestedAt: new Date("2026-03-29T10:00:00.000Z"),
      backgroundVerificationSubmittedAt: new Date("2026-03-30T10:00:00.000Z"),
      backgroundVerificationCompletedAt: new Date("2026-03-31T10:00:00.000Z"),
    },
  });

  assert.deepEqual(pendingStatus.blockers, ["Background verification not submitted yet"]);
  assert.deepEqual(submittedStatus.blockers, ["Background verification submitted. We are reviewing your documents and references."]);
  assert.deepEqual(completedStatus.blockers, ["Background verification already completed"]);
});

test("buildCandidatePublicStatus omits internal-only candidate fields", () => {
  const snapshot = buildCandidatePublicStatus({
    candidate: {
      id: "candidate-1",
      firstName: "Aman",
      lastName: "Kumar",
      email: "aman@example.com",
      phone: "+91 90000 00000",
      stage: "founder_review",
      stageUpdatedAt: new Date("2026-03-29T10:00:00.000Z"),
      currentLocation: "Hyderabad",
      currentCompany: "Secret Agency",
      role: {
        title: "Senior Media Buyer - Meta Ads",
      },
      monicaScore: 92,
      monicaEvaluation: {
        summary: "Strong candidate",
      },
      monicaReviewJobs: [
        {
          status: "completed",
          createdAt: new Date("2026-03-29T09:00:00.000Z"),
        },
      ],
      interviewNotes: "Private notes",
      ziaFeedback: "Internal feedback",
      humanNotes: "Hidden note",
      offerDetails: {
        designation: "Senior Media Buyer",
      },
      stageHistory: [
        {
          fromStage: "applied",
          toStage: "founder_review",
          changedBy: "monica",
          reason: "Advanced after review",
          createdAt: new Date("2026-03-29T10:00:00.000Z"),
        },
      ],
      emailLogs: [
        {
          templateKey: "application_received",
          subject: "We received your application at Hiring HQ",
          sentAt: new Date("2026-03-29T08:00:00.000Z"),
        },
      ],
      ndaRecord: {
        acceptedAt: null,
        token: "secret",
      },
      backgroundVerification: null,
      assessmentAttempts: [
        {
          id: "attempt-1",
          reviewStatus: "pending_packet",
        },
      ],
    },
    latestEmail: {
      subject: "We received your application at Hiring HQ",
      sentAt: new Date("2026-03-29T08:00:00.000Z"),
    },
  });

  assert.equal(snapshot.candidate.firstName, "Aman");
  assert.equal(snapshot.candidate.stageLabel, "Final interview");
  assert.equal(snapshot.latestEmail?.subject, "We received your application at Hiring HQ");
  assert.equal("monicaScore" in snapshot.candidate, false);
  assert.equal("monicaEvaluation" in snapshot.candidate, false);
  assert.equal("humanNotes" in snapshot.candidate, false);
  assert.equal("interviewNotes" in snapshot.candidate, false);
  assert.equal("ziaFeedback" in snapshot.candidate, false);
  assert.equal("assessmentAttempts" in snapshot.candidate, false);
  assert.equal("emailLogs" in snapshot.candidate, false);
});
