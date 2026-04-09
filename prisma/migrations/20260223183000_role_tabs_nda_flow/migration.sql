ALTER TABLE "public"."candidates"
ADD COLUMN IF NOT EXISTS "roleId" TEXT;

CREATE TABLE IF NOT EXISTS "public"."candidate_nda" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "tokenExpiresAt" TIMESTAMP(3) NOT NULL,
  "tokenUsedAt" TIMESTAMP(3),
  "renderedHtml" TEXT NOT NULL,
  "signedPdfPath" TEXT,
  "acceptedName" TEXT,
  "acceptedAt" TIMESTAMP(3),
  "acceptedIp" TEXT,
  "acceptedUserAgent" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "candidate_nda_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_nda_candidateId_key"
ON "public"."candidate_nda"("candidateId");

CREATE UNIQUE INDEX IF NOT EXISTS "candidate_nda_token_key"
ON "public"."candidate_nda"("token");

CREATE INDEX IF NOT EXISTS "candidate_nda_tokenUsedAt_tokenExpiresAt_idx"
ON "public"."candidate_nda"("tokenUsedAt", "tokenExpiresAt");

CREATE INDEX IF NOT EXISTS "candidates_roleId_idx"
ON "public"."candidates"("roleId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'candidate_nda_candidateId_fkey'
  ) THEN
    ALTER TABLE "public"."candidate_nda"
    ADD CONSTRAINT "candidate_nda_candidateId_fkey"
    FOREIGN KEY ("candidateId") REFERENCES "public"."candidates"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'candidates_roleId_fkey'
  ) THEN
    ALTER TABLE "public"."candidates"
    ADD CONSTRAINT "candidates_roleId_fkey"
    FOREIGN KEY ("roleId") REFERENCES "public"."roles"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END
$$;

WITH unique_open_roles AS (
  SELECT
    "platform",
    "level",
    MIN("id") AS role_id,
    COUNT(*) AS role_count
  FROM "public"."roles"
  WHERE "status" = 'open'
  GROUP BY "platform", "level"
  HAVING COUNT(*) = 1
)
UPDATE "public"."candidates" c
SET "roleId" = u.role_id
FROM unique_open_roles u
WHERE c."roleId" IS NULL
  AND c."platform" = u."platform"
  AND c."level" = u."level"
  AND c."platform" <> 'both';

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "public"."users" WHERE "email" = 'admin@gobeyondads.agency')
     AND NOT EXISTS (SELECT 1 FROM "public"."users" WHERE "email" = 'bhanu@gobeyondads.com') THEN
    UPDATE "public"."users"
    SET "email" = 'bhanu@gobeyondads.com'
    WHERE "email" = 'admin@gobeyondads.agency';
  ELSIF EXISTS (SELECT 1 FROM "public"."users" WHERE "email" = 'admin@gobeyondads.agency')
     AND EXISTS (SELECT 1 FROM "public"."users" WHERE "email" = 'bhanu@gobeyondads.com') THEN
    RAISE NOTICE 'Skipped admin email migration because bhanu@gobeyondads.com already exists.';
  END IF;
END
$$;
