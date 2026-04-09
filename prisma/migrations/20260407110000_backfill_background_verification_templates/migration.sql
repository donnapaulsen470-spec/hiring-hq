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
    'seed-background-verification-request-20260407',
    'background_verification_request',
    'Background verification request',
    'Candidate submits reference details and payslips before LOI',
    'Next step: complete background verification',
    '<p>Hi {{firstName}},</p><p>You have cleared the final review. Please complete your background verification here: <a href=''{{backgroundVerificationLink}}''>{{backgroundVerificationLink}}</a>.</p><p>You will need to upload your previous payslips and share details for 2 references.</p>',
    '["firstName","backgroundVerificationLink"]'::jsonb,
    true,
    NOW()
  ),
  (
    'seed-background-reference-questionnaire-20260407',
    'background_reference_questionnaire',
    'Reference questionnaire request',
    'Monica sends a separate reference check link',
    'Reference check for {{fullName}} from Beyond Ads',
    '<p>Hi {{referenceName}},</p><p>{{fullName}} has shared your name as a reference for a role at Beyond Ads. Please submit your feedback here: <a href=''{{referenceCheckLink}}''>{{referenceCheckLink}}</a>.</p><p>We request your response by {{referenceDueDate}}.</p>',
    '["referenceName","fullName","referenceCheckLink","referenceDueDate"]'::jsonb,
    true,
    NOW()
  ),
  (
    'seed-background-verification-pending-candidate-20260407',
    'background_verification_pending_candidate',
    'Background verification pending follow-up',
    'Monica follows up with the candidate when references are still pending',
    'Background verification pending on reference responses',
    '<p>Hi {{firstName}},</p><p>Your background verification is still pending because one or both references have not responded yet.</p><p>Please follow up with them so we can move your application forward.</p>',
    '["firstName"]'::jsonb,
    true,
    NOW()
  )
ON CONFLICT ("templateKey") DO NOTHING;
