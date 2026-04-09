import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const healthRoutePath = path.join(process.cwd(), "src/app/api/health/route.ts");
const oldAssistantApiPath = path.join(process.cwd(), "src/app/api/monica");
const assistantApiPath = path.join(process.cwd(), "src/app/api/assistant");
const previewRoutePath = path.join(process.cwd(), "src/app/api/email-queue/preview/route.ts");
const attachmentRoutePath = path.join(
  process.cwd(),
  "src/app/api/candidates/[id]/email-attachments/[attachmentId]/route.ts",
);
const publicCallRoutePath = path.join(process.cwd(), "src/app/api/public-call/route.ts");
const rateLimitPath = path.join(process.cwd(), "src/lib/rate-limit.ts");
const candidateStageRoutePath = path.join(process.cwd(), "src/app/api/candidates/[id]/stage/route.ts");
const pipelinePagePath = path.join(process.cwd(), "src/app/pipeline/page.tsx");
const pipelineDetailPagePath = path.join(process.cwd(), "src/app/pipeline/[id]/page.tsx");

test("health route only exposes detailed checks to authenticated assistant agent requests", () => {
  const source = readFileSync(healthRoutePath, "utf8");

  assert.match(source, /verifyAssistantAgentRequest/);
  assert.match(source, /if \(!assistantAuth\.ok\) \{/);
  assert.match(
    source,
    /if \(!assistantAuth\.ok\) \{\s*return NextResponse\.json\(\s*\{\s*ok,\s*service:\s*"ba-hiring-hq",\s*\},\s*\{ status: ok \? 200 : 503 \},\s*\);\s*\}/s,
  );
  assert.match(
    source,
    /return NextResponse\.json\(\s*\{\s*ok,\s*service:\s*"ba-hiring-hq",\s*checks,\s*issues,\s*\},\s*\{ status: ok \? 200 : 503 \},\s*\);/s,
  );
});

test("assistant agent routes live under a neutral public namespace", () => {
  assert.equal(existsSync(assistantApiPath), true);
  assert.equal(existsSync(oldAssistantApiPath), false);
});

test("email preview route sets a restrictive HTML preview CSP", () => {
  const source = readFileSync(previewRoutePath, "utf8");

  assert.match(source, /Content-Security-Policy/);
  assert.match(source, /default-src 'none'; style-src 'unsafe-inline'; img-src data: https:/);
});

test("email attachment route downgrades unknown MIME types to octet-stream", () => {
  const source = readFileSync(attachmentRoutePath, "utf8");

  assert.match(source, /SAFE_ATTACHMENT_MIME_TYPES/);
  assert.match(source, /application\/pdf/);
  assert.match(source, /return SAFE_ATTACHMENT_MIME_TYPES\.has\(normalized\) \? normalized : "application\/octet-stream";/);
});

test("public call route logs server errors and returns generic client messages", () => {
  const source = readFileSync(publicCallRoutePath, "utf8");

  assert.match(
    source,
    /catch \(error\) \{\s*console\.error\("\[public-call:get\]", error\);\s*return NextResponse\.json\(\s*\{ error: "Unable to load scheduling slots\." \},/s,
  );
  assert.match(
    source,
    /catch \(error\) \{\s*console\.error\("\[public-call:post\]", error\);\s*return NextResponse\.json\(\s*\{ error: "Unable to book this slot right now\." \},/s,
  );
});

test("rate limiter trusts the rightmost forwarded IP", () => {
  const source = readFileSync(rateLimitPath, "utf8");

  assert.match(source, /const forwardedChain = forwarded/);
  assert.match(source, /return forwardedChain\[forwardedChain\.length - 1\] \|\| "unknown";/);
});

test("candidate stage route redirects with safe error codes instead of raw exception messages", () => {
  const routeSource = readFileSync(candidateStageRoutePath, "utf8");
  const pipelineSource = readFileSync(pipelinePagePath, "utf8");
  const detailSource = readFileSync(pipelineDetailPagePath, "utf8");

  assert.match(routeSource, /console\.error\("\[candidate-stage\]"/);
  assert.match(routeSource, /url\.searchParams\.set\("error", getStageRouteErrorCode\(error\)\);/);
  assert.match(pipelineSource, /getStageRouteErrorMessage\(params\.error\) \?\? decodeURIComponent\(params\.error\)/);
  assert.match(detailSource, /getStageRouteErrorMessage\(query\.error\) \?\? decodeURIComponent\(query\.error\)/);
});
