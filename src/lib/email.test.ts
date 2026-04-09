import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import * as emailModule from "@/lib/email";

type GetThreadedHiringEmailSubject = (input: {
  currentSubject: string;
  existingThreadId: string | null;
  firstThreadSubject?: string | null;
}) => string;

type BuildGogSendArgs = (input: {
  account: string;
  toEmail: string;
  subject: string;
  bodyHtml: string;
  ccEmails?: string[];
  threadId?: string | null;
  replyToMessageId?: string | null;
}) => string[];

type GetManualCandidateReplySubject = (input: {
  draftSubject: string;
  existingThreadId: string | null;
  firstThreadSubject?: string | null;
}) => string;

function getThreadedHiringEmailSubject() {
  return (emailModule as { getThreadedHiringEmailSubject?: GetThreadedHiringEmailSubject }).getThreadedHiringEmailSubject;
}

function buildGogSendArgs() {
  return (emailModule as { buildGogSendArgs?: BuildGogSendArgs }).buildGogSendArgs;
}

function getManualCandidateReplySubject() {
  return (emailModule as { getManualCandidateReplySubject?: GetManualCandidateReplySubject }).getManualCandidateReplySubject;
}

function shouldAppendPublicStatusFooter() {
  return (emailModule as { shouldAppendPublicStatusFooter?: (templateKey: string) => boolean }).shouldAppendPublicStatusFooter;
}

function buildPublicStatusFooter() {
  return (emailModule as { buildPublicStatusFooter?: (publicStatusLink: string) => string }).buildPublicStatusFooter;
}

const emailSourcePath = path.join(process.cwd(), "src/lib/email.ts");
const defaultDataSourcePath = path.join(process.cwd(), "src/lib/default-data.ts");

test("getThreadedHiringEmailSubject uses the first logged subject for existing threads", () => {
  const subject = getThreadedHiringEmailSubject()?.({
    currentSubject: "NDA for Media Buyer at Hiring HQ",
    existingThreadId: "1898abc",
    firstThreadSubject: "Aman, We've Received Your Application",
  });

  assert.equal(subject, "Re: Aman, We've Received Your Application");
});

test("getThreadedHiringEmailSubject keeps the template subject when no thread exists", () => {
  const subject = getThreadedHiringEmailSubject()?.({
    currentSubject: "NDA for Media Buyer at Hiring HQ",
    existingThreadId: null,
  });

  assert.equal(subject, "NDA for Media Buyer at Hiring HQ");
});

test("buildGogSendArgs prefers reply-to-message-id over thread-id", () => {
  const args = buildGogSendArgs()?.({
    account: "hiring@example.com",
    toEmail: "harshith@h3b.in",
    subject: "Re: Harshith, We've Received Your Application",
    bodyHtml: "<p>Hi Harshith</p>",
    threadId: "19d04b801910a011",
    replyToMessageId: "19d05b78dc7fbe74",
  });

  assert.deepEqual(args, [
    "gmail",
    "send",
    "--account",
    "hiring@example.com",
    "--to",
    "harshith@h3b.in",
    "--subject",
    "Re: Harshith, We've Received Your Application",
    "--body-html",
    "<p>Hi Harshith</p>",
    "--json",
    "--reply-to-message-id",
    "19d05b78dc7fbe74",
  ]);
});

test("getManualCandidateReplySubject keeps the original thread subject when the draft subject drifts", () => {
  const subject = getManualCandidateReplySubject()?.({
    draftSubject: "Re: Harshith, We have Received Your Application",
    existingThreadId: "19d04b801910a011",
    firstThreadSubject: "Harshith, We've Received Your Application",
  });

  assert.equal(subject, "Re: Harshith, We've Received Your Application");
});

test("public status footer is appended for later candidate emails and skipped for rejections", () => {
  const appendFooter = shouldAppendPublicStatusFooter();
  const footer = buildPublicStatusFooter();

  assert.equal(appendFooter?.("ai_interview_invite"), true);
  assert.equal(appendFooter?.("founder_call_2_invite"), true);
  assert.equal(appendFooter?.("technical_review_update"), true);
  assert.equal(appendFooter?.("background_verification_request"), true);
  assert.equal(appendFooter?.("rejected_screening"), false);
  assert.equal(appendFooter?.("rejected_interview"), false);
  assert.match(footer?.("https://localhost:3001/status/test") ?? "", /Track your application status/);
});

test("email renderer exposes publicStatusLink and the default application received template includes it", () => {
  const emailSource = readFileSync(emailSourcePath, "utf8");
  const defaultDataSource = readFileSync(defaultDataSourcePath, "utf8");

  assert.match(emailSource, /publicStatusLink/);
  assert.match(emailSource, /PUBLIC_STATUS_LINK_FOOTER_TEMPLATE_KEYS/);
  assert.match(defaultDataSource, /templateKey: "application_received"/);
  assert.match(defaultDataSource, /\{\{publicStatusLink\}\}/);
  assert.match(defaultDataSource, /publicStatusLink/);
});

test("manual reply failures are written to EmailLog before the error is rethrown", () => {
  const source = readFileSync(emailSourcePath, "utf8");

  assert.match(source, /templateKey:\s*"manual_reply"/);
  assert.match(source, /status:\s*"failed"/);
  assert.match(source, /errorMessage:\s*error instanceof Error \? error\.message : "Reply send failed"/);
  assert.match(source, /throw error;/);
});
