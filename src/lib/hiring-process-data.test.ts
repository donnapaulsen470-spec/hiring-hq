import assert from "node:assert/strict";
import test from "node:test";

import {
  DECISION_AUTHORITY_CALLOUT,
  HIRING_PROCESS_PRINCIPLES,
  SYSTEM_HANDLES,
  TEAM_HANDLES,
} from "@/lib/hiring-process-data";

test("hiring process copy reflects Monica's applied-stage decision authority", () => {
  assert.match(DECISION_AUTHORITY_CALLOUT, /Monica/i);
  assert.doesNotMatch(DECISION_AUTHORITY_CALLOUT, /never makes a hiring decision/i);

  const authorityPrinciple = HIRING_PROCESS_PRINCIPLES.find((item) => item.title === "Human judgement for hiring decisions");
  assert.ok(authorityPrinciple);
  assert.match(authorityPrinciple.body, /Monica/i);

  assert.ok(
    SYSTEM_HANDLES.some((item) => /Monica/i.test(item)),
    "system responsibilities should mention Monica's first-pass authority",
  );
  assert.ok(
    TEAM_HANDLES.some((item) => /later-stage|final/i.test(item)),
    "team responsibilities should keep later-stage and final decisions with people",
  );
});
