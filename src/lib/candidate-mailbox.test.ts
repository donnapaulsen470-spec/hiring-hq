import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  extractCandidateMailboxMessages,
  extractCandidateMailboxThreadIds,
  recoverCandidateMailboxMessages,
} from "@/lib/candidate-mailbox";

const candidateMailboxPath = path.join(process.cwd(), "src/lib/candidate-mailbox.ts");

function encodeBase64Url(value: string) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

test("extractCandidateMailboxThreadIds keeps only tracked thread ids", () => {
  const stdout = JSON.stringify({
    threads: [
      { id: "thread-a", subject: "Candidate reply A" },
      { id: "thread-b", subject: "Candidate reply B" },
      { id: "thread-c", subject: "Candidate reply C" },
    ],
  });

  assert.deepEqual(extractCandidateMailboxThreadIds(stdout, new Set(["thread-b", "thread-c", "thread-x"])), {
    scannedThreadCount: 3,
    matchedThreadIds: ["thread-b", "thread-c"],
  });
});

test("extractCandidateMailboxMessages parses inbound and outbound thread messages", () => {
  const stdout = JSON.stringify({
    downloaded: true,
    thread: {
      id: "thread-rajesh",
      messages: [
        {
          id: "outbound-1",
          threadId: "thread-rajesh",
          internalDate: "1773946800000",
          snippet: "Hi Rajesh, we've received your application.",
          payload: {
            headers: [
              { name: "From", value: "Monica <hiring@example.com>" },
              { name: "To", value: "Rajesh <rajesh@example.com>" },
              { name: "Subject", value: "Rajesh, We've Received Your Application" },
            ],
            parts: [
              {
                mimeType: "text/plain",
                body: {
                  data: encodeBase64Url("Hi Rajesh,\n\nWe've received your application."),
                },
              },
            ],
          },
        },
        {
          id: "inbound-1",
          threadId: "thread-rajesh",
          internalDate: "1773947100000",
          snippet: "Thanks Monica. Happy to continue.",
          payload: {
            headers: [
              { name: "From", value: "Rajesh <rajesh@example.com>" },
              { name: "To", value: "Monica <hiring@example.com>" },
              { name: "Subject", value: "Re: Rajesh, We've Received Your Application" },
            ],
            parts: [
              {
                mimeType: "text/plain",
                body: {
                  data: encodeBase64Url("Thanks Monica.\nHappy to continue."),
                },
              },
              {
                filename: "audit.pdf",
                mimeType: "application/pdf",
                body: {
                  attachmentId: "att-1",
                  size: 2048,
                },
              },
            ],
          },
        },
      ],
    },
  });

  const messages = extractCandidateMailboxMessages({
    stdout,
    accountEmail: "hiring@example.com",
  });

  assert.equal(messages.length, 2);
  assert.deepEqual(
    messages.map((message) => ({
      messageId: message.messageId,
      threadId: message.threadId,
      direction: message.direction,
      fromEmail: message.fromEmail,
      toEmail: message.toEmail,
      candidateEmail: message.candidateEmail,
      subject: message.subject,
      snippet: message.snippet,
      bodyText: message.bodyText,
      attachments: message.attachments?.map((attachment) => ({
        attachmentId: attachment.attachmentId,
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        sizeBytes: attachment.sizeBytes,
      })) ?? [],
    })),
    [
      {
        messageId: "outbound-1",
        threadId: "thread-rajesh",
        direction: "outbound",
        fromEmail: "hiring@example.com",
        toEmail: "rajesh@example.com",
        candidateEmail: "rajesh@example.com",
        subject: "Rajesh, We've Received Your Application",
        snippet: "Hi Rajesh, we've received your application.",
        bodyText: "Hi Rajesh,\n\nWe've received your application.",
        attachments: [],
      },
      {
        messageId: "inbound-1",
        threadId: "thread-rajesh",
        direction: "inbound",
        fromEmail: "rajesh@example.com",
        toEmail: "hiring@example.com",
        candidateEmail: "rajesh@example.com",
        subject: "Re: Rajesh, We've Received Your Application",
        snippet: "Thanks Monica. Happy to continue.",
        bodyText: "Thanks Monica.\nHappy to continue.",
        attachments: [
          {
            attachmentId: "att-1",
            filename: "audit.pdf",
            mimeType: "application/pdf",
            sizeBytes: 2048,
          },
        ],
      },
    ],
  );
});

test("recoverCandidateMailboxMessages loads only matching threads and forwards parsed messages for ingestion", async () => {
  const searchStdout = JSON.stringify({
    threads: [
      { id: "thread-rajesh", subject: "Candidate reply" },
      { id: "thread-other", subject: "Unrelated thread" },
    ],
  });

  const loadedThreadIds: string[] = [];
  const ingestedBatches: Array<Array<{ messageId: string; threadId: string }>> = [];

  const result = await recoverCandidateMailboxMessages({
    accountEmail: "hiring@example.com",
    knownThreadIds: new Set(["thread-rajesh"]),
    searchStdout,
    loadThread: async (threadId) => {
      loadedThreadIds.push(threadId);
      return JSON.stringify({
        id: threadId,
        messages: [
          {
            id: "inbound-1",
            threadId,
            internalDate: "1773947100000",
            snippet: "Thanks Monica. Happy to continue.",
            payload: {
              headers: [
                { name: "From", value: "Rajesh <rajesh@example.com>" },
                { name: "To", value: "Monica <hiring@example.com>" },
                { name: "Subject", value: "Re: Rajesh, We've Received Your Application" },
              ],
              parts: [
                {
                  mimeType: "text/plain",
                  body: {
                    data: encodeBase64Url("Thanks Monica.\nHappy to continue."),
                  },
                },
              ],
            },
          },
        ],
      });
    },
    ingestMessages: async (messages) => {
      ingestedBatches.push(messages.map((message) => ({ messageId: message.messageId, threadId: message.threadId })));
      return {
        ingested: messages.length,
        skipped: 0,
        unresolved: [],
      };
    },
  });

  assert.deepEqual(loadedThreadIds, ["thread-rajesh"]);
  assert.deepEqual(ingestedBatches, [[{ messageId: "inbound-1", threadId: "thread-rajesh" }]]);
  assert.deepEqual(result, {
    scannedThreadCount: 2,
    matchedThreadCount: 1,
    loadedThreadCount: 1,
    ingested: 1,
    skipped: 0,
    unresolved: [],
  });
});

test("candidate mailbox refuses to run without an explicit keyring password", () => {
  const source = readFileSync(candidateMailboxPath, "utf8");

  assert.match(source, /const keyringPassword = process\.env\.GOG_KEYRING_PASSWORD\?\.trim\(\);/);
  assert.match(source, /throw new Error\("GOG_KEYRING_PASSWORD is missing"\);/);
  assert.doesNotMatch(source, /ba-gog-2026/);
});
