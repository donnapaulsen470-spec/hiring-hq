-- Fix application_received: remove "Monica" reference
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for applying for {{roleTitle}} at Beyond Ads. We have received your application and will update you within 24 hours.</p><p>You can track your application status here: <a href=''{{publicStatusLink}}''>{{publicStatusLink}}</a></p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'application_received'
  AND "bodyHtml" LIKE '%Monica has received%';

-- Fix rejected_screening: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for your interest in Beyond Ads. We are not moving ahead with your profile for this role right now.</p><p>We appreciate your time and effort.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_screening'
  AND "bodyHtml" NOT LIKE '%Regards%';

-- Fix ai_interview_invite: add consequence warning and sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>You have advanced to the next step. Please complete your Beyond Ads AI interview here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>Please complete this within 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_invite'
  AND "bodyHtml" NOT LIKE '%closed automatically%';

-- Fix ai_interview_reminder: add urgency and sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your AI interview window is closing soon. Please complete it here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>If the interview is not completed in time, the application will be closed automatically.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_reminder'
  AND "bodyHtml" NOT LIKE '%closing soon%';

-- Fix ai_interview_expired: softer tone and sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your AI interview window has closed, so we are unable to continue with this application.</p><p>Thank you for your interest in Beyond Ads. We wish you all the best.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_expired'
  AND "bodyHtml" NOT LIKE '%Regards%';

-- Fix rejected_interview: better subject, warmer tone, sign-off
UPDATE "public"."email_templates"
SET "subject" = 'Update on your Beyond Ads application',
    "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for completing the interview round. After careful review, we are not progressing to the next stage for this role.</p><p>We appreciate the time you invested and wish you the best.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_interview'
  AND "bodyHtml" NOT LIKE '%Regards%';

-- Fix technical_review_update: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your profile has moved to our technical review stage.</p><p>We do not need anything else from you right now. Our team will review your profile internally and share the next update soon.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'technical_review_update'
  AND "bodyHtml" NOT LIKE '%Regards%';

-- Fix background_verification_request: remove "final review" wording, add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>You have cleared the review stage. Please complete your background verification here: <a href=''{{backgroundVerificationLink}}''>{{backgroundVerificationLink}}</a>.</p><p>You will need to upload your previous payslips and share details for 2 references.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'background_verification_request'
  AND "bodyHtml" LIKE '%final review%';

-- Fix rejected_audit: warmer tone, sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for submitting the audit. After reviewing your submission, we are not moving forward to the next stage for this role.</p><p>We appreciate the effort you put in and wish you the best.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_audit'
  AND "bodyHtml" NOT LIKE '%Regards%';

-- Fix offer_letter: remove filler, fix subject separator, consistent sign-off
UPDATE "public"."email_templates"
SET "subject" = '{{fullName}} | Beyond Ads - Letter of Intent',
    "bodyHtml" = '<p>Hi {{firstName}},</p><p>We are pleased to offer you the position of {{designation}} at Beyond Ads.</p><p>Your formal appointment letter, detailing the terms and conditions of your employment, will be provided to you on your first day of joining. This letter will include comprehensive information about your job responsibilities, salary structure, benefits, and other relevant terms.</p><p>Your initial CTC will be {{initialCtcInr}} with a six-month probation period. Upon successful completion of this probation, you will be eligible for a salary increment based on your performance, in accordance with company policy.</p><p>You will be working in {{workLocationModeLabel}} mode from our office located at Banjara Hills, Road No. 2, Hyderabad, and your joining date will be {{dateOfJoining}}.</p><p>We are excited to have you join our team and are confident that you will excel in your role.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'offer_letter'
  AND "subject" LIKE '%<>%';
