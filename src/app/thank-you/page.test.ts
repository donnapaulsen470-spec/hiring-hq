import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const thankYouPagePath = path.join(process.cwd(), "src/app/thank-you/page.tsx");

test("thank-you page reads the public status cookie server-side", () => {
  const source = readFileSync(thankYouPagePath, "utf8");

  assert.match(source, /from "next\/headers"/);
  assert.match(source, /PUBLIC_STATUS_TOKEN_COOKIE/);
  assert.match(source, /cookies\(\)/);
  assert.match(source, /statusToken/);
});

test("thank-you page shows a candidate-safe status link card", () => {
  const source = readFileSync(thankYouPagePath, "utf8");

  assert.match(source, /Track your application status/);
  assert.match(source, /\/status\/\$\{statusToken\}/);
  assert.match(source, /public status/i);
  assert.match(source, /The hiring team will review your application/i);
  assert.doesNotMatch(source, /Monica/i);
  assert.doesNotMatch(source, /Hiring HQ Hiring HQ/);
});
