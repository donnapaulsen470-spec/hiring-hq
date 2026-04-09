import assert from "node:assert/strict";
import test from "node:test";

import {
  addWorkingDays,
  getBackgroundVerificationApprovalError,
  isBackgroundVerificationComplete,
  shouldFollowUpCandidateForPendingReferences,
} from "@/lib/background-verification";

test("addWorkingDays skips weekends for the three working day reference window", () => {
  const dueAt = addWorkingDays(new Date("2026-03-19T10:00:00.000Z"), 3);

  assert.equal(dueAt.toISOString(), "2026-03-24T10:00:00.000Z");
});

test("background verification stays incomplete until both references respond", () => {
  const complete = isBackgroundVerificationComplete({
    payslipsVerifiedAt: new Date("2026-03-24T06:00:00.000Z"),
    references: [
      { respondedAt: new Date("2026-03-21T06:00:00.000Z") },
      { respondedAt: null },
    ],
  });

  assert.equal(complete, false);
});

test("background verification completes only after payslips are verified and both references respond", () => {
  const complete = isBackgroundVerificationComplete({
    payslipsVerifiedAt: new Date("2026-03-24T06:00:00.000Z"),
    references: [
      { respondedAt: new Date("2026-03-21T06:00:00.000Z") },
      { respondedAt: new Date("2026-03-22T06:00:00.000Z") },
    ],
  });

  assert.equal(complete, true);
});

test("candidate follow-up triggers when a reference deadline passes and responses are still pending", () => {
  const shouldFollowUp = shouldFollowUpCandidateForPendingReferences(
    {
      stage: "background_verification",
      candidateFollowedUpAt: null,
      references: [
        {
          respondedAt: new Date("2026-03-21T06:00:00.000Z"),
          responseDueAt: new Date("2026-03-24T06:00:00.000Z"),
        },
        {
          respondedAt: null,
          responseDueAt: new Date("2026-03-24T06:00:00.000Z"),
        },
      ],
    },
    new Date("2026-03-25T06:00:00.000Z"),
  );

  assert.equal(shouldFollowUp, true);
});

test("background verification approval blocks LOI until verification is complete", () => {
  const error = getBackgroundVerificationApprovalError({
    stage: "background_verification",
    completedAt: null,
    designation: "Senior Media Buyer",
    initialCtcInr: "1800000",
    dateOfJoining: "2026-04-01",
    workLocationMode: "hybrid",
  });

  assert.equal(error, "Background verification must be complete before sending Letter of Intent");
});

test("background verification approval requires LOI fields after verification is complete", () => {
  const error = getBackgroundVerificationApprovalError({
    stage: "background_verification",
    completedAt: new Date("2026-03-25T06:00:00.000Z"),
    designation: "",
    initialCtcInr: "1800000",
    dateOfJoining: "2026-04-01",
    workLocationMode: "hybrid",
  });

  assert.equal(error, "Letter of Intent fields are required");
});
