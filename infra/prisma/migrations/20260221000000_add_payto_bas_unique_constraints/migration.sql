-- Phase 2 Security & Data Integrity: Partial unique indexes
--
-- These indexes prevent race-condition duplicates at the database level,
-- complementing the application-level checks already in place.

-- D-6: Prevent duplicate active PayTo payments for the same BAS return.
-- Only one PENDING/SUBMITTED/SETTLED payment per BAS return is allowed.
-- REVERSED and FAILED payments are excluded (they don't represent active obligations).
CREATE UNIQUE INDEX IF NOT EXISTS "payto_payment_bas_return_active"
  ON "payto_payments" ("bas_return_id")
  WHERE "status" NOT IN ('REVERSED', 'FAILED');

-- SC-1: Prevent duplicate active BAS returns for the same period.
-- Only one non-REJECTED BAS return per (org, period) is allowed.
-- REJECTED returns are excluded (they can be re-prepared).
CREATE UNIQUE INDEX IF NOT EXISTS "bas_return_org_period_active"
  ON "bas_returns" ("organisation_id", "period_id")
  WHERE "status" != 'REJECTED';
