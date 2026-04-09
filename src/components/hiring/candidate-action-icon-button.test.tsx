import assert from "node:assert/strict";
import test from "node:test";

import { Check, Eye } from "lucide-react";
import { renderToStaticMarkup } from "react-dom/server";

import { CandidateActionIconButton } from "@/components/hiring/candidate-action-icon-button";

test("renders a submit button as an icon-only control", () => {
  const markup = renderToStaticMarkup(
    <CandidateActionIconButton ariaLabel="Approve candidate" dataShortcut="approve" tone="primary">
      <Check size={14} />
    </CandidateActionIconButton>,
  );

  assert.match(markup, /type="submit"/);
  assert.match(markup, /aria-label="Approve candidate"/);
  assert.match(markup, /data-shortcut="approve"/);
  assert.doesNotMatch(markup, />Approve</);
});

test("renders a link as an icon-only control", () => {
  const markup = renderToStaticMarkup(
    <CandidateActionIconButton ariaLabel="View candidate" href="/pipeline/candidate-123" tone="neutral">
      <Eye size={14} />
    </CandidateActionIconButton>,
  );

  assert.match(markup, /href="\/pipeline\/candidate-123"/);
  assert.match(markup, /aria-label="View candidate"/);
  assert.doesNotMatch(markup, />View</);
});
