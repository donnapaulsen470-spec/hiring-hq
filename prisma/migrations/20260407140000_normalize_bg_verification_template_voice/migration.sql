-- Normalize background_verification_request to the public product voice
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>You are at the background verification step for the {{roleTitle}} role. Please complete it here: <a href=''{{backgroundVerificationLink}}''>{{backgroundVerificationLink}}</a>.</p><p>This should take around 5 to 7 minutes. We will ask you to upload your recent payslips and share 2 professional references.</p><p>We contact the references directly, and their responses are reviewed only internally by the hiring team.</p><p>If you face any issue, reply to this email and we will help.</p><p>Regards,<br/>Hiring HQ Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'background_verification_request';

-- Normalize background_reference_questionnaire to the public product voice
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{referenceName}},</p><p>{{fullName}} has shared your name as a professional reference for the {{roleTitle}} role.</p><p>We would appreciate your help with a short confidential reference check. It should take around 5 to 7 minutes, and your response will be reviewed only internally by the hiring team.</p><p>You can submit it here: <a href=''{{referenceCheckLink}}''>{{referenceCheckLink}}</a>.</p><p>If possible, please send it by {{referenceDueDate}}.</p><p>Thank you for your time.</p><p>Regards,<br/>Hiring HQ Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'background_reference_questionnaire';

-- Normalize background_verification_pending_candidate to the public product voice
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your background verification is still pending because one or more references have not replied yet.</p><p>Please follow up with them once so we can move your application forward without delay.</p><p>If you need to replace a reference, reply to this email and we will help.</p><p>Regards,<br/>Hiring HQ Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'background_verification_pending_candidate';
