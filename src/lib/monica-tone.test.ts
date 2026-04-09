import assert from "node:assert/strict";
import test from "node:test";

import {
  levenshteinRatio,
  shouldExtractToneFeedback,
  extractTonePatterns,
} from "@/lib/monica-tone";

test("levenshteinRatio returns 0 for identical strings", () => {
  assert.equal(levenshteinRatio("hello", "hello"), 0);
});

test("levenshteinRatio returns 1 for completely different strings", () => {
  assert.equal(levenshteinRatio("abc", "xyz"), 1);
});

test("levenshteinRatio correct ratio for partial edit (kitten/sitting — between 0.3 and 0.6)", () => {
  const ratio = levenshteinRatio("kitten", "sitting");
  assert.ok(ratio > 0.3 && ratio < 0.6, `Expected ratio between 0.3 and 0.6, got: ${ratio}`);
});

test("levenshteinRatio handles empty strings", () => {
  assert.equal(levenshteinRatio("", "hello"), 1);
  assert.equal(levenshteinRatio("", ""), 0);
});

test("shouldExtractToneFeedback true when ratio > 0.3 (very different texts)", () => {
  const draft =
    "Dear Mr. Johnson,\n\nThank you for applying to our Senior Engineer position. We have reviewed your application and would like to invite you to a technical interview.\n\nWarm regards,\nMonica";
  const sent = "Hi Alex, great to connect! Let's chat next week. Best, Monica";
  assert.ok(shouldExtractToneFeedback(draft, sent));
});

test("shouldExtractToneFeedback false for minor edits", () => {
  const draft = "thanks for applying";
  const sent = "thank you for applying";
  assert.ok(!shouldExtractToneFeedback(draft, sent));
});

test("extractTonePatterns detects length change (long Dear... draft → short Hi... sent)", () => {
  const draft =
    "Dear Mr. Johnson,\n\nThank you so much for applying to our Senior Software Engineer position at Hiring HQ. We have carefully reviewed your application and are impressed with your background. We would like to invite you to a technical interview next week.\n\nWarm regards,\nMonica";
  const sent = "Hi Alex! Let's chat. Best, Monica";
  const patterns = extractTonePatterns(draft, sent);
  assert.ok(
    patterns.some((p) => p.toLowerCase().includes("length")),
    `Expected length change pattern, got: ${JSON.stringify(patterns)}`,
  );
});

test("extractTonePatterns detects greeting change (Dear → Hi)", () => {
  const draft = "Dear Mr. Johnson,\n\nThank you for applying.\n\nWarm regards,\nMonica";
  const sent = "Hi Alex,\n\nThanks for applying.\n\nBest,\nMonica";
  const patterns = extractTonePatterns(draft, sent);
  assert.ok(
    patterns.some((p) => p.toLowerCase().includes("greeting")),
    `Expected greeting change pattern, got: ${JSON.stringify(patterns)}`,
  );
});

test("extractTonePatterns detects sign-off change (Warm regards → Best)", () => {
  const draft = "Dear Alex,\n\nThank you for your interest.\n\nWarm regards,\nMonica";
  const sent = "Dear Alex,\n\nThank you for your interest.\n\nBest,\nMonica";
  const patterns = extractTonePatterns(draft, sent);
  assert.ok(
    patterns.some((p) => p.toLowerCase().includes("sign")),
    `Expected sign-off change pattern, got: ${JSON.stringify(patterns)}`,
  );
});
