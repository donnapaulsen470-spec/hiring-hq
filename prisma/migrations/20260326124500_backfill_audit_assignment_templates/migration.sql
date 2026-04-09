INSERT INTO "public"."email_templates" (
  "id",
  "templateKey",
  "name",
  "description",
  "subject",
  "bodyHtml",
  "variables",
  "isDefault",
  "updatedAt"
)
VALUES
  (
    'seed-audit-assignment-meta-20260326',
    'audit_assignment_meta',
    'Audit assignment invite - Meta',
    'Meta audit task details shared after NDA completion',
    'Your Meta audit assignment details from Beyond Ads',
    '<p>Hi {{firstName}},</p><p>Your NDA is complete and Meta audit access has been shared by HR.</p><p><strong>Brand:</strong> {{auditBrand}}</p><p><strong>Reference URL:</strong> {{auditBrandUrl}}</p><p><strong>Deadline:</strong> {{auditDeadline}}</p><p>Focus on Meta account structure, audience logic, creative testing depth, and scaling judgement.</p>',
    '["firstName","auditBrand","auditBrandUrl","auditDeadline"]'::jsonb,
    true,
    NOW()
  ),
  (
    'seed-audit-assignment-google-20260326',
    'audit_assignment_google',
    'Audit assignment invite - Google',
    'Google audit task details shared after NDA completion',
    'Your Google audit assignment details from Beyond Ads',
    '<p>Hi {{firstName}},</p><p>Your NDA is complete and Google audit access has been shared by HR.</p><p><strong>Brand:</strong> {{auditBrand}}</p><p><strong>Reference URL:</strong> {{auditBrandUrl}}</p><p><strong>Deadline:</strong> {{auditDeadline}}</p><p>Focus on Search, Shopping, Performance Max, feed quality, and budget allocation judgement.</p>',
    '["firstName","auditBrand","auditBrandUrl","auditDeadline"]'::jsonb,
    true,
    NOW()
  )
ON CONFLICT ("templateKey") DO NOTHING;

UPDATE "public"."roles"
SET "auditAssignmentTemplateKey" = 'audit_assignment_meta'
WHERE "title" IN (
  'Senior Media Buyer - Meta Ads',
  'Junior Media Buyer - Meta Ads'
)
AND COALESCE("auditAssignmentTemplateKey", '') = '';

UPDATE "public"."roles"
SET "auditAssignmentTemplateKey" = 'audit_assignment_google'
WHERE "title" IN (
  'Senior Media Buyer - Google Ads',
  'Junior Media Buyer - Google Ads'
)
AND COALESCE("auditAssignmentTemplateKey", '') = '';
