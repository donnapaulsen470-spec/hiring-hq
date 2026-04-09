import assert from "node:assert/strict";
import test from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CandidateConversationWorkspace } from "@/components/hiring/candidate-conversation-workspace";

function renderWorkspace(
  overrides: Partial<Parameters<typeof CandidateConversationWorkspace>[0]> = {},
) {
  return renderToStaticMarkup(
    createElement(CandidateConversationWorkspace, {
      candidateId: "candidate-123",
      emailThreadId: "thread-123",
      latestConversationMessage: {
        id: "message-1",
        direction: "inbound",
        subject: "Re: Interview availability",
        occurredAt: new Date("2026-04-02T10:30:00.000Z"),
        bodyText: "I can do Tuesday afternoon.",
        snippet: null,
        attachments: [],
      },
      previousConversationMessages: [
        {
          id: "message-0",
          direction: "inbound",
          subject: "Earlier candidate response",
          occurredAt: new Date("2026-04-01T14:30:00.000Z"),
          bodyText: "Sharing my availability here.",
          snippet: null,
          attachments: [],
        },
        {
          id: "message-outbound",
          direction: "outbound",
          subject: "Interview availability",
          occurredAt: new Date("2026-04-01T10:30:00.000Z"),
          bodyText: "Can you share a suitable slot?",
          snippet: null,
          attachments: [],
        },
      ],
      latestDraft: {
        subject: "Re: Interview availability",
        bodyText: "Tuesday afternoon works for us too.",
      },
      inboxDraftState: {
        status: "idle",
        message: null,
      },
      sentNow: false,
      ...overrides,
    }),
  );
}

test("candidate conversation workspace shows reply mode when conversation context exists", () => {
  const markup = renderWorkspace();

  assert.match(markup, /<details/);
  assert.match(markup, /<summary/);
  assert.match(markup, /Conversation Workspace/);
  assert.match(markup, /Linked reply thread/);
  assert.match(markup, /Latest candidate email/);
  assert.match(markup, /I can do Tuesday afternoon\./);
  assert.match(markup, /Reply/);
  assert.match(markup, /Editable reply draft/);
  assert.match(
    markup,
    /Edit the draft below if needed, then send it to the candidate\./,
  );
  assert.match(markup, /Send Reply/);
  assert.match(markup, /Earlier candidate response/);
  assert.doesNotMatch(markup, /Can you share a suitable slot\?/);
});

test("candidate conversation workspace shows outbound mode when no thread is linked yet", () => {
  const markup = renderWorkspace({
    emailThreadId: null,
    latestConversationMessage: null,
    previousConversationMessages: [],
    latestDraft: null,
  });

  assert.match(markup, /<details/);
  assert.match(markup, /<summary/);
  assert.match(markup, /Conversation status: No linked conversation yet/);
  assert.match(markup, /No linked email conversation yet\./);
  assert.match(
    markup,
    /Once a candidate email is tracked, the latest inbound message will show up here\./,
  );
  assert.match(markup, /Outbound message/);
  assert.match(markup, /Editable outbound draft/);
  assert.match(markup, /Draft a new outbound message to the candidate\./);
  assert.match(markup, /Send Message/);
  assert.doesNotMatch(markup, /Latest thread email/);
  assert.doesNotMatch(markup, /Send Reply/);
});
