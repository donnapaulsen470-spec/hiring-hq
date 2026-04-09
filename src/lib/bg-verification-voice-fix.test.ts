import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260407140000_normalize_bg_verification_template_voice/migration.sql",
);

const source = readFileSync(migrationPath, "utf8");

test("migration updates all 3 background verification templates", () => {
  for (const key of [
    "background_verification_request",
    "background_reference_questionnaire",
    "background_verification_pending_candidate",
  ]) {
    assert.match(source, new RegExp(`"templateKey" = '${key}'`), `should update ${key}`);
  }
});

test("migration uses Hiring HQ sign-off", () => {
  const signOffCount = (source.match(/Hiring HQ/g) ?? []).length;
  assert.equal(signOffCount, 3, "all 3 templates should sign off as Hiring HQ");
});

test("migration removes 'final' from background_verification_request", () => {
  const bgRequestBlock = source.split(/WHERE/)[0] ?? "";
  assert.doesNotMatch(bgRequestBlock, /final background verification/, "should not say 'final'");
});
