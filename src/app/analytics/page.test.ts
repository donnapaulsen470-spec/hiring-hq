import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const analyticsPagePath = path.join(process.cwd(), "src/app/analytics/page.tsx");
const proxyPath = path.join(process.cwd(), "src/proxy.ts");

test("analytics page renders the compact decision view", () => {
  assert.equal(existsSync(analyticsPagePath), true);

  const source = readFileSync(analyticsPagePath, "utf8");

  assert.match(source, /getSessionUser/);
  assert.match(source, /Local Preview/);
  assert.match(source, /key: "7d"|label: "7d"/);
  assert.match(source, /label: "14d"/);
  assert.match(source, /label: "30d"/);
  assert.match(source, /label: "Maximum"/);
  assert.match(source, /Hiring pipeline overview/);
  assert.match(source, /Status strip/);
  assert.match(source, /Operating signals/);
  assert.match(source, /Source effectiveness/);
  assert.match(source, /Funnel conversion/);
  assert.match(source, /Candidate quality/);
  assert.match(source, /AI interview runtime/);
  assert.doesNotMatch(source, /Apply range/);
  assert.doesNotMatch(source, /type="date"/);
  assert.doesNotMatch(source, /What needs attention first/);
  assert.doesNotMatch(source, /Hiring analytics in one simple view/);
  assert.doesNotMatch(source, /method="post"/);
  assert.doesNotMatch(source, /action="\/api\//);
});

test("analytics route is protected by proxy middleware", () => {
  const source = readFileSync(proxyPath, "utf8");

  assert.match(source, /"\/analytics"/);
  assert.match(source, /"\/analytics\/:path\*"/);
  assert.match(source, /isLocalAnalyticsPreview/);
});
