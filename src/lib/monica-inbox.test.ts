import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { buildMonicaInboxPrompt, getMonicaInboxDraftState } from "@/lib/monica-inbox";

const candidateMessagesPath = path.join(process.cwd(), "src/lib/candidate-messages.ts");
const emailPath = path.join(process.cwd(), "src/lib/email.ts");
const candidatePagePath = path.join(process.cwd(), "src/app/pipeline/[id]/page.tsx");
const claimRoutePath = path.join(process.cwd(), "src/app/api/assistant/inbox/claim/route.ts");
const completeRoutePath = path.join(process.cwd(), "src/app/api/assistant/inbox/[id]/complete/route.ts");
const failRoutePath = path.join(process.cwd(), "src/app/api/assistant/inbox/[id]/fail/route.ts");

test("getMonicaInboxDraftState returns drafting when Monica is preparing the first reply", () => {
  const state = getMonicaInboxDraftState({
    hasDraft: false,
    jobs: [{ status: "pending", createdAt: new Date("2026-03-20T05:30:00.000Z") }],
  });

  assert.deepEqual(state, {
    status: "drafting",
    message: "Assistant is drafting a reply.",
  });
});

test("getMonicaInboxDraftState returns updating when Monica is revising an existing draft", () => {
  const state = getMonicaInboxDraftState({
    hasDraft: true,
    jobs: [{ status: "running", createdAt: new Date("2026-03-20T05:40:00.000Z") }],
  });

  assert.deepEqual(state, {
    status: "drafting",
    message: "Assistant is updating this draft.",
  });
});

test("getMonicaInboxDraftState returns failed when Monica could not draft a reply and no draft exists", () => {
  const state = getMonicaInboxDraftState({
    hasDraft: false,
    jobs: [{ status: "failed", createdAt: new Date("2026-03-20T05:50:00.000Z") }],
  });

  assert.deepEqual(state, {
    status: "failed",
    message: "Assistant could not draft a reply. You can reply manually.",
  });
});

test("buildMonicaInboxPrompt keeps Monica in draft-only mode", () => {
  const prompt = buildMonicaInboxPrompt({
    candidateName: "Harshith Bangera",
    stageLabel: "AI Interview",
    roleTitle: "Senior Media Buyer - Meta",
  });

  assert.match(prompt, /Draft a reply for the candidate/);
  assert.match(prompt, /Do not send the email/);
  assert.match(prompt, /Current stage:\s*AI Interview/);
  assert.match(prompt, /Target role:\s*Senior Media Buyer - Meta/);
});

test("candidate message ingestion queues Monica inbox jobs for inbound replies", () => {
  const source = readFileSync(candidateMessagesPath, "utf8");

  assert.match(source, /createOrRefreshMonicaInboxJob/);
});

test("manual candidate replies cancel any active Monica inbox drafting jobs", () => {
  const source = readFileSync(emailPath, "utf8");

  assert.match(source, /cancelActiveMonicaInboxJobs/);
});

test("candidate detail page surfaces Monica inbox drafting state", () => {
  const source = readFileSync(candidatePagePath, "utf8");

  assert.match(source, /getMonicaInboxDraftState/);
  assert.match(source, /inboxDraftState=\{inboxDraftState\}/);
});

test("Monica inbox API routes exist for claim, complete, and fail", () => {
  assert.equal(existsSync(claimRoutePath), true);
  assert.equal(existsSync(completeRoutePath), true);
  assert.equal(existsSync(failRoutePath), true);
});
