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
    'seed-ai-interview-restart-invite-20260408',
    'ai_interview_restart_invite',
    'AI Interview Restart Invite',
    'Reopened after AI interview expiry — second chance invite',
    'Your Beyond Ads application has been reopened',
    '<p>Hi {{firstName}},</p><p>We are reopening your application for the {{roleTitle}} role at Beyond Ads. Your previous AI interview window expired, but we would like to give you another opportunity.</p><p>Please complete your AI interview here: <a href=''{{interviewLink}}''>{{interviewLink}}</a>.</p><p>This link will be valid for 14 days. If the interview is not completed within this window, the application will be closed automatically.</p><p>Regards,<br/>Beyond Ads Hiring</p>',
    '["firstName","roleTitle","interviewLink"]'::jsonb,
    true,
    NOW()
  )
ON CONFLICT ("templateKey") DO NOTHING;
