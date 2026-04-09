import assert from "node:assert/strict";
import test from "node:test";

import { determineOutcome, detectOverride } from "@/lib/monica-outcome-resolver";

test("determineOutcome returns 'hired' for 'hired' stage", () => {
  assert.equal(determineOutcome("hired"), "hired");
});

test("determineOutcome returns 'rejected_later' for 'rejected' stage", () => {
  assert.equal(determineOutcome("rejected"), "rejected_later");
});

test("determineOutcome returns 'still_active' for 'zia_call' stage", () => {
  assert.equal(determineOutcome("zia_call"), "still_active");
});

test("detectOverride returns promoted when Monica rejected but candidate is at zia_call", () => {
  const result = detectOverride({ monicaAction: "reject", currentStage: "zia_call" });
  assert.equal(result.hasOverride, true);
  assert.equal(result.direction, "promoted");
});

test("detectOverride returns demoted when Monica advanced but candidate is rejected", () => {
  const result = detectOverride({ monicaAction: "advance", currentStage: "rejected" });
  assert.equal(result.hasOverride, true);
  assert.equal(result.direction, "demoted");
});

test("detectOverride returns no override when Monica advanced and candidate is at zia_call", () => {
  const result = detectOverride({ monicaAction: "advance", currentStage: "zia_call" });
  assert.equal(result.hasOverride, false);
  assert.equal(result.direction, null);
});
