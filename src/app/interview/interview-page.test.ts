import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const interviewPagePath = path.join(process.cwd(), "src/app/interview/[token]/page.tsx");

test("internal interview page is removed with the assessment feature", () => {
  assert.equal(existsSync(interviewPagePath), false);
});
