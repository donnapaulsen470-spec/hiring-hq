UPDATE "public"."roles"
SET "auditAssignmentTemplateKey" = 'audit_assignment_meta'
WHERE "title" IN (
  'Senior Media Buyer - Meta',
  'Junior Media Buyer - Meta'
)
AND COALESCE("auditAssignmentTemplateKey", '') = '';

UPDATE "public"."roles"
SET "auditAssignmentTemplateKey" = 'audit_assignment_google'
WHERE "title" IN (
  'Senior Media Buyer - Google',
  'Junior Media Buyer - Google'
)
AND COALESCE("auditAssignmentTemplateKey", '') = '';
