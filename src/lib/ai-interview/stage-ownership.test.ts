import assert from "node:assert/strict";
import test from "node:test";

import { getCompletionStage, isInternalAiInterviewLink } from "@/lib/ai-interview/stage-ownership";

test("legacy interview links complete into interview_review while internal links stay on interview_pending", () => {
  assert.equal(getCompletionStage({ hasInternalAttempt: true, hasLegacyInterviewLink: false }), "interview_pending");
  assert.equal(getCompletionStage({ hasInternalAttempt: false, hasLegacyInterviewLink: true }), "interview_review");
  assert.equal(getCompletionStage({ hasInternalAttempt: false, hasLegacyInterviewLink: false }), "interview_pending");
});

test("internal AI interview ownership is derived from the current interview link, not just link presence", () => {
  assert.equal(isInternalAiInterviewLink("https://localhost:3001/interview/token-123"), true);
  assert.equal(isInternalAiInterviewLink("https://localhost:3001/ai-interview/token-legacy"), true);
  assert.equal(isInternalAiInterviewLink("https://veloxhire.ai/interview/abc"), false);
  assert.equal(isInternalAiInterviewLink(""), false);
});
