import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260331103000_backfill_founder_call_2_and_technical_review_templates/migration.sql",
);

test("email template backfill migration seeds founder call 2 and technical review templates", () => {
  const source = readFileSync(migrationPath, "utf8");

  assert.match(source, /founder_call_2_invite/);
  assert.match(source, /technical_review_update/);
  assert.match(source, /ON CONFLICT \("templateKey"\) DO NOTHING/);
});
