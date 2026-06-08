/*
  Warnings:

  - You are about to drop the column `created_at` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `error_message` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `event_type` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `monitor_id` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `new_hash` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `previous_hash` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `response_ms` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `status_code` on the `ato_monitor_events` table. All the data in the column will be lost.
  - You are about to drop the column `check_frequency` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - You are about to drop the column `downtime_count` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - You are about to drop the column `is_custom` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - You are about to drop the column `last_response_ms` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - You are about to drop the column `last_status_code` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - You are about to drop the column `uptime_count` on the `ato_monitor_hashes` table. All the data in the column will be lost.
  - The `severity` column on the `security_audit_log` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `eventType` to the `ato_monitor_events` table without a default value. This is not possible if the table is not empty.
  - Added the required column `monitorId` to the `ato_monitor_events` table without a default value. This is not possible if the table is not empty.
  - Made the column `risk_score` on table `security_audit_log` required. This step will fail if there are existing NULL values in that column.
  - Made the column `blocked` on table `security_audit_log` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "LedgerEntryType" ADD VALUE 'WET_PAYABLE';
ALTER TYPE "LedgerEntryType" ADD VALUE 'LCT_PAYABLE';
ALTER TYPE "LedgerEntryType" ADD VALUE 'LCT_REFUNDABLE';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ObligationType" ADD VALUE 'WET_PERIODIC';
ALTER TYPE "ObligationType" ADD VALUE 'LCT_EVENT';

-- DropForeignKey
ALTER TABLE "ato_monitor_events" DROP CONSTRAINT "ato_monitor_events_monitor_id_fkey";

-- DropIndex
DROP INDEX "idx_accounts_org_type";

-- DropIndex
DROP INDEX "ato_monitor_events_monitor_id_created_at_idx";

-- DropIndex
DROP INDEX "idx_audit_org_entity_created";

-- DropIndex
DROP INDEX "idx_ledger_account_period";

-- DropIndex
DROP INDEX "idx_ledger_org_posted";

-- DropIndex
DROP INDEX "idx_ledger_period_type_posted";

-- DropIndex
DROP INDEX "idx_ledger_recent";

-- DropIndex
DROP INDEX "organisations_organisationType_idx";

-- DropIndex
DROP INDEX "idx_snapshots_period_created";

-- DropIndex
DROP INDEX "idx_periods_org_dates";

-- DropIndex
DROP INDEX "idx_periods_org_status_start";

-- AlterTable
ALTER TABLE "accounts" ADD COLUMN     "basLabel" TEXT;

-- AlterTable
ALTER TABLE "ato_monitor_events" DROP COLUMN "created_at",
DROP COLUMN "error_message",
DROP COLUMN "event_type",
DROP COLUMN "monitor_id",
DROP COLUMN "new_hash",
DROP COLUMN "previous_hash",
DROP COLUMN "response_ms",
DROP COLUMN "status_code",
ADD COLUMN     "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "errorMessage" TEXT,
ADD COLUMN     "eventType" TEXT NOT NULL,
ADD COLUMN     "monitorId" TEXT NOT NULL,
ADD COLUMN     "newHash" TEXT,
ADD COLUMN     "previousHash" TEXT,
ADD COLUMN     "responseMs" INTEGER,
ADD COLUMN     "statusCode" INTEGER;

-- AlterTable
ALTER TABLE "ato_monitor_hashes" DROP COLUMN "check_frequency",
DROP COLUMN "downtime_count",
DROP COLUMN "is_custom",
DROP COLUMN "last_response_ms",
DROP COLUMN "last_status_code",
DROP COLUMN "uptime_count",
ADD COLUMN     "checkFrequency" TEXT NOT NULL DEFAULT 'daily',
ADD COLUMN     "downtimeCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isCustom" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastResponseMs" INTEGER,
ADD COLUMN     "lastStatusCode" INTEGER,
ADD COLUMN     "uptimeCount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "bas_returns" ADD COLUMN     "label1CNetWETPayableCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "label7ALCTPayableCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "label7BLCTRefundableCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reportingMode" TEXT NOT NULL DEFAULT 'FULL';

-- AlterTable
ALTER TABLE "incidents" ADD COLUMN     "affectedOrganisationCount" INTEGER,
ADD COLUMN     "affectedUserCount" INTEGER,
ADD COLUMN     "asdReferenceNumber" TEXT,
ADD COLUMN     "asdReportedAt" TIMESTAMPTZ,
ADD COLUMN     "breachSeverity" TEXT,
ADD COLUMN     "individualsNotifiedAt" TIMESTAMPTZ,
ADD COLUMN     "oaicNotifiedAt" TIMESTAMPTZ,
ADD COLUMN     "oaicReferenceNumber" TEXT;

-- AlterTable
ALTER TABLE "organisations" ADD COLUMN     "abnStatus" TEXT,
ADD COLUMN     "aiDataConsentAt" TIMESTAMPTZ,
ADD COLUMN     "basFrequency" TEXT NOT NULL DEFAULT 'QUARTERLY',
ADD COLUMN     "defaultSuperFundAbn" TEXT,
ADD COLUMN     "defaultSuperFundName" TEXT,
ADD COLUMN     "defaultSuperFundUsi" TEXT,
ADD COLUMN     "entityName" TEXT,
ADD COLUMN     "entityType" TEXT,
ADD COLUMN     "fbtLiable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "financialYearEnd" TEXT NOT NULL DEFAULT '06-30',
ADD COLUMN     "fuelTaxCredits" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gstRegistered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "gstRegisteredFrom" TEXT,
ADD COLUMN     "isEmployer" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lctLiable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lodgmentMethod" TEXT NOT NULL DEFAULT 'SELF',
ADD COLUMN     "payCycleFrequency" TEXT NOT NULL DEFAULT 'MONTHLY',
ADD COLUMN     "payToConsentAt" TIMESTAMPTZ,
ADD COLUMN     "paygiLiable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "paygwRegistered" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "postcode" TEXT,
ADD COLUMN     "prototypeMode" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "simplerBas" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "state" TEXT,
ADD COLUMN     "stpBmsId" TEXT,
ADD COLUMN     "stpBranchNumber" TEXT,
ADD COLUMN     "taxAgentNumber" TEXT,
ADD COLUMN     "termsAcceptedAt" TIMESTAMPTZ,
ADD COLUMN     "termsVersion" TEXT,
ADD COLUMN     "wetLiable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "security_audit_log" DROP COLUMN "severity",
ADD COLUMN     "severity" "SecurityEventSeverity" NOT NULL DEFAULT 'INFO',
ALTER COLUMN "risk_score" SET NOT NULL,
ALTER COLUMN "blocked" SET NOT NULL;

-- AlterTable
ALTER TABLE "webauthn_credentials" ALTER COLUMN "transports" DROP DEFAULT;

-- CreateTable
CREATE TABLE "employees" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "employeeNumber" TEXT NOT NULL,
    "givenName" TEXT NOT NULL,
    "familyName" TEXT NOT NULL,
    "dateOfBirth" DATE,
    "tfn" TEXT,
    "tfnEncrypted" TEXT,
    "tfnMasked" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "employmentType" TEXT NOT NULL DEFAULT 'FULL_TIME',
    "employmentBasis" TEXT NOT NULL DEFAULT 'ONGOING',
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "cessationReason" TEXT,
    "taxFreeThreshold" BOOLEAN NOT NULL DEFAULT true,
    "helpDebt" BOOLEAN NOT NULL DEFAULT false,
    "sfssDebt" BOOLEAN NOT NULL DEFAULT false,
    "residencyStatus" TEXT NOT NULL DEFAULT 'RESIDENT',
    "seniorOffset" BOOLEAN NOT NULL DEFAULT false,
    "zone" TEXT,
    "superFundName" TEXT,
    "superFundAbn" TEXT,
    "superFundUsi" TEXT,
    "memberNumber" TEXT,
    "ytdGrossPayCents" INTEGER NOT NULL DEFAULT 0,
    "ytdTaxWithheldCents" INTEGER NOT NULL DEFAULT 0,
    "ytdSuperGuaranteeCents" INTEGER NOT NULL DEFAULT 0,
    "ytdSuperSacrifice" INTEGER NOT NULL DEFAULT 0,
    "ytdAllowancesCents" INTEGER NOT NULL DEFAULT 0,
    "ytdDeductionsCents" INTEGER NOT NULL DEFAULT 0,
    "ytdLumpSumACents" INTEGER NOT NULL DEFAULT 0,
    "ytdLumpSumBCents" INTEGER NOT NULL DEFAULT 0,
    "ytdLumpSumDCents" INTEGER NOT NULL DEFAULT 0,
    "ytdLumpSumECents" INTEGER NOT NULL DEFAULT 0,
    "ytdFbtReportableCents" INTEGER NOT NULL DEFAULT 0,
    "ytdOtherIncomeCents" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stp_events" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL DEFAULT 'PAYROLL',
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "paymentDate" DATE NOT NULL,
    "grossPayCents" INTEGER NOT NULL DEFAULT 0,
    "taxWithheldCents" INTEGER NOT NULL DEFAULT 0,
    "superGuaranteeCents" INTEGER NOT NULL DEFAULT 0,
    "superSacrifice" INTEGER NOT NULL DEFAULT 0,
    "allowancesCents" INTEGER NOT NULL DEFAULT 0,
    "deductionsCents" INTEGER NOT NULL DEFAULT 0,
    "lumpSumACents" INTEGER NOT NULL DEFAULT 0,
    "lumpSumBCents" INTEGER NOT NULL DEFAULT 0,
    "lumpSumDCents" INTEGER NOT NULL DEFAULT 0,
    "lumpSumECents" INTEGER NOT NULL DEFAULT 0,
    "fbtReportableCents" INTEGER NOT NULL DEFAULT 0,
    "otherIncomeCents" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "submissionId" TEXT,
    "submittedAt" TIMESTAMPTZ,
    "atoReceiptId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "stp_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "employees_organisationId_idx" ON "employees"("organisationId");

-- CreateIndex
CREATE INDEX "employees_organisationId_isActive_idx" ON "employees"("organisationId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "employees_organisationId_employeeNumber_key" ON "employees"("organisationId", "employeeNumber");

-- CreateIndex
CREATE INDEX "stp_events_organisationId_idx" ON "stp_events"("organisationId");

-- CreateIndex
CREATE INDEX "stp_events_organisationId_employeeId_idx" ON "stp_events"("organisationId", "employeeId");

-- CreateIndex
CREATE INDEX "stp_events_organisationId_status_idx" ON "stp_events"("organisationId", "status");

-- CreateIndex
CREATE INDEX "ato_monitor_events_monitorId_createdAt_idx" ON "ato_monitor_events"("monitorId", "createdAt");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_revokedAt_idx" ON "refresh_tokens"("userId", "revokedAt");

-- AddForeignKey
ALTER TABLE "ato_monitor_events" ADD CONSTRAINT "ato_monitor_events_monitorId_fkey" FOREIGN KEY ("monitorId") REFERENCES "ato_monitor_hashes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stp_events" ADD CONSTRAINT "stp_events_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "agent_client_unique" RENAME TO "agent_client_access_agentOrganisationId_clientOrganisationI_key";

-- RenameIndex
ALTER INDEX "mapping_unique_external" RENAME TO "connector_account_mappings_integrationId_externalAccountId_key";

-- RenameIndex
ALTER INDEX "integration_unique_name" RENAME TO "connector_integrations_organisationId_connectorType_display_key";

-- RenameIndex
ALTER INDEX "idx_security_audit_event_type_created" RENAME TO "security_audit_log_event_type_created_at_idx";

-- RenameIndex
ALTER INDEX "idx_security_audit_ip_address" RENAME TO "security_audit_log_ip_address_idx";

-- RenameIndex
ALTER INDEX "idx_security_audit_org_id" RENAME TO "security_audit_log_organisation_id_created_at_idx";

-- RenameIndex
ALTER INDEX "idx_security_audit_request_id" RENAME TO "security_audit_log_request_id_idx";

-- RenameIndex
ALTER INDEX "idx_security_audit_user_id" RENAME TO "security_audit_log_user_id_created_at_idx";
