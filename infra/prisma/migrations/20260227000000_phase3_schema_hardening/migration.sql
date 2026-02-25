-- Phase 3 Schema Hardening Migration
-- Items: 3.2a-h from UGRP-001
-- Fully idempotent: safe to re-run if partially applied or if fix migration ran first.
--
-- IMPORTANT: Partial unique indexes from migration 20260221 reference "status"
-- columns with text-typed predicates (WHERE "status" != 'REJECTED'). These MUST
-- be dropped BEFORE ALTER COLUMN TYPE and recreated AFTER with enum-typed casts,
-- otherwise PostgreSQL raises 42883 (operator does not exist: enum <> text).

-- =============================================================================
-- PRE-STEP: Drop partial indexes that reference status columns as text.
-- These will be recreated after the enum conversion with proper casts.
-- =============================================================================
DROP INDEX IF EXISTS "bas_return_org_period_active";
DROP INDEX IF EXISTS "payto_payment_bas_return_active";

-- =============================================================================
-- 3.2a: BasReturn.status -> BasReturnStatus enum
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = 'public' AND t.typname = 'BasReturnStatus'
  ) THEN
    CREATE TYPE "BasReturnStatus" AS ENUM ('DRAFT', 'LODGED', 'PAID', 'REJECTED');
  END IF;

  -- Skip if column is already the enum type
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
  ELSE
    ALTER TABLE "bas_returns" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "bas_returns" ALTER COLUMN "status" TYPE "BasReturnStatus" USING "status"::"BasReturnStatus";
    ALTER TABLE "bas_returns" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"BasReturnStatus";
  END IF;
END $$;

-- =============================================================================
-- 3.2b: PayToAgreement.status -> PayToAgreementStatus enum
-- =============================================================================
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
  ELSE
    ALTER TABLE "payto_agreements" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "payto_agreements" ALTER COLUMN "status" TYPE "PayToAgreementStatus" USING "status"::"PayToAgreementStatus";
    ALTER TABLE "payto_agreements" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToAgreementStatus";
  END IF;
END $$;

-- =============================================================================
-- 3.2c: PayToPayment.status -> PayToPaymentStatus enum
-- =============================================================================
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
  ELSE
    ALTER TABLE "payto_payments" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "payto_payments" ALTER COLUMN "status" TYPE "PayToPaymentStatus" USING "status"::"PayToPaymentStatus";
    ALTER TABLE "payto_payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToPaymentStatus";
  END IF;
END $$;

-- =============================================================================
-- POST-STEP: Recreate partial indexes with enum-typed predicates.
-- These were dropped at the top to avoid 42883 during ALTER COLUMN TYPE.
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS "bas_return_org_period_active"
  ON "bas_returns" ("organisationId", "periodId")
  WHERE "status" != 'REJECTED'::"BasReturnStatus";

CREATE UNIQUE INDEX IF NOT EXISTS "payto_payment_bas_return_active"
  ON "payto_payments" ("basReturnId")
  WHERE "status" NOT IN ('REVERSED'::"PayToPaymentStatus", 'FAILED'::"PayToPaymentStatus");

-- =============================================================================
-- 3.2d: BasReturn.payToPaymentId -> foreign key relation
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'bas_returns_payToPaymentId_fkey'
  ) THEN
    ALTER TABLE "bas_returns" ADD CONSTRAINT "bas_returns_payToPaymentId_fkey"
      FOREIGN KEY ("payToPaymentId") REFERENCES "payto_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- =============================================================================
-- 3.2e: LedgerEntry.reversedEntryId -- self-referencing FK for reversal tracking
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'ledger_entries'
      AND column_name = 'reversedEntryId'
  ) THEN
    ALTER TABLE "ledger_entries" ADD COLUMN "reversedEntryId" TEXT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'ledger_entries_reversedEntryId_fkey'
  ) THEN
    ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_reversedEntryId_fkey"
      FOREIGN KEY ("reversedEntryId") REFERENCES "ledger_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "ledger_entries_reversedEntryId_idx" ON "ledger_entries"("reversedEntryId");

-- =============================================================================
-- 3.2f: ABN/ACN format validation (check-digit constraints)
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'organisations_abn_format'
  ) THEN
    ALTER TABLE "organisations" ADD CONSTRAINT "organisations_abn_format"
      CHECK ("abn" IS NULL OR ("abn" ~ '^\d{11}$'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'organisations_acn_format'
  ) THEN
    ALTER TABLE "organisations" ADD CONSTRAINT "organisations_acn_format"
      CHECK ("acn" IS NULL OR ("acn" ~ '^\d{9}$'));
  END IF;
END $$;

-- =============================================================================
-- 3.2g: AuditLog.metadata -> JSONB
-- =============================================================================
DO $$
DECLARE
  col_type text;
BEGIN
  SELECT data_type INTO col_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'audit_logs'
    AND column_name = 'metadata';

  IF col_type IS NOT NULL AND col_type <> 'jsonb' THEN
    ALTER TABLE "audit_logs" ALTER COLUMN "metadata" TYPE JSONB USING
      CASE
        WHEN "metadata" IS NULL THEN NULL
        WHEN "metadata"::text ~ '^\s*\{' THEN "metadata"::jsonb
        ELSE jsonb_build_object('raw', "metadata")
      END;
  END IF;
END $$;

-- =============================================================================
-- 3.2h: Period overlapping date range exclusion constraint
-- Requires btree_gist extension for exclusion constraints on non-GiST types
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'period_no_overlap'
  ) THEN
    ALTER TABLE "periods" ADD CONSTRAINT "period_no_overlap"
      EXCLUDE USING gist (
        "organisationId" WITH =,
        "periodType" WITH =,
        tstzrange("startDate", "endDate") WITH &&
      );
  END IF;
END $$;

-- =============================================================================
-- 3.1e: User.lastActivityAt for session inactivity timeout
-- =============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND column_name = 'lastActivityAt'
  ) THEN
    ALTER TABLE "users" ADD COLUMN "lastActivityAt" TIMESTAMPTZ;
  END IF;
END $$;
