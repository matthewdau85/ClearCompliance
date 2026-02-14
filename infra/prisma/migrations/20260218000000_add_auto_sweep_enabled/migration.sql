-- AlterTable
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "autoSweepEnabled" BOOLEAN NOT NULL DEFAULT true;
