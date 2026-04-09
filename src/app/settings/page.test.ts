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

test("settings page uses neutral email labels for open source packaging", () => {
  const source = readFileSync(settingsPagePath, "utf8");

  assert.match(source, /Hiring Email Account/);
  assert.match(source, /Escalation Alert Email/);
  assert.doesNotMatch(source, /Monica Email Account/);
  assert.doesNotMatch(source, /Bhanu Alert Email/);
});
