import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const statusPagePath = path.join(process.cwd(), "src/app/status/[token]/page.tsx");

test("public status page resolves token records through the shared helper", () => {
  const source = readFileSync(statusPagePath, "utf8");

  assert.match(source, /getPublicStatusRecordByToken/);
  assert.match(source, /buildCandidatePublicStatus/);
  assert.match(source, /notFound\(\)/);
  assert.match(source, /record\.state\.state === "revoked"/);
});

test("public status page keeps the layout to the required five sections", () => {
  const source = readFileSync(statusPagePath, "utf8");

  assert.match(source, /Track your progress/);
  assert.match(source, /Next step/);
  assert.match(source, /History/);
  assert.match(source, /Help/);
  assert.match(source, /What happened so far/);
});
