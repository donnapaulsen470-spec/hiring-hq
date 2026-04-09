import assert from "node:assert/strict";
import test from "node:test";

import { formatMemoriesForPrompt, stripQuotedText, POLICY_PATTERNS } from "@/lib/monica-memory";

test("formatMemoriesForPrompt returns empty string for no memories", () => {
  const result = formatMemoriesForPrompt([]);
  assert.equal(result, "");
});

test("formatMemoriesForPrompt formats memories with type labels", () => {
  const memories = [
    { type: "policy_commitment", content: "Interviews are 30 minutes", confidence: 0.9 },
    { type: "candidate_preference", content: "Prefers async communication", confidence: 0.8 },
  ];
  const result = formatMemoriesForPrompt(memories);
  assert.ok(result.includes("- Policy commitment: Interviews are 30 minutes"), `Expected policy label, got: ${result}`);
  assert.ok(result.includes("- Candidate preference: Prefers async communication"), `Expected preference label, got: ${result}`);
});

test("formatMemoriesForPrompt caps at maxMemories param", () => {
  const memories = Array.from({ length: 15 }, (_, i) => ({
    type: "interaction_note",
    content: `Note ${i + 1}`,
    confidence: 0.5,
  }));
  const result = formatMemoriesForPrompt(memories, 5);
  const lines = result.split("\n").filter((l) => l.startsWith("- "));
  assert.equal(lines.length, 5);
});

test("stripQuotedText removes lines starting with >", () => {
  const input = "Hello\n> This is quoted\n> Another quoted line\nWorld";
  const result = stripQuotedText(input);
  assert.ok(!result.includes("> This is quoted"), `Should remove quoted lines, got: ${result}`);
  assert.ok(result.includes("Hello"), "Should keep non-quoted lines");
  assert.ok(result.includes("World"), "Should keep non-quoted lines");
});

test("stripQuotedText removes 'On ... wrote:' blocks", () => {
  const input = "My reply\n\nOn Mon, Apr 7, 2026 at 10:00 AM John <john@example.com> wrote:\n> Previous message\n> continues here";
  const result = stripQuotedText(input);
  assert.ok(!result.includes("On Mon, Apr 7, 2026"), `Should remove 'On...wrote:' block, got: ${result}`);
  assert.ok(result.includes("My reply"), "Should keep content before quoted block");
});

test("POLICY_PATTERNS time_bound pattern matches 'by Friday' and 'within 48 hours'", () => {
  const pattern = POLICY_PATTERNS.find((p) => p.type === "time_bound")!.pattern;
  assert.ok(pattern.test("We'll get back to you by Friday"), "Should match 'by Friday'");
  assert.ok(pattern.test("Please respond within 48 hours"), "Should match 'within 48 hours'");
});

test("POLICY_PATTERNS process pattern matches 'next step is' and 'you\\'ll hear from'", () => {
  const pattern = POLICY_PATTERNS.find((p) => p.type === "process")!.pattern;
  assert.ok(pattern.test("The next step is a technical interview"), "Should match 'next step is'");
  assert.ok(pattern.test("You'll hear from us by end of week"), "Should match 'you'll hear from'");
});

test("POLICY_PATTERNS boundary pattern matches 'we don\\'t offer' and 'our policy is'", () => {
  const pattern = POLICY_PATTERNS.find((p) => p.type === "boundary")!.pattern;
  assert.ok(pattern.test("We don't offer remote positions"), "Should match 'we don't offer'");
  assert.ok(pattern.test("Our policy is to respond within 5 days"), "Should match 'our policy is'");
});
