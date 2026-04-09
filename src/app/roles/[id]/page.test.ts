import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const roleEditPagePath = path.join(process.cwd(), "src/app/roles/[id]/page.tsx");

test("role edit page preloads audit assignment templates and preserves the saved selection", () => {
  const source = readFileSync(roleEditPagePath, "utf8");

  assert.match(source, /prisma\.emailTemplate\.findMany/);
  assert.match(source, /startsWith:\s*"audit_assignment_"/);
  assert.match(source, /name="auditAssignmentTemplateKey"/);
  assert.match(source, /role\.auditAssignmentTemplateKey \?\? ""/);
  assert.match(source, /Use generic fallback/);
  assert.doesNotMatch(source, /value="audit_assignment_invite"/);
});
