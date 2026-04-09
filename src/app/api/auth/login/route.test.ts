import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const loginRoutePath = path.join(process.cwd(), "src/app/api/auth/login/route.ts");
const setPasswordRoutePath = path.join(process.cwd(), "src/app/api/auth/set-password/route.ts");
const authPath = path.join(process.cwd(), "src/lib/auth.ts");

test("login route redirects back to the current request origin instead of APP_URL", () => {
  const source = readFileSync(loginRoutePath, "utf8");

  assert.match(source, /from ["']@\/lib\/request-security["']/);
  assert.match(source, /getRequestOrigin/);
  assert.match(source, /new URL\(to, getRequestOrigin\(request\)\)/);
  assert.doesNotMatch(source, /new URL\(to, process\.env\.APP_URL \|\| request\.url\)/);
});

test("auth routes preserve password whitespace and reuse the shared session max age", () => {
  const loginSource = readFileSync(loginRoutePath, "utf8");
  const setPasswordSource = readFileSync(setPasswordRoutePath, "utf8");
  const authSource = readFileSync(authPath, "utf8");

  assert.match(loginSource, /password = body\.password \?\? "";/);
  assert.match(loginSource, /password = String\(formData\.get\("password"\) \?\? ""\);/);
  assert.doesNotMatch(loginSource, /password = body\.password\?\.trim\(\) \?\? "";/);
  assert.doesNotMatch(loginSource, /password = String\(formData\.get\("password"\) \?\? ""\)\.trim\(\);/);
  assert.match(setPasswordSource, /const password = String\(formData\.get\("password"\) \?\? ""\);/);
  assert.match(setPasswordSource, /const confirmPassword = String\(formData\.get\("confirmPassword"\) \?\? ""\);/);
  assert.doesNotMatch(setPasswordSource, /const password = String\(formData\.get\("password"\) \?\? ""\)\.trim\(\);/);
  assert.doesNotMatch(setPasswordSource, /const confirmPassword = String\(formData\.get\("confirmPassword"\) \?\? ""\)\.trim\(\);/);
  assert.match(authSource, /setExpirationTime\(`\$\{SESSION_MAX_AGE_SECONDS\}s`\)/);
  assert.doesNotMatch(authSource, /setExpirationTime\("24h"\)/);
});
