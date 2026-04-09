import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const emailQueuePath = path.join(process.cwd(), "src/lib/email-queue.ts");
const prismaSchemaPath = path.join(process.cwd(), "prisma/schema.prisma");

test("email queue auto-sends only deterministic notifications", () => {
  const source = readFileSync(emailQueuePath, "utf8");

  for (const templateKey of [
    "application_received",
    "ai_interview_invite",
    "ai_interview_reminder",
    "ai_interview_expired",
    "ai_interview_restart_invite",
    "zia_call_invite",
    "founder_call_invite",
    "founder_call_2_invite",
    "technical_review_update",
    "background_verification_request",
    "background_verification_pending_candidate",
    "nda_audit_invite",
    "audit_assignment_invite",
    "audit_assignment_meta",
    "audit_assignment_google",
  ]) {
    assert.equal(source.includes(`"${templateKey}"`), true, `${templateKey} should auto-send`);
  }

  for (const templateKey of ["offer_letter"]) {
    assert.equal(source.includes(`"${templateKey}"`), false, `${templateKey} should stay in the approval queue`);
  }

  assert.equal(source.includes("Auto-send emails do not require approval"), true);
});

test("email queue schema tracks cancellation separately and constrains queue status", () => {
  const source = readFileSync(emailQueuePath, "utf8");
  const schema = readFileSync(prismaSchemaPath, "utf8");
  const cancelSection = source.slice(
    source.indexOf("export async function cancelEmail"),
    source.indexOf("export async function getPendingManualCount"),
  );

  assert.match(schema, /enum EmailQueueStatus \{\s*pending\s*approved\s*sent\s*failed\s*cancelled\s*\}/s);
  assert.match(schema, /status\s+EmailQueueStatus\s+@default\(pending\)/);
  assert.match(schema, /cancelledBy\s+String\?/);
  assert.match(schema, /cancelledAt\s+DateTime\?/);
  assert.match(cancelSection, /status: "cancelled"/);
  assert.match(cancelSection, /cancelledBy,\s*cancelledAt: new Date\(\)/s);
  assert.doesNotMatch(cancelSection, /approvedBy: cancelledBy/);
  assert.doesNotMatch(cancelSection, /approvedAt: new Date\(\)/);
});

test("email and stage history tables include the compound indexes used by the queue and pipeline views", () => {
  const schema = readFileSync(prismaSchemaPath, "utf8");

  assert.match(schema, /model EmailLog \{[\s\S]*@@index\(\[candidateId, sentAt\]\)[\s\S]*@@map\("email_log"\)/);
  assert.match(schema, /model StageHistory \{[\s\S]*@@index\(\[candidateId, createdAt\]\)[\s\S]*@@map\("stage_history"\)/);
});
