import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const stagePath = path.join(process.cwd(), "src/lib/stage.ts");

test("approveCandidate resolves the audit assignment template through the shared helper", () => {
  const source = readFileSync(stagePath, "utf8");
  const resolveIndex = source.indexOf("templateKey = resolveAuditAssignmentTemplateKey({");
  const transitionIndex = source.indexOf("const updated = await transitionCandidate({");

  assert.match(source, /from ["']@\/lib\/audit-assignment-template["']/);
  assert.match(source, /role:\s*\{\s*select:\s*\{\s*auditAssignmentTemplateKey:\s*true,?\s*\},?\s*\}/);
  assert.match(source, /listAuditAssignmentTemplateKeys\(\)/);
  assert.match(source, /resolveAuditAssignmentTemplateKey\(/);
  assert.doesNotMatch(source, /if \(stage === "audit_pending"\)\s*\{\s*return TEMPLATE_KEYS\.auditAssignmentInvite;/);
  assert.notEqual(resolveIndex, -1);
  assert.notEqual(transitionIndex, -1);
  assert.equal(resolveIndex < transitionIndex, true);
});

test("stage helpers know the founder branch stages", () => {
  const source = readFileSync(stagePath, "utf8");

  assert.match(source, /founder_call_2/);
  assert.match(source, /technical_review/);
  // Approve/reject template routing now uses object lookups + DB settings fallback
  assert.match(source, /TEMPLATE_KEYS\.founderCall2Invite/);
  assert.match(source, /TEMPLATE_KEYS\.technicalReviewUpdate/);
  assert.match(source, /if \(toStage === "founder_call_2"\)/);
  assert.match(source, /if \(toStage === "technical_review"\)/);
});

test("approveCandidate blocks unsafe AI interview approvals and requires an explicit founder branch", () => {
  const source = readFileSync(stagePath, "utf8");

  assert.match(source, /if \(current\.stage === "ai_interview"\) \{/);
  assert.match(source, /AI interview moves automatically after completion or review/);
  assert.match(source, /current\.stage === "founder_review"[\s\S]*!founderReviewBranches\.has\(requestedNextStage\)[\s\S]*throw new Error\(/);
  assert.match(source, /Choose the next step after founder review before approving/);
});

test("prepareAiInterviewStageData clears reminder state for a fresh AI interview invite", () => {
  const source = readFileSync(stagePath, "utf8");

  assert.match(source, /interviewRemindedAt:\s*null/);
});
