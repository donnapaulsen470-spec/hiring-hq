DO $$
BEGIN
  CREATE TYPE "EmailQueueStatus" AS ENUM ('pending', 'approved', 'sent', 'failed', 'cancelled');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "email_queue"
  ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "email_queue"
  ALTER COLUMN "status" TYPE "EmailQueueStatus"
  USING ("status"::"EmailQueueStatus");

ALTER TABLE "email_queue"
  ALTER COLUMN "status" SET DEFAULT 'pending';
