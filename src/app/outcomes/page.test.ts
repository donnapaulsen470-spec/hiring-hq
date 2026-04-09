import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const outcomesPagePath = path.join(process.cwd(), "src/app/outcomes/page.tsx");

test("outcomes page exposes platform, role, and reason filters", () => {
  const source = readFileSync(outcomesPagePath, "utf8");

  assert.match(source, /name="platform"/);
  assert.match(source, /name="roleId"/);
  assert.match(source, /name="reason"/);
  assert.match(source, /All platforms/);
  assert.match(source, /All roles/);
  assert.match(source, /Unassigned/);
  assert.match(source, /<select name="reason"/);
  assert.match(source, /All reasons/);
});

test("outcomes tabs preserve the active filters in their links", () => {
  const source = readFileSync(outcomesPagePath, "utf8");

  assert.match(source, /buildOutcomeHref\(\{\s*status: tab\.id,[\s\S]*platform,[\s\S]*roleId,[\s\S]*reason,[\s\S]*\}\)/);
});

test("outcomes page shows a restart action for ai interview expiry rejections", () => {
  const source = readFileSync(outcomesPagePath, "utf8");

  // RestartButton component encapsulates the "Restart process" label text
  assert.match(source, /<RestartButton/);
  assert.match(source, /canRestartAiInterviewExpiryCandidate/);
  assert.match(source, /\/api\/candidates\/\$\{candidate\.id\}\/restart/);
});
