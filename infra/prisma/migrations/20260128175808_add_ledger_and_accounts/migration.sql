-- CreateEnum
CREATE TYPE "PeriodType" AS ENUM ('QUARTERLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "PeriodStatus" AS ENUM ('OPEN', 'LOCKED');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('FUNDING_ALLOCATED', 'PAYROLL_GROSS', 'PAYGW_WITHHELD', 'GST_COLLECTED', 'GST_PAID', 'BAS_PAYMENT', 'ADJUSTMENT', 'REVERSAL');

-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('OPERATING', 'TAX_OBLIGATION', 'REVENUE', 'EXPENSE', 'ASSET', 'LIABILITY');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'ADMIN', 'MEMBER', 'REGULATOR_READONLY', 'SYSTEM');

-- CreateTable
CREATE TABLE "periods" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodType" "PeriodType" NOT NULL,
    "startDate" TIMESTAMPTZ NOT NULL,
    "endDate" TIMESTAMPTZ NOT NULL,
    "status" "PeriodStatus" NOT NULL DEFAULT 'OPEN',
    "version" INTEGER NOT NULL DEFAULT 1,
    "lockedAt" TIMESTAMPTZ,
    "lockedByUserId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_snapshots" (
    "id" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "rootHash" TEXT NOT NULL,
    "canonicalManifest" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "period_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "role" "Role" NOT NULL DEFAULT 'MEMBER',
    "organisationId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organisations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "organisations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "accountType" "AccountType" NOT NULL,
    "isDesignatedTaxAccount" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "entryType" "LedgerEntryType" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "description" TEXT,
    "metadata" TEXT,
    "idempotencyKey" TEXT,
    "postedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "periods_organisationId_status_idx" ON "periods"("organisationId", "status");

-- CreateIndex
CREATE INDEX "periods_organisationId_periodType_idx" ON "periods"("organisationId", "periodType");

-- CreateIndex
CREATE UNIQUE INDEX "periods_organisationId_periodType_startDate_key" ON "periods"("organisationId", "periodType", "startDate");

-- CreateIndex
CREATE INDEX "period_snapshots_periodId_idx" ON "period_snapshots"("periodId");

-- CreateIndex
CREATE UNIQUE INDEX "period_snapshots_periodId_rootHash_key" ON "period_snapshots"("periodId", "rootHash");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_organisationId_idx" ON "users"("organisationId");

-- CreateIndex
CREATE INDEX "accounts_organisationId_idx" ON "accounts"("organisationId");

-- CreateIndex
CREATE INDEX "accounts_organisationId_isDesignatedTaxAccount_idx" ON "accounts"("organisationId", "isDesignatedTaxAccount");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_organisationId_code_key" ON "accounts"("organisationId", "code");

-- CreateIndex
CREATE INDEX "ledger_entries_organisationId_accountId_periodId_idx" ON "ledger_entries"("organisationId", "accountId", "periodId");

-- CreateIndex
CREATE INDEX "ledger_entries_organisationId_periodId_idx" ON "ledger_entries"("organisationId", "periodId");

-- CreateIndex
CREATE INDEX "ledger_entries_idempotencyKey_idx" ON "ledger_entries"("idempotencyKey");

-- AddForeignKey
ALTER TABLE "period_snapshots" ADD CONSTRAINT "period_snapshots_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
