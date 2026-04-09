import assert from "node:assert/strict";
import test from "node:test";

import { extractCommitments, computeExpiresAt } from "@/lib/monica-policy";

test("extractCommitments finds time-bound ('by Friday')", () => {
  const body = "We will get back to you by Friday with a decision.";
  const results = extractCommitments(body);
  assert.ok(results.length > 0, "Expected at least one commitment");
  assert.ok(
    results.some((r) => r.type === "time_bound"),
    `Expected time_bound, got: ${JSON.stringify(results)}`,
  );
});

test("extractCommitments finds process ('next step is')", () => {
  const body = "The next step is a technical interview with the engineering team.";
  const results = extractCommitments(body);
  assert.ok(results.length > 0, "Expected at least one commitment");
  assert.ok(
    results.some((r) => r.type === "process"),
    `Expected process, got: ${JSON.stringify(results)}`,
  );
});

test("extractCommitments finds boundary ('Unfortunately we cannot')", () => {
  const body = "Unfortunately we cannot offer relocation assistance at this time.";
  const results = extractCommitments(body);
  assert.ok(results.length > 0, "Expected at least one commitment");
  assert.ok(
    results.some((r) => r.type === "boundary"),
    `Expected boundary, got: ${JSON.stringify(results)}`,
  );
});

test("extractCommitments ignores quoted text", () => {
  const body = "> The candidate said by Friday they would respond.\nWe appreciate their interest.";
  const results = extractCommitments(body);
  // The quoted line should be stripped; "We appreciate their interest" has no policy pattern
  assert.ok(
    results.every((r) => r.type !== "time_bound"),
    `Should not match time_bound in quoted text, got: ${JSON.stringify(results)}`,
  );
});

test("extractCommitments empty for no matches", () => {
  const body = "Thank you for your application. We look forward to learning more about you.";
  const results = extractCommitments(body);
  assert.equal(results.length, 0);
});

test("computeExpiresAt returns future date for 'within 48 hours'", () => {
  const result = computeExpiresAt("within 48 hours");
  assert.ok(result instanceof Date, "Expected a Date");
  const now = Date.now();
  const expected = now + 48 * 60 * 60 * 1000;
  const tolerance = 60 * 1000; // 60 seconds
  assert.ok(
    Math.abs(result.getTime() - expected) < tolerance,
    `Date not within tolerance: got ${result.toISOString()}`,
  );
});

test("computeExpiresAt returns null for unrecognized ('sometime soon')", () => {
  const result = computeExpiresAt("sometime soon");
  assert.equal(result, null);
});
