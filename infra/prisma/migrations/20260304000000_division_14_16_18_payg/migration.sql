-- Division 14/16/18 PAYG Support
-- Adds Label 4 (PAYG Credits) column to bas_returns

-- Division 18: PAYG Credits (Label 4)
-- PAYG_CREDIT ledger entries aggregate into this field, reducing Label 9 net payable
ALTER TABLE "bas_returns" ADD COLUMN "label4PaygCreditCents" INTEGER NOT NULL DEFAULT 0;
