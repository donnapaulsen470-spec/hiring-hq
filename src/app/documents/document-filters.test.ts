import assert from "node:assert/strict";
import test from "node:test";

import { buildCandidateDocumentsWhere } from "@/app/documents/document-filters";

test("default filter includes candidates with signed NDA, payslips, or submitted references", () => {
  const where = buildCandidateDocumentsWhere();

  assert.equal(where.deletedAt, null);
  assert.ok(Array.isArray(where.OR));
  assert.equal(where.OR.length, 3, "should have 3 OR conditions: signed NDA, payslips, submitted references");

  const orStrings = where.OR.map((c: unknown) => JSON.stringify(c));
  assert.ok(orStrings.some((s: string) => s.includes("signedPdfPath")), "should include signed NDA condition");
  assert.ok(orStrings.some((s: string) => s.includes("payslips")), "should include payslips condition");
  assert.ok(orStrings.some((s: string) => s.includes("respondedAt")), "should include submitted references condition");
});

test("search filter adds name and email conditions", () => {
  const where = buildCandidateDocumentsWhere({ search: "alice" });

  assert.ok(where.AND, "should have AND conditions for search");
  const andArr = Array.isArray(where.AND) ? where.AND : [where.AND];
  const searchClause = JSON.stringify(andArr);
  assert.ok(searchClause.includes("firstName"), "should search firstName");
  assert.ok(searchClause.includes("lastName"), "should search lastName");
  assert.ok(searchClause.includes("email"), "should search email");
  assert.ok(searchClause.includes("insensitive"), "should be case-insensitive");
});

test("empty or whitespace search is ignored", () => {
  const whereEmpty = buildCandidateDocumentsWhere({ search: "" });
  assert.equal(whereEmpty.AND, undefined);

  const whereSpaces = buildCandidateDocumentsWhere({ search: "   " });
  assert.equal(whereSpaces.AND, undefined);
});

test("NDA status 'signed' filters for acceptedAt not null", () => {
  const where = buildCandidateDocumentsWhere({ ndaStatus: "signed" });
  const andStr = JSON.stringify(where.AND);
  assert.ok(andStr.includes("acceptedAt"), "should filter by acceptedAt");
});

test("NDA status 'not_started' filters for null ndaRecord", () => {
  const where = buildCandidateDocumentsWhere({ ndaStatus: "not_started" });
  const andArr = Array.isArray(where.AND) ? where.AND : [where.AND];
  assert.ok(
    andArr.some((c: unknown) => {
      const obj = c as Record<string, unknown>;
      return obj.ndaRecord === null;
    }),
    "should filter for null ndaRecord",
  );
});

test("NDA status 'pending' filters for unexpired tokens without acceptance", () => {
  const where = buildCandidateDocumentsWhere({ ndaStatus: "pending" });
  const andStr = JSON.stringify(where.AND);
  assert.ok(andStr.includes("acceptedAt"), "should check acceptedAt");
  assert.ok(andStr.includes("tokenExpiresAt"), "should check tokenExpiresAt");
});

test("search and NDA filter can combine", () => {
  const where = buildCandidateDocumentsWhere({ search: "bob", ndaStatus: "signed" });
  const andArr = Array.isArray(where.AND) ? where.AND : [];
  assert.equal(andArr.length, 2, "should have both search and NDA conditions");
});

test("unrecognised NDA status is ignored", () => {
  const where = buildCandidateDocumentsWhere({ ndaStatus: "bogus" });
  assert.equal(where.AND, undefined, "should not add AND for unknown status");
});
