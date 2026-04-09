import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const cronPath = path.join(process.cwd(), "src/lib/cron.ts");
const layoutPath = path.join(process.cwd(), "src/app/layout.tsx");
const cronWorkerPath = path.join(process.cwd(), "scripts/cron-worker.ts");

test("review SLA nudges use a dedicated twice-daily cron schedule", () => {
  const source = readFileSync(cronPath, "utf8");

  assert.match(source, /export const REVIEW_SLA_CRON = "0 6,12 \* \* \*"/);
  assert.match(source, /cron\.schedule\(REVIEW_SLA_CRON, async \(\) => \{/);
  assert.doesNotMatch(source, /cron\.schedule\("0 \*\/2 \* \* \*", async \(\) => \{[\s\S]*checkReviewSLAs/);
});

test("app layout does not start cron jobs directly", () => {
  const source = readFileSync(layoutPath, "utf8");

  assert.doesNotMatch(source, /startCronJobs/);
  assert.doesNotMatch(source, /ENABLE_CRON/);
});

test("cron worker script starts the dedicated cron process outside the app server", () => {
  const source = readFileSync(cronWorkerPath, "utf8");

  assert.match(source, /startCronJobs/);
  assert.match(source, /ENABLE_CRON/);
});
