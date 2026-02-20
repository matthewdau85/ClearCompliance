-- Remove PAYROLL_TAX_PAID from LedgerEntryType enum
-- Platform is federal tax only; payroll tax (state-level) has been removed.

-- Verify no rows use this value before removing
-- DELETE FROM "ledger_entries" WHERE "entryType" = 'PAYROLL_TAX_PAID';

ALTER TYPE "LedgerEntryType" RENAME TO "LedgerEntryType_old";

CREATE TYPE "LedgerEntryType" AS ENUM (
  'GST_COLLECTED',
  'GST_PAID',
  'PAYGW_WITHHELD',
  'SUPER_CONTRIBUTION',
  'FBT_PAID',
  'BANK_TRANSACTION',
  'MANUAL_ADJUSTMENT',
  'ALLOCATION'
);

ALTER TABLE "ledger_entries"
  ALTER COLUMN "entryType" TYPE "LedgerEntryType"
  USING ("entryType"::text::"LedgerEntryType");

DROP TYPE "LedgerEntryType_old";
