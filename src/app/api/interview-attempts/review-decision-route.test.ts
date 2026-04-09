import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const routePath = path.join(process.cwd(), "src/app/api/interview-attempts/[id]/review-decision/route.ts");

test("review-decision route is removed with the assessment packet flow", () => {
  assert.equal(existsSync(routePath), false);
});
