import assert from "node:assert/strict";
import test from "node:test";

import { getStageRouteErrorCode, getStageRouteErrorMessage } from "@/lib/stage-route-errors";

test("stage route error helper maps known messages to safe codes", () => {
  assert.equal(
    getStageRouteErrorCode(new Error("Only admins can queue emails")),
    "queue_email_admin_only",
  );
  assert.equal(
    getStageRouteErrorCode(new Error("Manual stage change is not allowed for this transition")),
    "manual_stage_change_not_allowed",
  );
});

test("stage route error helper falls back to a generic code for unexpected failures", () => {
  assert.equal(getStageRouteErrorCode(new Error("db timeout")), "stage_update_failed");
  assert.equal(getStageRouteErrorCode("db timeout"), "stage_update_failed");
});

test("stage route error helper resolves safe user-facing messages from codes", () => {
  assert.equal(
    getStageRouteErrorMessage("background_verification_incomplete"),
    "Background verification must be complete before sending Letter of Intent",
  );
  assert.equal(getStageRouteErrorMessage("missing_code"), null);
});
