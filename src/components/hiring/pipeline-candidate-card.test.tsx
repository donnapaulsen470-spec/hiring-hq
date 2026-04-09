import assert from "node:assert/strict";
import test from "node:test";

import { renderToStaticMarkup } from "react-dom/server";

import { PipelineCandidateCard } from "@/components/hiring/pipeline-candidate-card";

test("does not render candidate email in the kanban card", () => {
  const markup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-123",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "ai_interview",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel={null}
      isAdmin
    />,
  );

  assert.match(markup, /Bhanu Reddy/);
  assert.doesNotMatch(markup, /bhanu@example\.com/);
});

test("does not render bulk-selection controls in the kanban card", () => {
  const markup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-123",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "ai_interview",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel={null}
      isAdmin
    />,
  );

  assert.doesNotMatch(markup, /name="candidateIds"/);
  assert.doesNotMatch(markup, /form="bulk-form"/);
  assert.doesNotMatch(markup, /action="\/api\/candidates\/bulk"/);
  assert.match(markup, /action="\/api\/candidates\/candidate-123\/stage"/);
  assert.match(markup, /name="action" value="queue_email"/);
});

test("renders the compact card with an age pill and bottom score chip", () => {
  const markup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-123",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "ai_interview",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel={null}
      isAdmin
    />,
  );

  assert.match(markup, /data-card-age="1"/);
  assert.match(markup, /data-card-score-chip="1"/);
  assert.match(markup, /data-card-meta-row="1"/);
  assert.match(markup, /data-card-actions="1"/);
  assert.doesNotMatch(markup, /data-card-metric="age"/);
  assert.doesNotMatch(markup, /data-card-metric="score"/);
});

test("renders an explicit sibling application label instead of the duplicate badge", () => {
  const markup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-123",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "ai_interview",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel="Also: Jr Meta +1"
      isAdmin
    />,
  );

  assert.match(markup, /Also: Jr Meta \+1/);
  assert.doesNotMatch(markup, /Already applied ×/);
});

test("renders quick approve only for deterministic board stages", () => {
  const appliedMarkup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-apply",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "applied",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel={null}
      isAdmin={false}
    />,
  );

  const founderReviewMarkup = renderToStaticMarkup(
    <PipelineCandidateCard
      candidate={{
        id: "candidate-review",
        firstName: "Bhanu",
        lastName: "Reddy",
        email: "bhanu@example.com",
        platform: "meta",
        level: "junior",
        stage: "founder_review",
        stageUpdatedAt: new Date("2026-03-17T10:00:00.000Z"),
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        monicaScore: 82,
        role: { title: "Junior Media Buyer - Meta" },
      }}
      siblingApplicationLabel={null}
      isAdmin={false}
    />,
  );

  assert.match(appliedMarkup, /name="action" value="approve"/);
  assert.doesNotMatch(founderReviewMarkup, /name="action" value="approve"/);
});
