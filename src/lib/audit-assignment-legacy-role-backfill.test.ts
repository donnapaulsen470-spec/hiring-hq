import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260407131500_backfill_legacy_role_audit_templates/migration.sql",
);

test("legacy audit role backfill migration covers pre-Ads role titles and only fills blank mappings", () => {
  assert.equal(existsSync(migrationPath), true);

  const source = readFileSync(migrationPath, "utf8");

  assert.match(source, /Senior Media Buyer - Meta'/);
  assert.match(source, /Junior Media Buyer - Meta'/);
  assert.match(source, /Senior Media Buyer - Google'/);
  assert.match(source, /Junior Media Buyer - Google'/);
  assert.match(source, /COALESCE\("auditAssignmentTemplateKey", ''\) = ''/);
});
