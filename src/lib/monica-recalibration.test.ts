import assert from "node:assert/strict";
import test from "node:test";

import { computeBandAccuracy, identifyBias, type BandResult } from "@/lib/monica-recalibration";

test("computeBandAccuracy correct stats for 3 rows in 0-40 band", () => {
  const rows = [
    { monicaScore: 20, humanOverride: false },
    { monicaScore: 35, humanOverride: false },
    { monicaScore: 10, humanOverride: true },
    { monicaScore: 80, humanOverride: false }, // outside band, should be ignored
  ];
  const result = computeBandAccuracy(rows, 0, 40);
  assert.equal(result.total, 3);
  assert.equal(result.correct, 2);
  assert.ok(Math.abs(result.accuracy - 2 / 3) < 0.001);
});

test("computeBandAccuracy zero for empty set", () => {
  const result = computeBandAccuracy([], 0, 40);
  assert.equal(result.total, 0);
  assert.equal(result.correct, 0);
  assert.equal(result.accuracy, 0);
});

test("identifyBias returns 'too_strict' when low band accuracy < 0.7", () => {
  const bands: BandResult[] = [
    { band: "low", min: 0, max: 40, accuracy: { total: 10, correct: 5, accuracy: 0.5 } },
    { band: "high", min: 71, max: 100, accuracy: { total: 10, correct: 9, accuracy: 0.9 } },
  ];
  assert.equal(identifyBias(bands), "too_strict");
});

test("identifyBias returns 'too_lenient' when high band accuracy < 0.7", () => {
  const bands: BandResult[] = [
    { band: "low", min: 0, max: 40, accuracy: { total: 10, correct: 9, accuracy: 0.9 } },
    { band: "high", min: 71, max: 100, accuracy: { total: 10, correct: 5, accuracy: 0.5 } },
  ];
  assert.equal(identifyBias(bands), "too_lenient");
});

test("identifyBias returns 'well_calibrated' when all bands accurate", () => {
  const bands: BandResult[] = [
    { band: "low", min: 0, max: 40, accuracy: { total: 10, correct: 9, accuracy: 0.9 } },
    { band: "high", min: 71, max: 100, accuracy: { total: 10, correct: 8, accuracy: 0.8 } },
  ];
  assert.equal(identifyBias(bands), "well_calibrated");
});
