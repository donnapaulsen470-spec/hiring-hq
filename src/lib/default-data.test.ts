import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_EMAIL_TEMPLATES, DEFAULT_ROLES } from "@/lib/default-data";

test("default email templates include separate Meta and Google audit assignment templates", () => {
  const templateKeys = new Set(DEFAULT_EMAIL_TEMPLATES.map((template) => template.templateKey));

  assert.equal(templateKeys.has("audit_assignment_meta"), true);
  assert.equal(templateKeys.has("audit_assignment_google"), true);
  assert.equal(templateKeys.has("public_status_link"), true);
  assert.equal(templateKeys.has("founder_call_2_invite"), true);
  assert.equal(templateKeys.has("technical_review_update"), true);
});

test("all built-in Meta and Google roles include an audit assignment template key", () => {
  const mappedRoles = DEFAULT_ROLES.filter((role) => role.platform === "meta" || role.platform === "google");

  assert.equal(mappedRoles.length > 0, true);

  for (const role of mappedRoles) {
    assert.equal(Boolean(role.auditAssignmentTemplateKey), true, `${role.title} should define auditAssignmentTemplateKey`);
  }
});

test("default candidate-facing templates keep the assistant helpful and the hiring team in control", () => {
  const applicationTemplate = DEFAULT_EMAIL_TEMPLATES.find((template) => template.templateKey === "application_received");
  const candidateTemplate = DEFAULT_EMAIL_TEMPLATES.find(
    (template) => template.templateKey === "background_verification_request",
  );
  const referenceTemplate = DEFAULT_EMAIL_TEMPLATES.find(
    (template) => template.templateKey === "background_reference_questionnaire",
  );
  const pendingTemplate = DEFAULT_EMAIL_TEMPLATES.find(
    (template) => template.templateKey === "background_verification_pending_candidate",
  );

  assert.equal(Boolean(applicationTemplate), true);
  assert.equal(Boolean(candidateTemplate), true);
  assert.equal(Boolean(referenceTemplate), true);
  assert.equal(Boolean(pendingTemplate), true);

  assert.match(applicationTemplate!.bodyHtml, /hiring assistant/i);
  assert.match(applicationTemplate!.bodyHtml, /hiring team will step in/i);
  assert.doesNotMatch(applicationTemplate!.bodyHtml, /autonomous AI agent/i);

  assert.match(candidateTemplate!.bodyHtml, /2 professional references/);
  assert.match(candidateTemplate!.bodyHtml, /reviewed only internally by \{\{companyName\}\}/);
  assert.match(referenceTemplate!.bodyHtml, /confidential/i);
  assert.match(referenceTemplate!.bodyHtml, /5 to 7 minutes/i);
  assert.match(referenceTemplate!.bodyHtml, /\{\{companyName\}\}/);
  assert.match(referenceTemplate!.bodyHtml, /{{roleTitle}}/);
  assert.match(pendingTemplate!.bodyHtml, /reply to this email and the hiring team will help/i);
});
