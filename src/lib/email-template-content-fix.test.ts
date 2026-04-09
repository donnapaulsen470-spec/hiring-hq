import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const migrationPath = path.join(
  process.cwd(),
  "prisma/migrations/20260403120000_improve_email_template_content/migration.sql",
);

test("email template content fix migration updates all expected templates", () => {
  const source = readFileSync(migrationPath, "utf8");

  const expectedKeys = [
    "application_received",
    "rejected_screening",
    "ai_interview_invite",
    "ai_interview_reminder",
    "ai_interview_expired",
    "rejected_interview",
    "technical_review_update",
    "background_verification_request",
    "rejected_audit",
    "offer_letter",
  ];

  for (const key of expectedKeys) {
    assert.match(source, new RegExp(`"templateKey" = '${key}'`), `should update ${key}`);
  }
});

test("email template content fix migration adds sign-offs to all updated templates", () => {
  const source = readFileSync(migrationPath, "utf8");

  const signOffCount = (source.match(/Regards,<br\/>Hiring HQ Hiring/g) ?? []).length;
  assert.ok(signOffCount >= 10, `expected at least 10 sign-offs, found ${signOffCount}`);
});

test("email template content fix migration uses idempotent WHERE guards", () => {
  const source = readFileSync(migrationPath, "utf8");

  const updateCount = (source.match(/UPDATE "public"\."email_templates"/g) ?? []).length;
  const whereCount = (source.match(/WHERE "templateKey"/g) ?? []).length;
  assert.equal(updateCount, whereCount, "every UPDATE should have a WHERE templateKey guard");
});

test("email template content fix removes Monica reference from application_received", () => {
  const source = readFileSync(migrationPath, "utf8");

  const setClause = source.match(/SET "bodyHtml" = '([^']*(?:''[^']*)*)'/)?.[1] ?? "";
  assert.doesNotMatch(setClause, /Monica has received/, "SET clause should not contain old Monica wording");
});

test("email template content fix replaces <> with | in offer_letter subject", () => {
  const source = readFileSync(migrationPath, "utf8");

  assert.match(source, /\{\{fullName\}\} \| Hiring HQ/, "offer letter subject should use pipe separator");
});
