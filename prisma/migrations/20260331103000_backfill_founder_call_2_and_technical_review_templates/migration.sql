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
    'seed-founder-call-2-invite-20260331',
    'founder_call_2_invite',
    'Second founder call scheduling invite',
    'Candidate schedules a second founder call slot',
    'Schedule your second founder call with Beyond Ads',
    '<p>Hi {{firstName}},</p><p>Your profile has moved to the second founder call stage. Please choose your slot here: <a href=''{{callScheduleLink}}''>Schedule Second Founder Call</a>.</p><p>You can select from the available founder slots on the same page. Invite will be sent automatically from Monica calendar.</p>',
    '["firstName","callScheduleLink"]'::jsonb,
    true,
    NOW()
  ),
  (
    'seed-technical-review-update-20260331',
    'technical_review_update',
    'Technical review update',
    'Candidate update after founder review moves into technical review',
    'Your application is under technical review at Beyond Ads',
    '<p>Hi {{firstName}},</p><p>Your profile has moved to our technical review stage.</p><p>We do not need anything else from you right now. Our team will review your profile internally and share the next update soon.</p>',
    '["firstName"]'::jsonb,
    true,
    NOW()
  )
ON CONFLICT ("templateKey") DO NOTHING;
