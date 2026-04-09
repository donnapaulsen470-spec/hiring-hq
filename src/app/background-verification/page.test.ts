import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const backgroundVerificationPagePath = path.join(
  process.cwd(),
  "src/app/background-verification/[token]/page.tsx",
);

test("background verification page explains the reference and confidentiality expectations clearly", () => {
  const source = readFileSync(backgroundVerificationPagePath, "utf8");

  assert.match(source, /We will contact these references directly/i);
  assert.match(source, /References should be people who can speak to your work/i);
  assert.match(source, /Their responses stay confidential and are reviewed only by the hiring team/i);
  assert.match(source, /Upload your recent payslips and share 2 professional references/i);
  assert.doesNotMatch(source, /Monica/i);
});
