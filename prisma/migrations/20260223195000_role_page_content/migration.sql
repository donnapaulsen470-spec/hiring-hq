ALTER TABLE "public"."roles"
ADD COLUMN IF NOT EXISTS "pageIntro" TEXT,
ADD COLUMN IF NOT EXISTS "kraText" TEXT,
ADD COLUMN IF NOT EXISTS "requirementsText" TEXT,
ADD COLUMN IF NOT EXISTS "whyJoinText" TEXT,
ADD COLUMN IF NOT EXISTS "growthPathText" TEXT,
ADD COLUMN IF NOT EXISTS "compensationText" TEXT,
ADD COLUMN IF NOT EXISTS "workModeText" TEXT;

INSERT INTO "public"."app_settings" ("id", "key", "value", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), 'careers_about_title', 'About Beyond Ads', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "public"."app_settings" WHERE "key" = 'careers_about_title'
);

INSERT INTO "public"."app_settings" ("id", "key", "value", "createdAt", "updatedAt")
SELECT md5(random()::text || clock_timestamp()::text), 'careers_about_text', 'Beyond Ads is a performance marketing agency based in Hyderabad. We manage 150+ crores in annual ad spend across Meta, Google, and Amazon for fast-growing D2C brands. We work in pod structures, go deep on fewer brands, and focus on measurable growth outcomes.', NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "public"."app_settings" WHERE "key" = 'careers_about_text'
);
