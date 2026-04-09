-- AlterTable: make platform nullable on roles
ALTER TABLE "roles" ALTER COLUMN "platform" DROP NOT NULL;

-- AlterTable: make platform nullable on candidates
ALTER TABLE "candidates" ALTER COLUMN "platform" DROP NOT NULL;
