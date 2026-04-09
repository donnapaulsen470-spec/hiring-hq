import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const rolesPagePath = path.join(process.cwd(), "src/app/roles/page.tsx");
const roleEditPagePath = path.join(process.cwd(), "src/app/roles/[id]/page.tsx");
const rolesRoutePath = path.join(process.cwd(), "src/app/api/roles/route.ts");

test("role management pages no longer expose assessment mapping controls", () => {
  const rolesPageSource = readFileSync(rolesPagePath, "utf8");
  const roleEditPageSource = readFileSync(roleEditPagePath, "utf8");

  assert.doesNotMatch(rolesPageSource, /Mapped AI Assessment/);
  assert.doesNotMatch(rolesPageSource, /aiAssessmentId/);
  assert.doesNotMatch(rolesPageSource, /invalid_ai_assessment/);
  assert.doesNotMatch(roleEditPageSource, /Mapped AI Assessment/);
  assert.doesNotMatch(roleEditPageSource, /aiAssessmentId/);
  assert.doesNotMatch(roleEditPageSource, /invalid_ai_assessment/);
  assert.match(rolesPageSource, /Role Interview Link/);
  assert.match(roleEditPageSource, /Role Interview Link/);
});

test("roles api saves interview links without assessment validation", () => {
  const source = readFileSync(rolesRoutePath, "utf8");

  assert.doesNotMatch(source, /AssessmentDomainError/);
  assert.doesNotMatch(source, /assertRoleAssessmentMapping/);
  assert.doesNotMatch(source, /aiAssessmentId/);
  assert.doesNotMatch(source, /invalid_ai_assessment/);
  assert.match(source, /interviewLink/);
});
