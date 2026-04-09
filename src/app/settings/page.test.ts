import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const settingsPagePath = path.join(process.cwd(), "src/app/settings/page.tsx");

test("settings page no longer exposes assessment runtime guidance", () => {
  const source = readFileSync(settingsPagePath, "utf8");

  assert.doesNotMatch(source, /AI Interview Runtime/i);
  assert.doesNotMatch(source, /assessment-worker/);
  assert.doesNotMatch(source, /worker:assessment-interviews/);
  assert.doesNotMatch(source, /Velox migration/i);
});
