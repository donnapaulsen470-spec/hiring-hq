import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const resendRoutePath = path.join(process.cwd(), "src/app/api/candidates/[id]/public-status/resend/route.ts");

test("public status resend route issues the current status link from the shared helper", () => {
  const source = readFileSync(resendRoutePath, "utf8");

  assert.match(source, /getSessionUser/);
  assert.match(source, /assertSameOrigin/);
  assert.match(source, /ensurePublicStatusToken/);
  assert.match(source, /renderHiringEmail\(["']public_status_link["']/);
  assert.match(source, /sendRenderedHiringEmail/);
});
