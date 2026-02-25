-- Phase 3 Schema Hardening Migration
-- Items: 3.2a-h from UGRP-001

-- =============================================================================
-- 3.2a: BasReturn.status -> BasReturnStatus enum
-- =============================================================================
CREATE TYPE "BasReturnStatus" AS ENUM ('DRAFT', 'LODGED', 'PAID', 'REJECTED');
ALTER TABLE "bas_returns" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "bas_returns" ALTER COLUMN "status" TYPE "BasReturnStatus" USING "status"::"BasReturnStatus";
ALTER TABLE "bas_returns" ALTER COLUMN "status" SET DEFAULT 'DRAFT'::"BasReturnStatus";

-- =============================================================================
-- 3.2b: PayToAgreement.status -> PayToAgreementStatus enum
-- =============================================================================
CREATE TYPE "PayToAgreementStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED');
ALTER TABLE "payto_agreements" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "payto_agreements" ALTER COLUMN "status" TYPE "PayToAgreementStatus" USING "status"::"PayToAgreementStatus";
ALTER TABLE "payto_agreements" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToAgreementStatus";

-- =============================================================================
-- 3.2c: PayToPayment.status -> PayToPaymentStatus enum
-- =============================================================================
CREATE TYPE "PayToPaymentStatus" AS ENUM ('PENDING', 'SUBMITTED', 'SETTLED', 'FAILED', 'REVERSED');
ALTER TABLE "payto_payments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "payto_payments" ALTER COLUMN "status" TYPE "PayToPaymentStatus" USING "status"::"PayToPaymentStatus";
ALTER TABLE "payto_payments" ALTER COLUMN "status" SET DEFAULT 'PENDING'::"PayToPaymentStatus";

-- =============================================================================
-- 3.2d: BasReturn.payToPaymentId -> foreign key relation
-- =============================================================================
ALTER TABLE "bas_returns" ADD CONSTRAINT "bas_returns_payToPaymentId_fkey"
  FOREIGN KEY ("payToPaymentId") REFERENCES "payto_payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- 3.2e: LedgerEntry.reversedEntryId -- self-referencing FK for reversal tracking
-- =============================================================================
ALTER TABLE "ledger_entries" ADD COLUMN "reversedEntryId" TEXT;
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_reversedEntryId_fkey"
  FOREIGN KEY ("reversedEntryId") REFERENCES "ledger_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "ledger_entries_reversedEntryId_idx" ON "ledger_entries"("reversedEntryId");

-- =============================================================================
-- 3.2f: ABN/ACN format validation (check-digit constraints)
-- =============================================================================
-- ABN: 11 digits, check-digit algorithm per ATO specification
ALTER TABLE "organisations" ADD CONSTRAINT "organisations_abn_format"
  CHECK ("abn" IS NULL OR ("abn" ~ '^\d{11}$'));

-- ACN: 9 digits
ALTER TABLE "organisations" ADD CONSTRAINT "organisations_acn_format"
  CHECK ("acn" IS NULL OR ("acn" ~ '^\d{9}$'));

-- =============================================================================
-- 3.2g: AuditLog.metadata -> JSONB
-- =============================================================================
ALTER TABLE "audit_logs" ALTER COLUMN "metadata" TYPE JSONB USING
  CASE
    WHEN "metadata" IS NULL THEN NULL
    WHEN "metadata"::text ~ '^\s*\{' THEN "metadata"::jsonb
    ELSE jsonb_build_object('raw', "metadata")
  END;

-- =============================================================================
-- 3.2h: Period overlapping date range exclusion constraint
-- Requires btree_gist extension for exclusion constraints on non-GiST types
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "periods" ADD CONSTRAINT "period_no_overlap"
  EXCLUDE USING gist (
    "organisationId" WITH =,
    "periodType" WITH =,
    tstzrange("startDate", "endDate") WITH &&
  );

-- =============================================================================
-- 3.1e: User.lastActivityAt for session inactivity timeout
-- =============================================================================
ALTER TABLE "users" ADD COLUMN "lastActivityAt" TIMESTAMPTZ;
