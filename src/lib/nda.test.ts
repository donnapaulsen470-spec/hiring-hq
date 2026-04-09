import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { getNdaAuditAccessEmail } from "@/lib/nda";

const ndaPath = path.join(process.cwd(), "src/lib/nda.ts");
const backgroundVerificationPath = path.join(process.cwd(), "src/lib/background-verification.ts");

test("getNdaAuditAccessEmail prefers the stored NDA field", () => {
  const email = getNdaAuditAccessEmail({
    auditAccessEmail: "audits@brand.com",
    stageHistoryReasons: ["NDA accepted via secure link. Audit access email: old@brand.com"],
  });

  assert.equal(email, "audits@brand.com");
});

test("getNdaAuditAccessEmail falls back to NDA acceptance history for old records", () => {
  const email = getNdaAuditAccessEmail({
    auditAccessEmail: null,
    stageHistoryReasons: [
      "Approved",
      "NDA accepted via secure link. Audit access email: audit.owner@brand.com",
    ],
  });

  assert.equal(email, "audit.owner@brand.com");
});

test("getNdaAuditAccessEmail returns null when no audit access email is available", () => {
  const email = getNdaAuditAccessEmail({
    auditAccessEmail: null,
    stageHistoryReasons: ["Approved", "Manual stage change"],
  });

  assert.equal(email, null);
});

test("secure token lookups no longer fall back to plaintext token matches", () => {
  const ndaSource = readFileSync(ndaPath, "utf8");
  const backgroundVerificationSource = readFileSync(backgroundVerificationPath, "utf8");

  assert.doesNotMatch(ndaSource, /OR:\s*\[\{\s*tokenHash:\s*\{\s*in:\s*tokenHashes\s*\}\s*\},\s*\{\s*token\s*\}\s*\]/);
  assert.doesNotMatch(backgroundVerificationSource, /OR:\s*\[\{\s*tokenHash:\s*\{\s*in:\s*tokenHashes\s*\}\s*\},\s*\{\s*token\s*\}\s*\]/);
});

test("nda lookup no longer performs token hash backfill on read", () => {
  const source = readFileSync(ndaPath, "utf8");

  assert.doesNotMatch(source, /if \(!record\.tokenHash\) \{\s*await prisma\.candidateNda\.update\(/s);
});
