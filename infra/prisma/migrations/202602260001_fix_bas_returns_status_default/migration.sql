-- Self-healing fix for status enum conversions
-- Handles all database states without subqueries in USING clause (avoids 0A000)
--
-- For each of the 3 status columns:
--   1. CREATE TYPE IF NOT EXISTS (idempotent via DO block)
--   2. Skip if column is already the target enum type
--   3. DROP DEFAULT (prevents 42804 cast error)
--   4. ALTER COLUMN TYPE using CASE expression (no subqueries)
--   5. SET DEFAULT to valid enum label
--
-- All enum labels match Prisma schema exactly (UPPER CASE).
-- ASCII only. No subqueries in transform expressions.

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

  -- Skip if column is already the enum type
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'bas_returns'
      AND column_name = 'status'
      AND udt_name = 'BasReturnStatus'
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
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payto_agreements'
      AND column_name = 'status'
      AND udt_name = 'PayToAgreementStatus'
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
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payto_payments'
      AND column_name = 'status'
      AND udt_name = 'PayToPaymentStatus'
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
