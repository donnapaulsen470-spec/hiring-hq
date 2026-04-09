import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const source = readFileSync(path.join(process.cwd(), "src/app/documents/page.tsx"), "utf8");

test("page accepts searchParams and reads search, nda, and page params", () => {
  assert.match(source, /searchParams/);
  assert.match(source, /params\.search/);
  assert.match(source, /params\.nda/);
  assert.match(source, /params\.page/);
});

test("page uses buildCandidateDocumentsWhere with filter options", () => {
  assert.match(source, /buildCandidateDocumentsWhere\(\{/);
});

test("page renders the DocumentSearch client component", () => {
  assert.match(source, /DocumentSearch/);
});

test("page renders NDA status as a badge with colour", () => {
  assert.match(source, /ndaBadgeClass/);
});

test("page shows payslip verification status", () => {
  assert.match(source, /payslipsVerifiedAt/);
  assert.match(source, /Verified/);
  assert.match(source, /Needs review/);
});

test("page renders references dynamically via referenceSummary", () => {
  assert.match(source, /referenceSummary/);
  // Should NOT have hardcoded Reference 1 / Reference 2 column headers
  assert.doesNotMatch(source, /Reference 1/);
  assert.doesNotMatch(source, /Reference 2/);
});

test("page implements pagination with Previous/Next links", () => {
  assert.match(source, /PAGE_SIZE/);
  assert.match(source, /totalPages/);
  assert.match(source, /Previous/);
  assert.match(source, /Next/);
  assert.match(source, /prisma\.candidate\.count/);
});

test("page shows contextual empty state with guidance", () => {
  assert.match(source, /No candidate documents yet/);
  assert.match(source, /candidate pipeline/);
  assert.match(source, /Clear filters/);
});

test("page requires authentication", () => {
  assert.match(source, /requireSession/);
});
