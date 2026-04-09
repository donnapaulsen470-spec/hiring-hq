import assert from "node:assert/strict";
import test from "node:test";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CandidateDetailActionPanel } from "@/components/hiring/candidate-detail-action-panel";

function renderPanel(overrides: Partial<Parameters<typeof CandidateDetailActionPanel>[0]> = {}) {
  return renderToStaticMarkup(
    createElement(CandidateDetailActionPanel, {
      stageBadgeLabel: "Introduction Review",
      currentStageLabel: "Introduction Review",
      nextStageLabel: "NDA",
      stageActionUrl: "/api/candidates/candidate-123/stage",
      deleteActionUrl: "/api/candidates/candidate-123/delete",
      approveFormId: "approve-candidate-123",
      rejectFormId: "reject-candidate-123",
      moveFormId: "move-candidate-123",
      deleteFormId: "delete-candidate-123",
      approveButtonLabel: "Approve to NDA",
      approveButtonTitle: "Approve candidate",
      canApprove: true,
      stageOptions: ["nda_audit"],
      rejectionReason: "Not a fit",
      moveReason: "Manual stage change",
      userCanDelete: true,
      ...overrides,
    }),
  );
}

test("candidate detail action panel gives the primary action stronger framing than secondary actions", () => {
  const markup = renderPanel();

  assert.match(markup, /Primary action/);
  assert.match(markup, /Approve to NDA/);
  assert.match(markup, /Reject/);
  assert.match(markup, /Manual override/);
});

test("candidate detail action panel separates the danger zone from the manual override controls", () => {
  const markup = renderPanel({ defaultOpenPanel: "more" });

  assert.match(markup, /Manual stage change/);
  assert.match(markup, /Danger zone/);
  assert.match(markup, /Delete permanently/);
  assert.match(markup, /Use this only when you need to override the normal flow\./);
});

test("candidate detail action panel shows a restart action with confirmation when a reopen url is provided", () => {
  const markup = renderPanel({
    restartActionUrl: "/api/candidates/candidate-123/restart",
  });

  assert.match(markup, /Restart/);
  assert.match(markup, /Reopen this candidate to AI interview and send a fresh invite\./);
  assert.match(markup, /Restart process/);
  assert.match(markup, /\/api\/candidates\/candidate-123\/restart/);
});
