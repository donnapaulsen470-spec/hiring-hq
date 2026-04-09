import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const rolesRoutePath = path.join(process.cwd(), "src/app/api/roles/route.ts");

test("roles route persists auditAssignmentTemplateKey and stores blank selection as null", () => {
  const source = readFileSync(rolesRoutePath, "utf8");

  assert.match(source, /const auditAssignmentTemplateKey = asOptionalText\(formData\.get\("auditAssignmentTemplateKey"\)\);/);
  assert.match(source, /auditAssignmentTemplateKey,/);
});
