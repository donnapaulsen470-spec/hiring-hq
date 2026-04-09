import assert from "node:assert/strict";
import test from "node:test";

import {
  AI_INTERVIEW_EXPIRY_REJECTION_REASON,
  MAX_AI_INTERVIEW_RESTARTS,
  canRestartAiInterviewExpiryCandidate,
} from "@/lib/candidate-restart";

const validInput = {
  stage: "rejected" as const,
  rejectedStage: "ai_interview",
  rejectionReason: AI_INTERVIEW_EXPIRY_REJECTION_REASON,
};

test("allows restart for AI interview expiry rejection", () => {
  assert.equal(canRestartAiInterviewExpiryCandidate(validInput), true);
});

test("rejects restart when rejection reason does not match", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate({ ...validInput, rejectionReason: "Not a fit for current role requirements" }),
    false,
  );
});

test("rejects restart when rejected stage is not ai_interview", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate({ ...validInput, rejectedStage: "founder_call" }),
    false,
  );
});

test("rejects restart when candidate is not in rejected stage", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate({ ...validInput, stage: "hired" }),
    false,
  );
});

test("rejects restart when candidate has already been restarted the maximum number of times", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate({ ...validInput, previousRestartCount: MAX_AI_INTERVIEW_RESTARTS }),
    false,
  );
});

test("allows restart when previousRestartCount is below the limit", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate({ ...validInput, previousRestartCount: 0 }),
    true,
  );
});

test("allows restart when previousRestartCount is not provided (defaults to 0)", () => {
  assert.equal(
    canRestartAiInterviewExpiryCandidate(validInput),
    true,
  );
});

test("MAX_AI_INTERVIEW_RESTARTS is at least 1", () => {
  assert.ok(MAX_AI_INTERVIEW_RESTARTS >= 1);
});
