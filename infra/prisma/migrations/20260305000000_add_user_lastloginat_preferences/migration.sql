-- AlterTable
ALTER TABLE "users" ADD COLUMN "lastLoginAt" TIMESTAMPTZ;
ALTER TABLE "users" ADD COLUMN "preferences" JSONB DEFAULT '{}';
