import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const referenceCheckPagePath = path.join(
  process.cwd(),
  "src/app/reference-check/[token]/page.tsx",
);

test("reference check page uses a structured confidential questionnaire instead of a single comments box", () => {
  const source = readFileSync(referenceCheckPagePath, "utf8");

  assert.match(source, /confidential/i);
  assert.match(source, /5 to 7 minutes/i);
  assert.match(source, /reviewed internally by the hiring team/i);
  assert.match(source, /respondentRoleCompany/);
  assert.match(source, /workingRelationship/);
  assert.match(source, /workedTogetherDuration/);
  assert.match(source, /directlyManagedCandidate/);
  assert.match(source, /reliabilityRating/);
  assert.match(source, /ownershipRating/);
  assert.match(source, /communicationRating/);
  assert.match(source, /professionalismRating/);
  assert.match(source, /roleFitRating/);
  assert.match(source, /strengths/);
  assert.match(source, /improvementAreas/);
  assert.match(source, /concerns/);
  assert.match(source, /rehireDecision/);
  assert.match(source, /rehireDetails/);
  assert.match(source, /Would you rehire or recommend/i);
  assert.doesNotMatch(source, /Monica/i);
});
