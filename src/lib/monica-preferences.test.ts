import assert from "node:assert/strict";
import test from "node:test";

import { shouldExtractPreferences, parsePreferenceResponse } from "@/lib/monica-preferences";

test("shouldExtractPreferences false for short email (< 100 chars)", () => {
  assert.equal(shouldExtractPreferences("Thanks"), false);
});

test("shouldExtractPreferences true for long email (> 100 chars)", () => {
  const longEmail =
    "Thank you for reaching out about the position. I am very interested and wanted to share a few things about my preferences regarding remote work and compensation.";
  assert.ok(longEmail.trim().length > 100);
  assert.equal(shouldExtractPreferences(longEmail), true);
});

test("parsePreferenceResponse extracts valid preferences from JSON", () => {
  const response = JSON.stringify({
    remote_preference: "fully remote",
    start_date: "January 2026",
  });
  const result = parsePreferenceResponse(response);
  assert.equal(result.length, 2);
  assert.ok(result.some((r) => r.key === "remote_preference" && r.value === "fully remote"));
  assert.ok(result.some((r) => r.key === "start_date" && r.value === "January 2026"));
});

test("parsePreferenceResponse returns empty for invalid JSON", () => {
  const result = parsePreferenceResponse("this is not valid json");
  assert.deepEqual(result, []);
});

test("parsePreferenceResponse skips null values", () => {
  const response = JSON.stringify({
    remote_preference: "hybrid",
    salary_expectation: null,
    timezone: "IST",
  });
  const result = parsePreferenceResponse(response);
  assert.ok(!result.some((r) => r.key === "salary_expectation"));
  assert.equal(result.length, 2);
});
