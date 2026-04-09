import assert from "node:assert/strict";
import test from "node:test";

import { buildDraftMessages } from "@/lib/monica-inbox-worker";

type ThreadMessage = {
  direction: string;
  fromEmail: string;
  subject: string | null;
  bodyText: string | null;
  occurredAt: string;
};

test("buildDraftMessages constructs system and user messages from prompt + thread", () => {
  const thread: ThreadMessage[] = [
    {
      direction: "inbound",
      fromEmail: "candidate@example.com",
      subject: "Interview question",
      bodyText: "When is the next step?",
      occurredAt: "2026-03-20T10:00:00.000Z",
    },
  ];

  const messages = buildDraftMessages({
    prompt: "You are Monica.",
    thread,
  });

  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, "system");
  assert.equal(messages[0].content, "You are Monica.");
  assert.equal(messages[1].role, "user");
  assert.match(messages[1].content, /candidate@example\.com/);
  assert.match(messages[1].content, /When is the next step\?/);
  assert.match(messages[1].content, /Draft a reply as JSON/);
});

test("buildDraftMessages handles empty thread", () => {
  const messages = buildDraftMessages({
    prompt: "You are Monica.",
    thread: [],
  });

  assert.equal(messages.length, 2);
  assert.equal(messages[1].role, "user");
  assert.match(messages[1].content, /No prior messages/);
  assert.match(messages[1].content, /Draft a reply as JSON/);
});

test("buildDraftMessages includes existing draft when provided", () => {
  const thread: ThreadMessage[] = [
    {
      direction: "inbound",
      fromEmail: "candidate@example.com",
      subject: "Hi",
      bodyText: "Hello",
      occurredAt: "2026-03-20T10:00:00.000Z",
    },
  ];

  const messages = buildDraftMessages({
    prompt: "You are Monica.",
    thread,
    existingDraft: { subject: "Re: Hi", bodyText: "Thanks for reaching out." },
  });

  assert.equal(messages.length, 2);
  assert.match(messages[1].content, /Re: Hi/);
  assert.match(messages[1].content, /Thanks for reaching out\./);
});
