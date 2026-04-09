import assert from "node:assert/strict";
import test from "node:test";

import { extractVeloxMailboxHints, shouldRunVeloxMailboxRecovery } from "@/lib/velox-mailbox";

test("extractVeloxMailboxHints pulls candidate names from Velox report subjects", () => {
  const stdout = JSON.stringify({
    nextPageToken: "token",
    threads: [
      {
        id: "1",
        date: "2026-03-19 16:32",
        from: "\"Veloxhire.ai\" <noreply@veloxhire.ai>",
        subject: "Invitation to View Harshith Bangera's Report",
      },
      {
        id: "2",
        date: "2026-03-19 13:32",
        from: "\"Veloxhire.ai\" <noreply@veloxhire.ai>",
        subject: "Invitation to View Kanishk Harlalka’s Report",
      },
    ],
  });

  assert.deepEqual(extractVeloxMailboxHints(stdout), {
    scannedThreadCount: 2,
    candidateEmails: [],
    candidateNames: ["Harshith Bangera", "Kanishk Harlalka"],
  });
});

test("extractVeloxMailboxHints ignores sender emails from Velox mailbox search results", () => {
  const stdout = JSON.stringify({
    threads: [
      {
        id: "1",
        from: "\"Veloxhire.ai\" <noreply@veloxhire.ai>",
        subject: "Invitation to View Harshith Bangera's Report",
      },
    ],
  });

  assert.deepEqual(extractVeloxMailboxHints(stdout).candidateEmails, []);
});

test("extractVeloxMailboxHints keeps candidate emails when the search payload includes them in message fields", () => {
  const stdout = JSON.stringify({
    threads: [
      {
        id: "1",
        from: "\"Veloxhire.ai\" <noreply@veloxhire.ai>",
        subject: "Invitation to View Harshith Bangera's Report",
        snippet: "Candidate email harshith@h3b.in has completed the assessment.",
      },
    ],
  });

  assert.deepEqual(extractVeloxMailboxHints(stdout), {
    scannedThreadCount: 1,
    candidateEmails: ["harshith@h3b.in"],
    candidateNames: ["Harshith Bangera"],
  });
});

test("shouldRunVeloxMailboxRecovery only stays on while legacy AI interview candidates still exist", () => {
  assert.equal(shouldRunVeloxMailboxRecovery({ activeLegacyAiInterviewCandidates: 0 }), false);
  assert.equal(shouldRunVeloxMailboxRecovery({ activeLegacyAiInterviewCandidates: 3 }), true);
});
