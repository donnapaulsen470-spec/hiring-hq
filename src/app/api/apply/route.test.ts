import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const applyRoutePath = path.join(process.cwd(), "src/app/api/apply/route.ts");
const publicStatusPath = path.join(process.cwd(), "src/lib/public-status.ts");

test("apply route issues a short-lived HttpOnly public status cookie on success", () => {
  const routeSource = readFileSync(applyRoutePath, "utf8");
  const helperSource = readFileSync(publicStatusPath, "utf8");

  assert.match(routeSource, /ensurePublicStatusToken\(/);
  assert.match(routeSource, /buildPublicStatusTokenCookie\(/);
  assert.match(routeSource, /response\.cookies\.set\(buildPublicStatusTokenCookie/);
  assert.match(helperSource, /httpOnly:\s*true/);
  assert.match(helperSource, /sameSite:\s*["']lax["']/);
  assert.match(helperSource, /PUBLIC_STATUS_TOKEN_COOKIE_MAX_AGE_SECONDS\s*=\s*60\s*\*\s*60\s*\*\s*24/);
});

test("apply route keeps the status cookie on both create and merge paths", () => {
  const source = readFileSync(applyRoutePath, "utf8");

  assert.match(source, /redirectAfterPost\(request, "\/thank-you"\)/);
  assert.match(source, /response\.cookies\.set/);
  assert.match(source, /set\(.*publicStatusToken/si);
});

test("apply route removes the uploaded resume file if the database write fails", () => {
  const source = readFileSync(applyRoutePath, "utf8");

  assert.match(source, /await fs\.writeFile\(filePath, buffer\);/);
  assert.match(source, /await fs\.unlink\(filePath\)\.catch\(\(\) => \{\}\);/);
});
