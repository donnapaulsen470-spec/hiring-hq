-- application_received: introduce Monica as AI agent with disclosure
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>I''m Monica, the hiring assistant at Beyond Ads. I''m an autonomous AI agent that manages our hiring process — scheduling, updates, and coordination. I try to be accurate, but I can make mistakes, so if anything looks off, just reply to this email and our team will step in.</p><p>Thank you for applying for {{roleTitle}}. I have received your application and will update you within 24 hours.</p><p>You can track your application status here: <a href=''{{publicStatusLink}}''>{{publicStatusLink}}</a></p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'application_received'
  AND "bodyHtml" NOT LIKE '%autonomous AI agent%';

-- public_status_link: sign-off only
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Here is your current application status link: <a href=''{{publicStatusLink}}''>{{publicStatusLink}}</a></p><p>You can use this link to check what has happened and what comes next.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'public_status_link'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- ai_interview_invite: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>You have advanced to the next step. Please complete your AI interview here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>Please complete this within 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- ai_interview_reminder: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your AI interview window is closing soon. Please complete it here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>If the interview is not completed in time, the application will be closed automatically.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_reminder'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- ai_interview_expired: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your AI interview window has closed, so we are unable to continue with this application.</p><p>Thank you for your interest in Beyond Ads. We wish you all the best.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_expired'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- ai_interview_restart_invite: warm up + sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Good news — we are reopening your application for the {{roleTitle}} role. Your previous AI interview window expired, but we would like to give you another opportunity.</p><p>Please complete your AI interview here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>This link will be valid for 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'ai_interview_restart_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- rejected_screening: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for your interest in Beyond Ads. We are not moving ahead with your profile for this role right now.</p><p>We appreciate your time and effort.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_screening'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- rejected_interview: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for completing the interview round. After careful review, we are not progressing to the next stage for this role.</p><p>We appreciate the time you invested and wish you the best.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_interview'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- rejected_audit: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Thank you for submitting the audit. After reviewing your submission, we are not moving forward to the next stage for this role.</p><p>We appreciate the effort you put in and wish you the best.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'rejected_audit'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- zia_call_invite: fix "Monica calendar" + sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>You are shortlisted for an introduction call with {{ziaName}}. Please book your preferred slot here: <a href=''{{callScheduleLink}}''>Schedule Introduction Call</a>.</p><p>The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'zia_call_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- founder_call_invite: fix "Monica calendar" + sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your profile has moved to the founder call stage. Please choose your slot here: <a href=''{{callScheduleLink}}''>Schedule Founder Call</a>.</p><p>You can select from Bhanu or Krishna slots on the same page. The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'founder_call_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- founder_call_2_invite: fix "Monica calendar" + sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Your profile has moved to the second founder call stage. Please choose your slot here: <a href=''{{callScheduleLink}}''>Schedule Second Founder Call</a>.</p><p>You can select from the available founder slots on the same page. The calendar invite will be sent automatically after you select a slot.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'founder_call_2_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- technical_review_update: sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = replace("bodyHtml", 'Beyond Ads Hiring', 'Monica from Beyond Ads'),
    "updatedAt" = NOW()
WHERE "templateKey" = 'technical_review_update'
  AND "bodyHtml" LIKE '%Beyond Ads Hiring%';

-- nda_audit_invite: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = '<p>Hi {{firstName}},</p><p>Please review and accept your NDA to continue: <a href=''{{ndaLink}}''>Accept NDA</a>.</p><p>Once signed, the HR team will share audit access details separately.</p><p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'nda_audit_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- audit_assignment_invite: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = "bodyHtml" || '<p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'audit_assignment_invite'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- audit_assignment_meta: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = "bodyHtml" || '<p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'audit_assignment_meta'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';

-- audit_assignment_google: add sign-off
UPDATE "public"."email_templates"
SET "bodyHtml" = "bodyHtml" || '<p>Regards,<br/>Monica from Beyond Ads</p>',
    "updatedAt" = NOW()
WHERE "templateKey" = 'audit_assignment_google'
  AND "bodyHtml" NOT LIKE '%Monica from Beyond Ads%';
