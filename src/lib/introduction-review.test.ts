import assert from "node:assert/strict";
import test from "node:test";

import { getIntroductionReviewApprovalError } from "@/lib/introduction-review";

function buildFormData(entries: Array<[string, string]>) {
  const formData = new FormData();

  for (const [key, value] of entries) {
    formData.set(key, value);
  }

  return formData;
}

test("getIntroductionReviewApprovalError ignores non-introduction review stages", () => {
  const error = getIntroductionReviewApprovalError("nda_audit", buildFormData([]));

  assert.equal(error, null);
});

test("getIntroductionReviewApprovalError requires all checklist confirmations for introduction review", () => {
  const error = getIntroductionReviewApprovalError(
    "zia_review",
    buildFormData([
      ["ziaReviewChecklistCommunication", "confirmed"],
      ["ziaReviewChecklistExperience", "confirmed"],
      ["ziaReviewChecklistDepth", "confirmed"],
      ["ziaReviewChecklistLogistics", "confirmed"],
      ["ziaReviewNote", "Strong introduction call and enough depth for the next stage."],
    ]),
  );

  assert.equal(error, "Complete the Introduction Call checklist before approving");
});

test("getIntroductionReviewApprovalError requires a short introduction review note", () => {
  const error = getIntroductionReviewApprovalError(
    "zia_review",
    buildFormData([
      ["ziaReviewChecklistCommunication", "confirmed"],
      ["ziaReviewChecklistExperience", "confirmed"],
      ["ziaReviewChecklistDepth", "confirmed"],
      ["ziaReviewChecklistLogistics", "confirmed"],
      ["ziaReviewChecklistRecommendation", "confirmed"],
      ["ziaReviewNote", "Looks good"],
    ]),
  );

  assert.equal(error, "Add a short introduction review note before approving");
});

test("getIntroductionReviewApprovalError accepts a complete introduction review payload", () => {
  const error = getIntroductionReviewApprovalError(
    "zia_review",
    buildFormData([
      ["ziaReviewChecklistCommunication", "confirmed"],
      ["ziaReviewChecklistExperience", "confirmed"],
      ["ziaReviewChecklistDepth", "confirmed"],
      ["ziaReviewChecklistLogistics", "confirmed"],
      ["ziaReviewChecklistRecommendation", "confirmed"],
      ["ziaReviewNote", "Clear communicator, strong examples, and workable expectations for the next round."],
    ]),
  );

  assert.equal(error, null);
});
