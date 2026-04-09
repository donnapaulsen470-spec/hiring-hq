import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260326124500_backfill_audit_assignment_templates/migration.sql",
);

test("audit assignment backfill migration inserts missing templates and only fills empty role mappings", () => {
  assert.equal(existsSync(migrationPath), true);

  const source = readFileSync(migrationPath, "utf8");

  assert.match(source, /audit_assignment_meta/);
  assert.match(source, /audit_assignment_google/);
  assert.match(source, /ON CONFLICT\s*\("templateKey"\)\s*DO NOTHING/);
  assert.match(source, /Senior Media Buyer - Meta Ads/);
  assert.match(source, /Junior Media Buyer - Meta Ads/);
  assert.match(source, /Senior Media Buyer - Google Ads/);
  assert.match(source, /Junior Media Buyer - Google Ads/);
  assert.match(source, /COALESCE\("auditAssignmentTemplateKey", ''\) = ''/);
});
