-- Phase 5: SBR Sandbox Integration
-- Adds SBR submission queue with retry, dead-letter, and outage handling

-- Enums
CREATE TYPE "SbrSubmissionStatus" AS ENUM ('QUEUED', 'SUBMITTING', 'SUBMITTED', 'ACCEPTED', 'REJECTED', 'DEAD_LETTER');
CREATE TYPE "SbrSubmissionType" AS ENUM ('BAS_LODGMENT', 'STP_PAYROLL', 'STP_FINALISATION', 'STP_UPDATE');

-- SBR Submission Queue
CREATE TABLE "sbr_submissions" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "type" "SbrSubmissionType" NOT NULL,
    "status" "SbrSubmissionStatus" NOT NULL DEFAULT 'QUEUED',
    "idempotencyKey" TEXT NOT NULL,
    "sourceEntityId" TEXT NOT NULL,
    "sourceEntityType" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "atoReceiptId" TEXT,
    "atoReferenceNumber" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 4,
    "nextRetryAt" TIMESTAMPTZ,
    "lastError" TEXT,
    "isDelayed" BOOLEAN NOT NULL DEFAULT false,
    "delayReason" TEXT,
    "queuedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMPTZ,
    "respondedAt" TIMESTAMPTZ,
    "deadLetteredAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "sbr_submissions_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "sbr_submissions_idempotencyKey_key" ON "sbr_submissions"("idempotencyKey");
CREATE INDEX "sbr_submissions_organisationId_idx" ON "sbr_submissions"("organisationId");
CREATE INDEX "sbr_submissions_status_idx" ON "sbr_submissions"("status");
CREATE INDEX "sbr_submissions_status_nextRetryAt_idx" ON "sbr_submissions"("status", "nextRetryAt");
CREATE INDEX "sbr_submissions_organisationId_sourceEntityId_idx" ON "sbr_submissions"("organisationId", "sourceEntityId");

-- Foreign key
ALTER TABLE "sbr_submissions" ADD CONSTRAINT "sbr_submissions_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- RLS policy
ALTER TABLE "sbr_submissions" ENABLE ROW LEVEL SECURITY;

-- Organisation SBR fields
ALTER TABLE "organisations" ADD COLUMN "dspSoftwareId" TEXT;
ALTER TABLE "organisations" ADD COLUMN "m2mCredentialId" TEXT;
