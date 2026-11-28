-- Fix the PAYG instalment (T-label) mapping on bas_returns.
--
-- WHY: the old columns encoded the WRONG ATO labels. Verified against
-- ATO "PAYG instalments — how to complete your activity statement":
--   T3 = new varied rate (was missing entirely)
--   T4 = reason code for variation (old column held the calculated amount)
--   T7 = ATO instalment amount, Option 1 (old column held the varied amount)
--   T8 = estimated tax for the year (old column held the reason code)
--   T9 = varied amount (old column held the payable)
--   T11 = instalment payable under the rate method, T1 x (T2 or T3) (was missing)
--   5A = PAYG income tax instalment payable (old t9 column held this value)
-- The old column VALUES are correct for their new names, so this is a
-- pure rename (plus three new columns defaulting to 0 / ''). No data
-- is recomputed here; BasService recalculates on the next adjustment.
-- NOTE: label5AInstalmentCreditCents is a legacy manual-credit override
-- and is NOT the ATO 5A label; the payable is label5APayableCents.

ALTER TABLE "bas_returns" RENAME COLUMN "t4EstimatedTaxCents" TO "t11CalculatedCents";
ALTER TABLE "bas_returns" RENAME COLUMN "t7VariedAmountCents" TO "t9VariedAmountCents";
ALTER TABLE "bas_returns" RENAME COLUMN "t8ReasonCode" TO "t4ReasonCode";
ALTER TABLE "bas_returns" RENAME COLUMN "t9InstalmentAmountCents" TO "label5APayableCents";

ALTER TABLE "bas_returns" ADD COLUMN "t3VariedRateBasisPts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bas_returns" ADD COLUMN "t7AtoAmountCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "bas_returns" ADD COLUMN "t8EstimatedTaxCents" INTEGER NOT NULL DEFAULT 0;
