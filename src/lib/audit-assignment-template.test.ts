import assert from "node:assert/strict";
import test from "node:test";

import { resolveAuditAssignmentTemplateKey } from "@/lib/audit-assignment-template";

const availableTemplateKeys = [
  "audit_assignment_invite",
  "audit_assignment_meta",
  "audit_assignment_google",
];

test("resolveAuditAssignmentTemplateKey returns the mapped template when it is valid", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "meta",
    auditAssignmentTemplateKey: "audit_assignment_meta",
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_meta");
});

test("resolveAuditAssignmentTemplateKey falls back to the platform template when the mapping is blank", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "google",
    auditAssignmentTemplateKey: "",
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_google");
});

test("resolveAuditAssignmentTemplateKey falls back to the platform template when there is no role mapping", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "meta",
    auditAssignmentTemplateKey: null,
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_meta");
});

test("resolveAuditAssignmentTemplateKey falls back to the generic template when the platform is both", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "both",
    auditAssignmentTemplateKey: "audit_assignment_meta",
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_invite");
});

test("resolveAuditAssignmentTemplateKey falls back to the generic template when the platform template is unavailable", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "google",
    auditAssignmentTemplateKey: "",
    availableTemplateKeys: ["audit_assignment_invite", "audit_assignment_meta"],
  });

  assert.equal(templateKey, "audit_assignment_invite");
});

test("resolveAuditAssignmentTemplateKey corrects a mismatched Meta template for Google roles", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "google",
    auditAssignmentTemplateKey: "audit_assignment_meta",
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_google");
});

test("resolveAuditAssignmentTemplateKey corrects a mismatched Google template for Meta roles", () => {
  const templateKey = resolveAuditAssignmentTemplateKey({
    platform: "meta",
    auditAssignmentTemplateKey: "audit_assignment_google",
    availableTemplateKeys,
  });

  assert.equal(templateKey, "audit_assignment_meta");
});

test("resolveAuditAssignmentTemplateKey throws a clear error when the mapped template key is invalid", () => {
  assert.throws(
    () =>
      resolveAuditAssignmentTemplateKey({
        platform: "meta",
        auditAssignmentTemplateKey: "audit_assignment_shopify",
        availableTemplateKeys,
      }),
    /Invalid audit assignment template key: audit_assignment_shopify/,
  );
});
