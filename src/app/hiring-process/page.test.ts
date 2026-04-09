import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const pagePath = path.join(process.cwd(), "src/app/hiring-process/page.tsx");

test("hiring process page exists and renders the onboarding playbook", () => {
  assert.equal(existsSync(pagePath), true);

  const source = readFileSync(pagePath, "utf8");

  assert.match(source, /requireSession/);
  assert.match(source, /How the reference hiring system works/);
  assert.match(source, /Hiring flow at a glance/);
  assert.match(source, /Automated by the system/);
  assert.match(source, /Handled manually by the team/);
  assert.match(source, /The system never makes a hiring decision/);
  assert.doesNotMatch(source, /Note from Bhanu/);
});
