-- Add activeTaxSpecIds column to organisations
ALTER TABLE "organisations"
ADD COLUMN IF NOT EXISTS "activeTaxSpecIds" TEXT[] NOT NULL DEFAULT '{}';
