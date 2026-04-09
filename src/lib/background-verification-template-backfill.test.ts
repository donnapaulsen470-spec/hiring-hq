import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260407110000_backfill_background_verification_templates/migration.sql",
);

test("background verification template backfill migration seeds the missing production templates", () => {
  assert.equal(existsSync(migrationPath), true);

  const source = readFileSync(migrationPath, "utf8");

  assert.match(source, /background_verification_request/);
  assert.match(source, /background_reference_questionnaire/);
  assert.match(source, /background_verification_pending_candidate/);
  assert.match(source, /ON CONFLICT\s*\("templateKey"\)\s*DO NOTHING/);
});
