import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const schemaPath = path.join(process.cwd(), "prisma/schema.prisma");
const backgroundVerificationPath = path.join(
  process.cwd(),
  "src/lib/background-verification.ts",
);
const referenceSubmitRoutePath = path.join(
  process.cwd(),
  "src/app/api/reference-check/submit/route.ts",
);

test("background reference model stores structured questionnaire responses", () => {
  const schema = readFileSync(schemaPath, "utf8");

  assert.match(schema, /respondentRoleCompany\s+String\?/);
  assert.match(schema, /workingRelationship\s+String\?/);
  assert.match(schema, /workedTogetherDuration\s+String\?/);
  assert.match(schema, /directlyManagedCandidate\s+Boolean\?/);
  assert.match(schema, /reliabilityRating\s+Int\?/);
  assert.match(schema, /ownershipRating\s+Int\?/);
  assert.match(schema, /communicationRating\s+Int\?/);
  assert.match(schema, /professionalismRating\s+Int\?/);
  assert.match(schema, /roleFitRating\s+Int\?/);
  assert.match(schema, /strengths\s+String\?/);
  assert.match(schema, /improvementAreas\s+String\?/);
  assert.match(schema, /concerns\s+String\?/);
  assert.match(schema, /rehireDecision\s+String\?/);
  assert.match(schema, /rehireDetails\s+String\?/);
});

test("reference submit flow parses ratings and written answers", () => {
  const routeSource = readFileSync(referenceSubmitRoutePath, "utf8");
  const backgroundSource = readFileSync(backgroundVerificationPath, "utf8");

  assert.match(routeSource, /respondentRoleCompany/);
  assert.match(routeSource, /workingRelationship/);
  assert.match(routeSource, /workedTogetherDuration/);
  assert.match(routeSource, /directlyManagedCandidate/);
  assert.match(routeSource, /reliabilityRating/);
  assert.match(routeSource, /ownershipRating/);
  assert.match(routeSource, /communicationRating/);
  assert.match(routeSource, /professionalismRating/);
  assert.match(routeSource, /roleFitRating/);
  assert.match(routeSource, /strengths/);
  assert.match(routeSource, /improvementAreas/);
  assert.match(routeSource, /concerns/);
  assert.match(routeSource, /rehireDecision/);
  assert.match(routeSource, /rehireDetails/);

  assert.match(backgroundSource, /role_company_required/);
  assert.match(backgroundSource, /working_relationship_required/);
  assert.match(backgroundSource, /worked_together_duration_required/);
  assert.match(backgroundSource, /rating_required/);
  assert.match(backgroundSource, /strengths_required/);
  assert.match(backgroundSource, /improvement_areas_required/);
  assert.match(backgroundSource, /rehire_decision_required/);
  assert.match(backgroundSource, /rehire_details_required/);
});
