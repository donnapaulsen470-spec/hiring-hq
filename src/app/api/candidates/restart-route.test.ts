import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

const source = readFileSync(
  path.join(process.cwd(), "src/app/api/candidates/[id]/restart/route.ts"),
  "utf8",
);

test("restart route validates eligibility with restart count", () => {
  assert.match(source, /canRestartAiInterviewExpiryCandidate/);
  assert.match(source, /previousRestartCount/);
  assert.match(source, /_count/);
});

test("restart route uses the restart-specific email template instead of generic invite", () => {
  assert.match(source, /ai_interview_restart_invite/);
  assert.doesNotMatch(source, /queueEmail\("ai_interview_invite"/);
});

test("restart route cancels pending expired emails before sending new invite", () => {
  assert.match(source, /cancelPendingEmailsByTemplate/);
  assert.match(source, /ai_interview_expired/);
});

test("restart route sends Slack notification on restart", () => {
  assert.match(source, /sendSlackMessage/);
  assert.match(source, /reopened to AI interview/);
});

test("restart route validates interview link before queueing email", () => {
  assert.match(source, /interviewLink\?\.trim\(\)/);
  assert.match(source, /interview link is missing/);
});

test("restart route extracts only the pathname from the referer header", () => {
  assert.match(source, /safeRedirectPath/);
  assert.match(source, /url\.pathname/);
});

test("restart route URL-encodes error messages in redirects", () => {
  assert.match(source, /encodeURIComponent/);
});

test("restart route requires authentication", () => {
  assert.match(source, /getSessionUser/);
});

test("restart route uses a transaction for the candidate update and stage history", () => {
  assert.match(source, /\$transaction/);
  assert.match(source, /stageHistory\.create/);
});
