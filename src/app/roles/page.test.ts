import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const rolesPagePath = path.join(process.cwd(), "src/app/roles/page.tsx");

test("role create page loads audit assignment templates and excludes the generic fallback from the selector", () => {
  const source = readFileSync(rolesPagePath, "utf8");

  assert.match(source, /prisma\.emailTemplate\.findMany/);
  assert.match(source, /startsWith:\s*"audit_assignment_"/);
  assert.match(source, /templateKey:\s*\{\s*startsWith:\s*"audit_assignment_"/);
  assert.match(source, /name="auditAssignmentTemplateKey"/);
  assert.match(source, /Use generic fallback/);
  assert.doesNotMatch(source, /value="audit_assignment_invite"/);
});
