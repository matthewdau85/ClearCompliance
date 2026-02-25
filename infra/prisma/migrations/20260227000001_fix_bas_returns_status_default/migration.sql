-- Self-healing fix for status enum conversions
-- Runs AFTER phase3_schema_hardening to catch any edge cases.
-- Handles all database states without subqueries in USING clause (avoids 0A000).
--
-- IMPORTANT: Partial unique indexes from migration 20260221 have WHERE clauses
-- that compare "status" with text literals. If the column is still text and we
-- need to ALTER COLUMN TYPE, those indexes must be dropped first to avoid
-- 42883 (operator does not exist: enum <> text), then recreated with casts.
--
-- All enum labels match Prisma schema exactly (UPPER CASE).
-- ASCII only. No subqueries in transform expressions.

-- =============================================================================
-- PRE-STEP: Drop partial indexes that reference status columns as text.
-- DROP IF EXISTS is safe whether phase3 already handled this or not.
-- =============================================================================
DROP INDEX IF EXISTS "bas_return_org_period_active";
DROP INDEX IF EXISTS "payto_payment_bas_return_active";

-- ============================================================================
-- 1. BasReturn.status -> BasReturnStatus {DRAFT, LODGED, PAID, REJECTED}
-- ============================================================================
DO $$
BEGIN
  -- Create enum if missing
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'BasReturnStatus'
  ) THEN
    CREATE TYPE "BasReturnStatus" AS ENUM ('DRAFT', 'LODGED', 'PAID', 'REJECTED');
  END IF;

  -- Skip if column is already the enum type (use pg_attribute for exact match)
  IF EXISTS (
    SELECT 1 FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace ns ON ns.oid = c.relnamespace
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE ns.nspname = 'public'
      AND c.relname = 'bas_returns'
      AND a.attname = 'status'
      AND t.typname = 'BasReturnStatus'
  ) THEN
    ALTER TABLE "bas_returns" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"BasReturnStatus";
    RETURN;
  END IF;

  -- Skip if table/column does not exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'bas_returns'
      AND column_name = 'status'
  ) THEN
    RETURN;
  END IF;

  -- Drop default before type change
  ALTER TABLE "bas_returns" ALTER COLUMN "status" DROP DEFAULT;

  -- Convert with CASE (no subqueries -- avoids 0A000)
  ALTER TABLE "bas_returns"
    ALTER COLUMN "status" TYPE "BasReturnStatus"
    USING (
      CASE upper("status"::text)
        WHEN 'DRAFT'    THEN 'DRAFT'
        WHEN 'LODGED'   THEN 'LODGED'
        WHEN 'PAID'     THEN 'PAID'
        WHEN 'REJECTED' THEN 'REJECTED'
        ELSE 'DRAFT'
      END
    )::"BasReturnStatus";

  -- Restore default
  ALTER TABLE "bas_returns" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"BasReturnStatus";
END $$;

-- ============================================================================
-- 2. PayToAgreement.status -> PayToAgreementStatus {PENDING, ACTIVE, SUSPENDED, REVOKED}
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'PayToAgreementStatus'
  ) THEN
    CREATE TYPE "PayToAgreementStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace ns ON ns.oid = c.relnamespace
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE ns.nspname = 'public'
      AND c.relname = 'payto_agreements'
      AND a.attname = 'status'
      AND t.typname = 'PayToAgreementStatus'
  ) THEN
    ALTER TABLE "payto_agreements" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToAgreementStatus";
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payto_agreements'
      AND column_name = 'status'
  ) THEN
    RETURN;
  END IF;

  ALTER TABLE "payto_agreements" ALTER COLUMN "status" DROP DEFAULT;

  ALTER TABLE "payto_agreements"
    ALTER COLUMN "status" TYPE "PayToAgreementStatus"
    USING (
      CASE upper("status"::text)
        WHEN 'PENDING'   THEN 'PENDING'
        WHEN 'ACTIVE'    THEN 'ACTIVE'
        WHEN 'SUSPENDED' THEN 'SUSPENDED'
        WHEN 'REVOKED'   THEN 'REVOKED'
        ELSE 'PENDING'
      END
    )::"PayToAgreementStatus";

  ALTER TABLE "payto_agreements" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToAgreementStatus";
END $$;

-- ============================================================================
-- 3. PayToPayment.status -> PayToPaymentStatus {PENDING, SUBMITTED, SETTLED, FAILED, REVERSED}
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'PayToPaymentStatus'
  ) THEN
    CREATE TYPE "PayToPaymentStatus" AS ENUM ('PENDING', 'SUBMITTED', 'SETTLED', 'FAILED', 'REVERSED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
    JOIN pg_namespace ns ON ns.oid = c.relnamespace
    JOIN pg_type t ON t.oid = a.atttypid
    WHERE ns.nspname = 'public'
      AND c.relname = 'payto_payments'
      AND a.attname = 'status'
      AND t.typname = 'PayToPaymentStatus'
  ) THEN
    ALTER TABLE "payto_payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToPaymentStatus";
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payto_payments'
      AND column_name = 'status'
  ) THEN
    RETURN;
  END IF;

  ALTER TABLE "payto_payments" ALTER COLUMN "status" DROP DEFAULT;

  ALTER TABLE "payto_payments"
    ALTER COLUMN "status" TYPE "PayToPaymentStatus"
    USING (
      CASE upper("status"::text)
        WHEN 'PENDING'   THEN 'PENDING'
        WHEN 'SUBMITTED' THEN 'SUBMITTED'
        WHEN 'SETTLED'   THEN 'SETTLED'
        WHEN 'FAILED'    THEN 'FAILED'
        WHEN 'REVERSED'  THEN 'REVERSED'
        ELSE 'PENDING'
      END
    )::"PayToPaymentStatus";

  ALTER TABLE "payto_payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToPaymentStatus";
END $$;

-- =============================================================================
-- POST-STEP: Recreate partial indexes with enum-typed predicates.
-- These were dropped at the top to avoid 42883 during ALTER COLUMN TYPE.
-- CREATE ... IF NOT EXISTS is safe if phase3 already recreated them.
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS "bas_return_org_period_active"
  ON "bas_returns" ("organisationId", "periodId")
  WHERE "status" != 'REJECTED'::"BasReturnStatus";

CREATE UNIQUE INDEX IF NOT EXISTS "payto_payment_bas_return_active"
  ON "payto_payments" ("basReturnId")
  WHERE "status" NOT IN ('REVERSED'::"PayToPaymentStatus", 'FAILED'::"PayToPaymentStatus");
