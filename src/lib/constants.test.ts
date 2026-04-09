import assert from "node:assert/strict";
import test from "node:test";

import { STAGE_OPTIONS, canApproveFromPipelineBoard, canManuallyMoveStage, CONTACT_EMAIL, getManualStageOptions } from "@/lib/constants";

test("pipeline board approve is limited to deterministic stages", () => {
  assert.equal(canApproveFromPipelineBoard("applied"), true);
  assert.equal(canApproveFromPipelineBoard("ai_interview"), false);
  assert.equal(canApproveFromPipelineBoard("founder_review"), false);
  assert.equal(canApproveFromPipelineBoard("background_verification"), false);
});

test("manual stage rules block unsafe forward jumps", () => {
  assert.equal(
    canManuallyMoveStage({
      currentStage: "founder_review",
      targetStage: "offer",
    }),
    false,
  );

  assert.equal(
    canManuallyMoveStage({
      currentStage: "ai_interview",
      targetStage: "interview_review",
      hasInternalAiInterviewAttempt: true,
    }),
    false,
  );

  assert.equal(
    canManuallyMoveStage({
      currentStage: "ai_interview",
      targetStage: "interview_pending",
      hasInternalAiInterviewAttempt: true,
    }),
    true,
  );
});

test("manual stage options expose only the valid next founder-review branches", () => {
  const options = getManualStageOptions({
    currentStage: "founder_review",
  });

  assert.equal(options.includes("background_verification"), true);
  assert.equal(options.includes("technical_review"), true);
  assert.equal(options.includes("founder_call_2"), true);
  assert.equal(options.includes("offer"), false);
});

test("shared stage options exclude final outcomes and contact email stays centralised", () => {
  assert.equal(STAGE_OPTIONS.includes("hired"), false);
  assert.equal(STAGE_OPTIONS.includes("rejected"), false);
  assert.equal(CONTACT_EMAIL, "team@sampleco.local");
});
