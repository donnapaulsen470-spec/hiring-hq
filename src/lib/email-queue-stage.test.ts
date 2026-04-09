import assert from "node:assert/strict";
import test from "node:test";

import { buildVisibleQueueStageTabs, emailQueueStageWhere, resolveQueueStageTab, type QueueStageTab } from "@/lib/email-queue-stage";

test("resolveQueueStageTab defaults invalid input to all", () => {
  assert.equal(resolveQueueStageTab(undefined), "all");
  assert.equal(resolveQueueStageTab(""), "all");
  assert.equal(resolveQueueStageTab("applied"), "applied");
  assert.equal(resolveQueueStageTab("audit_review"), "audit_review");
  assert.equal(resolveQueueStageTab("random_stage"), "all");
});

test("emailQueueStageWhere is empty for all and filters exact stages otherwise", () => {
  assert.deepEqual(emailQueueStageWhere("all"), {});
  assert.deepEqual(emailQueueStageWhere("nda_audit"), {
    candidate: {
      stage: "nda_audit",
    },
  });
});

test("buildVisibleQueueStageTabs keeps only stages with pending counts plus the selected stage", () => {
  const tabs = buildVisibleQueueStageTabs(
    {
      applied: 2,
      ai_interview: 1,
      nda_audit: 3,
    },
    "founder_call",
  );

  assert.deepEqual(
    tabs.map((tab) => ({ id: tab.id, count: tab.count })),
    [
      { id: "all", count: 6 },
      { id: "applied", count: 2 },
      { id: "ai_interview", count: 1 },
      { id: "nda_audit", count: 3 },
      { id: "founder_call", count: 0 },
    ],
  );
});

test("queue stage tab type allows all and exact pipeline stages", () => {
  const allTab: QueueStageTab = "all";
  const exactTab: QueueStageTab = "background_verification";

  assert.equal(allTab, "all");
  assert.equal(exactTab, "background_verification");
});
