import assert from "node:assert/strict";
import test from "node:test";

import { computeTrustConfidence, shouldEarnAutoMode, TRUST_HYSTERESIS } from "@/lib/monica-calibration";

test("computeTrustConfidence returns 0 when no decisions", () => {
  assert.strictEqual(computeTrustConfidence(0, 0), 0);
});

test("computeTrustConfidence returns correct ratio (27/30 = 0.9)", () => {
  assert.strictEqual(computeTrustConfidence(27, 30), 0.9);
});

test("computeTrustConfidence handles 100% (50/50 = 1.0)", () => {
  assert.strictEqual(computeTrustConfidence(50, 50), 1.0);
});

test("shouldEarnAutoMode returns false below minDecisions", () => {
  const result = shouldEarnAutoMode({
    confidence: 0.95,
    threshold: 0.9,
    totalDecisions: 10,
    minDecisions: 30,
    revokedAt: null,
  });
  assert.strictEqual(result, false);
});

test("shouldEarnAutoMode returns false below threshold", () => {
  const result = shouldEarnAutoMode({
    confidence: 0.85,
    threshold: 0.9,
    totalDecisions: 30,
    minDecisions: 30,
    revokedAt: null,
  });
  assert.strictEqual(result, false);
});

test("shouldEarnAutoMode returns true when all conditions met", () => {
  const result = shouldEarnAutoMode({
    confidence: 0.92,
    threshold: 0.9,
    totalDecisions: 35,
    minDecisions: 30,
    revokedAt: null,
  });
  assert.strictEqual(result, true);
});

test("shouldEarnAutoMode returns false when revoked", () => {
  const result = shouldEarnAutoMode({
    confidence: 0.95,
    threshold: 0.9,
    totalDecisions: 35,
    minDecisions: 30,
    revokedAt: new Date("2026-01-01"),
  });
  assert.strictEqual(result, false);
});

test("TRUST_HYSTERESIS is 0.05", () => {
  assert.strictEqual(TRUST_HYSTERESIS, 0.05);
});
