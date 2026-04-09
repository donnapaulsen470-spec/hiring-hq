import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const emailQueuePagePath = path.join(process.cwd(), "src/app/email-queue/page.tsx");

test("email queue page exists and defaults to the Meta platform tab", () => {
  assert.equal(existsSync(emailQueuePagePath), true);

  const source = readFileSync(emailQueuePagePath, "utf8");

  assert.match(source, /resolveQueuePlatformTab/);
  assert.match(source, /QUEUE_PLATFORM_TABS/);
  assert.match(source, /const selectedPlatform = resolveQueuePlatformTab/);
  assert.match(source, /tab\.label/);
  assert.match(source, /href=\{tabHref\(tab\.id, selectedStage\)\}/);
});

test("email queue page shows platform tab counts and filters queue queries through the shared helper", () => {
  const source = readFileSync(emailQueuePagePath, "utf8");

  assert.match(source, /tabCountMap/);
  assert.match(source, /emailQueuePlatformWhere\(selectedPlatform\)/);
  assert.match(source, /emailQueuePlatformWhere\("meta"\)/);
  assert.match(source, /emailQueuePlatformWhere\("google"\)/);
});

test("email queue page resolves stage tabs and preserves the selected stage in links and forms", () => {
  const source = readFileSync(emailQueuePagePath, "utf8");

  assert.match(source, /resolveQueueStageTab/);
  assert.match(source, /buildVisibleQueueStageTabs/);
  assert.match(source, /const selectedStage = resolveQueueStageTab/);
  assert.doesNotMatch(source, /function stageTabHref/);
  assert.match(source, /href=\{tabHref\(selectedPlatform, tab\.id\)\}/);
  assert.match(source, /name="stage" value=\{selectedStage\}/);
});

test("email queue page shows the stage filter below the summary cards and above exception approvals", () => {
  const source = readFileSync(emailQueuePagePath, "utf8");

  const manualPendingIndex = source.indexOf("Exception Pending");
  const stageTabsIndex = source.indexOf("visibleStageTabs.map");
  const manualApprovalIndex = source.indexOf("Exception Approval Required");

  assert.notEqual(manualPendingIndex, -1);
  assert.notEqual(stageTabsIndex, -1);
  assert.notEqual(manualApprovalIndex, -1);
  assert.ok(manualPendingIndex < stageTabsIndex);
  assert.ok(stageTabsIndex < manualApprovalIndex);
});
