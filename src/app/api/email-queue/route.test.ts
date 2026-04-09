import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const emailQueueRoutePath = path.join(process.cwd(), "src/app/api/email-queue/route.ts");

test("email queue API route exists and resolves a platform query parameter", () => {
  assert.equal(existsSync(emailQueueRoutePath), true);

  const source = readFileSync(emailQueueRoutePath, "utf8");

  assert.match(source, /resolveQueuePlatformTab/);
  assert.match(source, /new URL\(request\.url\)/);
  assert.match(source, /searchParams\.get\("platform"\)/);
});

test("email queue API route reuses the shared platform helper", () => {
  const source = readFileSync(emailQueueRoutePath, "utf8");

  assert.match(source, /emailQueuePlatformWhere/);
});

test("email queue API route reads and preserves the stage filter", () => {
  const source = readFileSync(emailQueueRoutePath, "utf8");

  assert.match(source, /resolveQueueStageTab/);
  assert.match(source, /searchParams\.get\("stage"\)/);
  assert.match(source, /emailQueueStageWhere/);
  assert.match(source, /url\.searchParams\.set\("stage", stage\)/);
});
