import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const stagePath = path.join(process.cwd(), "src/lib/stage.ts");

test("stage approval stamps intro call completion and persists the intro review note", () => {
  const source = readFileSync(stagePath, "utf8");

  assert.match(source, /if \(toStage === "zia_review"\) \{[\s\S]*data\.ziaCallCompletedAt = current\.ziaCallCompletedAt \?\? new Date\(\);/);
  assert.match(source, /if \(toStage === "zia_call"\) \{[\s\S]*data\.ziaFeedback = null;/);
  assert.match(source, /const ziaReviewNote = \(extraVars\.ziaReviewNote \?\? ""\)\.trim\(\);/);
  assert.match(source, /if \(current\.stage === "zia_review" && ziaReviewNote\) \{[\s\S]*data\.ziaFeedback = ziaReviewNote;/);
});
