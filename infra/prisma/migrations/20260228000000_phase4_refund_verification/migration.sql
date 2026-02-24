-- Phase 4: RefundVerification state machine + NON_CASH_BENEFIT/PAYG_CREDIT ledger types

-- Add RefundVerificationStatus enum
CREATE TYPE "RefundVerificationStatus" AS ENUM ('REFUND_EXPECTED', 'REFUND_NOTIFIED', 'INFO_REQUESTED', 'UNDER_REVIEW', 'RELEASED', 'OFFSET');

-- Add new LedgerEntryType values
ALTER TYPE "LedgerEntryType" ADD VALUE 'NON_CASH_BENEFIT';
ALTER TYPE "LedgerEntryType" ADD VALUE 'PAYG_CREDIT';

-- Create RefundVerification table
CREATE TABLE "refund_verifications" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "basReturnId" TEXT NOT NULL,
    "status" "RefundVerificationStatus" NOT NULL DEFAULT 'REFUND_EXPECTED',
    "expectedAmountCents" INTEGER NOT NULL,
    "retainedAmountCents" INTEGER,
    "atoNoticeDate" TIMESTAMPTZ,
    "infoRequestDate" TIMESTAMPTZ,
    "releaseDate" TIMESTAMPTZ,
    "offsetAmountCents" INTEGER,
    "slaDay14Alert" BOOLEAN NOT NULL DEFAULT false,
    "slaDay30Alert" BOOLEAN NOT NULL DEFAULT false,
    "slaDay60Alert" BOOLEAN NOT NULL DEFAULT false,
    "evidenceChecklist" JSONB,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "refund_verifications_pkey" PRIMARY KEY ("id")
);

-- Unique constraint: one verification per BAS return
CREATE UNIQUE INDEX "refund_verifications_basReturnId_key" ON "refund_verifications"("basReturnId");

-- Performance indexes
CREATE INDEX "refund_verifications_organisationId_idx" ON "refund_verifications"("organisationId");
CREATE INDEX "refund_verifications_organisationId_status_idx" ON "refund_verifications"("organisationId", "status");

-- Foreign keys
ALTER TABLE "refund_verifications" ADD CONSTRAINT "refund_verifications_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refund_verifications" ADD CONSTRAINT "refund_verifications_basReturnId_fkey" FOREIGN KEY ("basReturnId") REFERENCES "bas_returns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Add RLS policy (consistent with other tenant-scoped models)
ALTER TABLE "refund_verifications" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation_refund_verifications" ON "refund_verifications"
    USING ("organisationId" = current_setting('app.current_org_id', true))
    WITH CHECK ("organisationId" = current_setting('app.current_org_id', true));

-- Add GIC tracking fields to obligations
ALTER TABLE "obligations" ADD COLUMN "gicAmountCents" INTEGER;
ALTER TABLE "obligations" ADD COLUMN "gicDaysOverdue" INTEGER;
ALTER TABLE "obligations" ADD COLUMN "gicCalculatedAt" TIMESTAMPTZ;
