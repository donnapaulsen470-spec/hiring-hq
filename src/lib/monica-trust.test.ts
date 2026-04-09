import assert from "node:assert/strict";
import test from "node:test";

import { isHighStakes, evaluateActionSync } from "@/lib/monica-trust";

// 1. isHighStakes true for rejecting candidate scored > 50
test("isHighStakes: true when rejecting a candidate scored above 50", () => {
  assert.equal(
    isHighStakes({ actionType: "reject", candidateScore: 75 }),
    true,
  );
});

// 2. isHighStakes false for rejecting scored <= 50
test("isHighStakes: false when rejecting a candidate scored at or below 50", () => {
  assert.equal(
    isHighStakes({ actionType: "reject", candidateScore: 50 }),
    false,
  );
});

// 3. isHighStakes true for advancing to "offer"
test("isHighStakes: true when advancing to offer stage", () => {
  assert.equal(
    isHighStakes({ actionType: "advance", targetStage: "offer" }),
    true,
  );
});

// 4. isHighStakes true for advancing to "hired"
test("isHighStakes: true when advancing to hired stage", () => {
  assert.equal(
    isHighStakes({ actionType: "advance", targetStage: "hired" }),
    true,
  );
});

// 5. isHighStakes false for advancing to "zia_call"
test("isHighStakes: false when advancing to zia_call stage", () => {
  assert.equal(
    isHighStakes({ actionType: "advance", targetStage: "zia_call" }),
    false,
  );
});

// 6. isHighStakes true for cold start (totalDecisions < 10)
test("isHighStakes: true during cold start (fewer than 10 total decisions)", () => {
  assert.equal(
    isHighStakes({ actionType: "send_email", totalDecisions: 5 }),
    true,
  );
});

// 7. isHighStakes false past cold start
test("isHighStakes: false past cold start (10 or more total decisions)", () => {
  assert.equal(
    isHighStakes({ actionType: "send_email", totalDecisions: 10 }),
    false,
  );
});

// 8. isHighStakes true for compensation-related content
test("isHighStakes: true when reply content contains compensation keyword", () => {
  const keywords = ["salary", "compensation", "ctc", "lpa", "package", "offer letter", "pay", "remuneration"];
  for (const kw of keywords) {
    assert.equal(
      isHighStakes({ actionType: "reply", replyContent: `Please share the ${kw} details.` }),
      true,
      `expected true for keyword: ${kw}`,
    );
  }
});

// 9. isHighStakes false for non-compensation content
test("isHighStakes: false when reply content has no compensation keyword", () => {
  assert.equal(
    isHighStakes({ actionType: "reply", replyContent: "Looking forward to the interview." }),
    false,
  );
});

// 10. isHighStakes true when overridingHumanDecision
test("isHighStakes: true when overriding a human decision", () => {
  assert.equal(
    isHighStakes({ actionType: "advance", overridingHumanDecision: true }),
    true,
  );
});

// 11. evaluateActionSync allows when auto + not high stakes
test("evaluateActionSync: allows action when mode is auto and not high stakes", () => {
  const result = evaluateActionSync({ trustMode: "auto", isHighStakes: false });
  assert.equal(result.allowed, true);
});

// 12. evaluateActionSync blocks when draft mode
test("evaluateActionSync: blocks action when mode is draft", () => {
  const result = evaluateActionSync({ trustMode: "draft", isHighStakes: false });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "draft_mode");
});

// 13. evaluateActionSync blocks when high stakes even if auto
test("evaluateActionSync: blocks action when high stakes even in auto mode", () => {
  const result = evaluateActionSync({ trustMode: "auto", isHighStakes: true });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "high_stakes");
});
