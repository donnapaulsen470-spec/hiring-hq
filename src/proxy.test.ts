import assert from "node:assert/strict";
import test from "node:test";

import {
  config,
  PROTECTED_API_PREFIXES,
  PROTECTED_PREFIXES,
} from "@/proxy";

test("proxy no longer reserves assessment pages or assessment APIs", () => {
  assert.equal(PROTECTED_PREFIXES.includes("/assessments"), false);
  assert.equal(PROTECTED_API_PREFIXES.includes("/api/assessments"), false);
  assert.equal(config.matcher.includes("/assessments/:path*"), false);
  assert.equal(config.matcher.includes("/api/:path*"), true);
});

test("proxy still protects the hiring process and document routes", () => {
  assert.equal(PROTECTED_PREFIXES.includes("/hiring-process"), true);
  assert.equal(PROTECTED_PREFIXES.includes("/documents"), true);
});
