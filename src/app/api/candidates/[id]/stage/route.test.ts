import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  getAttemptReviewDecisionError,
  getInterviewReviewApprovalError,
} from "@/lib/interview-review";

const candidateStageRoutePath = path.join(
  process.cwd(),
  "src/app/api/candidates/[id]/stage/route.ts",
);
const stageServicePath = path.join(process.cwd(), "src/lib/stage.ts");
const bulkRoutePath = path.join(
  process.cwd(),
  "src/app/api/candidates/bulk/route.ts",
);

function buildFormData(entries: Array<[string, string]>) {
  const formData = new FormData();

  for (const [key, value] of entries) {
    formData.set(key, value);
  }

  return formData;
}

test("getInterviewReviewApprovalError allows other stages without AI review fields", () => {
  const error = getInterviewReviewApprovalError(
    "zia_review",
    buildFormData([]),
  );

  assert.equal(error, null);
});

test("getInterviewReviewApprovalError requires the AI review checklist during interview review approval", () => {
  const error = getInterviewReviewApprovalError(
    "interview_review",
    buildFormData([]),
  );

  assert.equal(error, "Complete AI Review checklist to approve candidate");
});

test("getInterviewReviewApprovalError accepts a complete interview review approval payload", () => {
  const error = getInterviewReviewApprovalError(
    "interview_review",
    buildFormData([
      ["aiReviewChecklistScore", "confirmed"],
      ["aiReviewChecklistTranscript", "confirmed"],
      ["aiReviewChecklistRecommendation", "confirmed"],
      [
        "reviewerNote",
        "Strong communication, clean thinking, and ready for the next round.",
      ],
    ]),
  );

  assert.equal(error, null);
});

test("getAttemptReviewDecisionError requires a decision-specific reviewer note", () => {
  const error = getAttemptReviewDecisionError(
    buildFormData([
      ["decision", "pass"],
      ["reviewerNote", "Looks good"],
    ]),
  );

  assert.equal(error, "Add a short reviewer note before saving this decision");
});

test("getAttemptReviewDecisionError accepts a complete pass decision payload", () => {
  const error = getAttemptReviewDecisionError(
    buildFormData([
      ["decision", "pass"],
      [
        "reviewerNote",
        "Strong communication, good technical depth, and ready for the next round.",
      ],
    ]),
  );

  assert.equal(error, null);
});

test("candidate stage route supports single-card email queueing without a bulk route", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.match(source, /action === "queue_email"/);
  assert.match(
    source,
    /queueEmail\(templateKey \|\| "application_received", id\)/,
  );
  assert.equal(existsSync(bulkRoutePath), false);
});

test("candidate stage route resolves the audit assignment template for manual audit start", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");
  const resolveIndex = source.indexOf(
    "auditAssignmentTemplateKey = resolveAuditAssignmentTemplateKey({",
  );
  const transitionIndex = source.indexOf(
    "const moved = await transitionCandidate({",
  );

  assert.match(source, /from ["']@\/lib\/audit-assignment-template["']/);
  assert.match(source, /platform:\s*true/);
  assert.match(
    source,
    /role:\s*\{\s*select:\s*\{\s*auditAssignmentTemplateKey:\s*true,?\s*\},?\s*\}/,
  );
  assert.match(source, /listAuditAssignmentTemplateKeys\(\)/);
  assert.match(source, /resolveAuditAssignmentTemplateKey\(/);
  assert.doesNotMatch(source, /queueEmail\("audit_assignment_invite", id,/);
  assert.notEqual(resolveIndex, -1);
  assert.notEqual(transitionIndex, -1);
  assert.equal(resolveIndex < transitionIndex, true);
});

test("candidate stage route validates introduction review approvals before NDA", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.match(source, /from ["']@\/lib\/introduction-review["']/);
  assert.match(source, /getIntroductionReviewApprovalError\(/);
  assert.match(source, /ziaReviewNote/);
});

test("candidate stage approval forwards interviewer notes into persistence", () => {
  const routeSource = readFileSync(candidateStageRoutePath, "utf8");
  const stageSource = readFileSync(stageServicePath, "utf8");

  assert.match(
    routeSource,
    /reviewerNote: String\(formData\.get\("reviewerNote"\) \?\? ""\)\.trim\(\),/,
  );
  assert.match(
    stageSource,
    /current\.stage === "interview_review"[\s\S]*current\.stage === "interview_pending"/,
  );
  assert.match(
    stageSource,
    /reviewerNote[\s\S]*data\.interviewNotes = reviewerNote;/,
  );
  assert.match(
    stageSource,
    /reason:[\s\S]*current\.stage === "interview_review"[\s\S]*current\.stage === "interview_pending"[\s\S]*reviewerNote/,
  );
});

test("candidate stage route no longer depends on internal assessment bypass rules", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.doesNotMatch(source, /canReviewerBypassInterviewPending/);
  assert.doesNotMatch(source, /INTERNAL_AI_INTERVIEW_SKIP_STAGES/);
  assert.doesNotMatch(
    source,
    /Internal AI interview candidates must pass through Interview Pending before later stage moves/,
  );
});

test("candidate stage route provisions AI interview access without loading assessment attempts", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.match(source, /prepareAiInterviewStageData/);
  assert.match(source, /if \(toStage === "ai_interview"\)/);
  assert.doesNotMatch(source, /assessmentAttempts:/);
  assert.match(
    source,
    /queueEmail\("ai_interview_invite", id, \{\s*interviewLink: moved\.interviewLink \?\? ""/,
  );
});

test("candidate stage route queues technical review and second founder call notifications for manual moves", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.match(source, /if \(toStage === "technical_review"\) \{/);
  assert.match(source, /queueEmail\("technical_review_update", id\)/);
  assert.match(source, /queueEmail\("founder_call_2_invite", id, \{/);
});

test("candidate stage route blocks unsafe stage approvals and manual jumps", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  assert.match(source, /from ["']@\/lib\/constants["']/);
  assert.match(source, /if \(candidate\.stage === "ai_interview"\) \{/);
  assert.match(
    source,
    /AI interview moves automatically after completion or review/,
  );
  assert.match(
    source,
    /Choose the next step after founder review before approving/,
  );
  assert.match(source, /canManuallyMoveStage\(/);
  assert.match(
    source,
    /Manual stage change is not allowed for this transition/,
  );
});

test("candidate stage route enforces same-origin protection before privileged mutations", () => {
  const source = readFileSync(candidateStageRoutePath, "utf8");

  const originCheckIndex = source.indexOf("const originError = assertSameOrigin(request);");
  const sessionIndex = source.indexOf("const session = await getSessionUser();");

  assert.match(source, /assertSameOrigin/);
  assert.notEqual(originCheckIndex, -1);
  assert.notEqual(sessionIndex, -1);
  assert.equal(originCheckIndex < sessionIndex, true);
});
