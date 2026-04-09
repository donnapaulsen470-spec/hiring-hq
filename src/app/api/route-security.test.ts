import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const notesRoutePath = path.join(process.cwd(), "src/app/api/candidates/[id]/notes/route.ts");
const scoreRoutePath = path.join(process.cwd(), "src/app/api/candidates/[id]/score/route.ts");
const calendarRoutePath = path.join(process.cwd(), "src/app/api/calendar/route.ts");

test("candidate notes route requires same-origin requests", () => {
  const source = readFileSync(notesRoutePath, "utf8");

  assert.match(source, /assertSameOrigin/);
  assert.match(source, /const originError = assertSameOrigin\(request\);/);
  assert.match(source, /if \(originError\) \{\s*return originError;\s*\}/s);
});

test("candidate score route requires same-origin requests", () => {
  const source = readFileSync(scoreRoutePath, "utf8");

  assert.match(source, /assertSameOrigin/);
  assert.match(source, /const originError = assertSameOrigin\(request\);/);
  assert.match(source, /if \(originError\) \{\s*return originError;\s*\}/s);
});

test("calendar booking route requires same-origin requests before reading the payload", () => {
  const source = readFileSync(calendarRoutePath, "utf8");

  const originCheckIndex = source.indexOf("const originError = assertSameOrigin(req);");
  const jsonBodyIndex = source.indexOf("const body = await req.json();");

  assert.match(source, /assertSameOrigin/);
  assert.notEqual(originCheckIndex, -1);
  assert.notEqual(jsonBodyIndex, -1);
  assert.equal(originCheckIndex < jsonBodyIndex, true);
});
