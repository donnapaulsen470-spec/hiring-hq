import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const assessmentPagePath = path.join(process.cwd(), "src/app/assessments/page.tsx");
const assessmentEditorPath = path.join(process.cwd(), "src/app/assessments/[id]/page.tsx");
const assessmentApiPath = path.join(process.cwd(), "src/app/api/assessments/route.ts");

test("assessment admin pages and APIs are removed", () => {
  assert.equal(existsSync(assessmentPagePath), false);
  assert.equal(existsSync(assessmentEditorPath), false);
  assert.equal(existsSync(assessmentApiPath), false);
});
