UPDATE "candidate_nda"
SET "token" = NULL
WHERE "token" IS NOT NULL
  AND "tokenHash" IS NOT NULL;

UPDATE "candidate_background_verification"
SET "token" = NULL
WHERE "token" IS NOT NULL
  AND "tokenHash" IS NOT NULL;

UPDATE "candidate_background_references"
SET "token" = NULL
WHERE "token" IS NOT NULL
  AND "tokenHash" IS NOT NULL;
