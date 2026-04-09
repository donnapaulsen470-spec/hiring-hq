import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const reviewPagePath = path.join(process.cwd(), "src/app/assessments/attempts/[attemptId]/page.tsx");
const reviewDecisionRoutePath = path.join(process.cwd(), "src/app/api/interview-attempts/[id]/review-decision/route.ts");

test("assessment review packet surfaces are removed", () => {
  assert.equal(existsSync(reviewPagePath), false);
  assert.equal(existsSync(reviewDecisionRoutePath), false);
});
