import assert from "node:assert/strict";
import test from "node:test";

import { buildCandidateNotes } from "@/lib/candidate-notes";

test("buildCandidateNotes merges saved notes and stage notes into one thread", () => {
  const result = buildCandidateNotes({
    interviewNotes: "Strong communicator with clear role fit.",
    ziaFeedback: "Introduction call was concise and positive.",
    auditFeedback: "Audit output was structured and practical.",
    stageHistory: [
      {
        changedBy: "bhanu@hiringhq.agency",
        createdAt: new Date("2026-03-01T10:00:00.000Z"),
        reason: "Approved",
        toStage: "zia_call",
      },
      {
        changedBy: "shweta@hiringhq.agency",
        createdAt: new Date("2026-03-02T10:00:00.000Z"),
        reason: "Strong communicator with clear role fit.",
        toStage: "zia_call",
      },
      {
        changedBy: "shweta@hiringhq.agency",
        createdAt: new Date("2026-03-03T10:00:00.000Z"),
        reason: "Candidate asked clear product questions during the call.",
        toStage: "zia_call",
      },
    ],
  });

  assert.equal(result.threadItems.length, 4);

  const aiReviewNote = result.threadItems.find(
    (note) => note.body === "Strong communicator with clear role fit.",
  );
  assert.ok(aiReviewNote);
  assert.equal(aiReviewNote.title, "AI review note");
  assert.equal(aiReviewNote.context, "By shweta@hiringhq.agency");
  assert.equal(
    aiReviewNote.createdAt?.toISOString(),
    "2026-03-02T10:00:00.000Z",
  );

  const stageNote = result.threadItems.find(
    (note) =>
      note.body === "Candidate asked clear product questions during the call.",
  );
  assert.ok(stageNote);
  assert.equal(stageNote.title, "Introduction Call note");
  assert.equal(stageNote.context, "By shweta@hiringhq.agency");
});
