-- Add optimistic locking version field to accounts and obligations

ALTER TABLE "accounts" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "obligations" ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1;
