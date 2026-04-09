import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { STAGE_LABELS } from "@/lib/constants";

const pipelinePagePath = path.join(process.cwd(), "src/app/pipeline/page.tsx");

test("interview_review is presented as AI Review", () => {
  assert.equal(STAGE_LABELS.interview_review, "AI Review");
});

test("pipeline stage labels include the founder branch stages", () => {
  assert.equal(STAGE_LABELS.technical_review, "Technical Review");
  assert.equal(STAGE_LABELS.founder_call_2, "Founder Call 2");
});

test("pipeline board separates AI Review into its own column", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.match(
    source,
    /\{ id: "ai", label: "AI Interview", stages: \["ai_interview", "interview_pending"\] \}/,
  );
  assert.match(
    source,
    /\{ id: "ai-review", label: "AI Review", stages: \["interview_review"\] \}/,
  );
  assert.doesNotMatch(
    source,
    /\{ id: "ai", label: "AI Interview", stages: \["ai_interview", "interview_pending", "interview_review"\] \}/,
  );
  assert.match(source, /\{ id: "verification", label: "Background Verification", stages: \["background_verification"\] \}/);
  assert.match(source, /\{ id: "offer", label: "Letter of Intent", stages: \["offer"\] \}/);
  assert.match(source, /technical_review/);
  assert.match(source, /founder_call_2/);
});

test("pipeline page no longer includes bulk action UI or query handling", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.doesNotMatch(source, /bulkApplied/);
  assert.doesNotMatch(source, /bulkProcessed/);
  assert.doesNotMatch(source, /bulkError/);
  assert.doesNotMatch(source, /id="bulk-form"/);
  assert.doesNotMatch(source, /\/api\/candidates\/bulk/);
  assert.doesNotMatch(source, /Bulk Advance/);
  assert.doesNotMatch(source, /Bulk Reject/);
  assert.doesNotMatch(source, /Bulk Queue Email/);
  assert.doesNotMatch(source, /Run Bulk Action/);
});

test("pipeline board shows sibling application labels instead of duplicate-email counts", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.doesNotMatch(source, /duplicateEmailMap/);
  assert.doesNotMatch(source, /duplicateCount/);
  assert.match(source, /siblingApplicationLabel/);
  assert.match(source, /visibleCandidateEmails/);
  assert.match(source, /email:\s*\{\s*equals: email,\s*mode: "insensitive"/);
});

test("pipeline board supports an explicit collapse-columns toggle while keeping empty columns visible by default", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.match(source, /const collapseColumns = params\.collapse === "1";/);
  assert.match(source, /Collapse columns/);
  assert.match(source, /const visibleColumns = collapseColumns \? kanbanColumns\.filter/);
  assert.match(source, /No candidates\./);
  assert.doesNotMatch(source, /writingMode: "vertical-rl"/);
  assert.doesNotMatch(source, /rotate\(180deg\)/);
});

test("pipeline page no longer renders the Monica v2 dashboard panel", () => {
  const source = readFileSync(pipelinePagePath, "utf8");

  assert.doesNotMatch(source, /MonicaDashboardPanel/);
  assert.doesNotMatch(source, /Monica v2/);
  assert.doesNotMatch(source, /Queues and digest/);
});
