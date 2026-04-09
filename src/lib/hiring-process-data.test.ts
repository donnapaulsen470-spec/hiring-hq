import assert from "node:assert/strict";
import test from "node:test";

import {
  DECISION_AUTHORITY_CALLOUT,
  HIRING_PROCESS_PRINCIPLES,
  SYSTEM_HANDLES,
  TEAM_HANDLES,
} from "@/lib/hiring-process-data";

test("hiring process copy keeps the assistant helpful and people in charge", () => {
  assert.match(DECISION_AUTHORITY_CALLOUT, /hiring assistant/i);
  assert.doesNotMatch(DECISION_AUTHORITY_CALLOUT, /Monica/i);
  assert.match(DECISION_AUTHORITY_CALLOUT, /reviewers, interviewers, and leadership/i);

  const authorityPrinciple = HIRING_PROCESS_PRINCIPLES.find((item) => item.title === "Human judgement for hiring decisions");
  assert.ok(authorityPrinciple);
  assert.match(authorityPrinciple.body, /hiring assistant/i);
  assert.doesNotMatch(authorityPrinciple.body, /Monica/i);

  assert.ok(
    SYSTEM_HANDLES.some((item) => /hiring assistant/i.test(item)),
    "system responsibilities should mention the hiring assistant",
  );
  assert.ok(
    TEAM_HANDLES.some((item) => /later-stage|final/i.test(item)),
    "team responsibilities should keep later-stage and final decisions with people",
  );
});
