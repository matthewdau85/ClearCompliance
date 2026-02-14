-- Catch-up migration: creates all schema objects that were applied via
-- prisma db push during development but never captured as migration files.
--
-- This migration MUST run before 20260216000000 which references these types/tables.
-- All statements use IF NOT EXISTS / IF NOT EXISTS guards for idempotency.

-- ============================================================================
-- MISSING ENUM VALUES ON EXISTING TYPES
-- ============================================================================

ALTER TYPE "PeriodStatus" ADD VALUE IF NOT EXISTS 'ARCHIVED';
ALTER TYPE "LedgerEntryType" ADD VALUE IF NOT EXISTS 'SUPER_CONTRIBUTED';

-- ============================================================================
-- NEW ENUM TYPES
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE "IntegrationStatus" AS ENUM ('PENDING_AUTHORIZATION', 'CONNECTED', 'ERROR', 'EXPIRED', 'DISCONNECTED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SecurityEventSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ObligationType" AS ENUM ('PAYGW_MONTHLY', 'PAYGW_QUARTERLY', 'GST_MONTHLY', 'GST_QUARTERLY', 'BAS_ANNUAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ObligationStatus" AS ENUM ('PENDING', 'SATISFIED', 'OVERDUE', 'WAIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AlertSeverity" AS ENUM ('INFO', 'WARNING', 'ERROR', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "AlertType" AS ENUM ('RECONCILIATION_VARIANCE', 'OVERDUE_OBLIGATION', 'MISSING_EVIDENCE', 'PERIOD_UNLOCK_ATTEMPT', 'UNAUTHORIZED_ACCESS_ATTEMPT');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "IncidentSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "IncidentType" AS ENUM ('SECURITY_EVENT', 'DATA_INTEGRITY_ISSUE', 'UNAUTHORIZED_ACCESS', 'SYSTEM_ERROR', 'COMPLIANCE_BREACH');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- MISSING COLUMNS ON EXISTING TABLES
-- ============================================================================

-- organisations: columns added via db push
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "reconciliationThresholdPercent" DOUBLE PRECISION NOT NULL DEFAULT 0.01;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "learnModuleEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "wizardCompletedAt" TIMESTAMPTZ;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "payToEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "trustAccountBSB" TEXT;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "trustAccountNumber" TEXT;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "trustAccountName" TEXT;

-- accounts: soft delete column
ALTER TABLE "accounts" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMPTZ;

-- ============================================================================
-- NEW TABLES
-- ============================================================================

-- ConnectorIntegration
CREATE TABLE IF NOT EXISTS "connector_integrations" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "credentialId" TEXT,
    "connectorType" TEXT NOT NULL,
    "status" "IntegrationStatus" NOT NULL DEFAULT 'PENDING_AUTHORIZATION',
    "displayName" TEXT NOT NULL,
    "externalUserId" TEXT,
    "externalTenantId" TEXT,
    "encryptedTokens" TEXT,
    "tokenExpiresAt" TIMESTAMPTZ,
    "settings" TEXT,
    "lastSyncAt" TIMESTAMPTZ,
    "lastSyncStatus" TEXT,
    "lastSyncError" TEXT,
    "syncCount" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "connector_integrations_pkey" PRIMARY KEY ("id")
);

-- ConnectorSyncLog
CREATE TABLE IF NOT EXISTS "connector_sync_logs" (
    "id" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "syncType" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "fetchedCount" INTEGER NOT NULL DEFAULT 0,
    "importedCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "errors" TEXT,
    "metadata" TEXT,
    "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,
    "durationMs" INTEGER,

    CONSTRAINT "connector_sync_logs_pkey" PRIMARY KEY ("id")
);

-- ConnectorAccountMapping
CREATE TABLE IF NOT EXISTS "connector_account_mappings" (
    "id" TEXT NOT NULL,
    "integrationId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "internalAccountId" TEXT NOT NULL,
    "externalAccountId" TEXT NOT NULL,
    "externalAccountName" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "connector_account_mappings_pkey" PRIMARY KEY ("id")
);

-- EvidencePack
CREATE TABLE IF NOT EXISTS "evidence_packs" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "packId" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'JSON',
    "manifestHash" TEXT NOT NULL,
    "fileCount" INTEGER NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storagePath" TEXT,
    "generatedAt" TIMESTAMPTZ NOT NULL,
    "generatedByUserId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_packs_pkey" PRIMARY KEY ("id")
);

-- Obligation
CREATE TABLE IF NOT EXISTS "obligations" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "obligationType" "ObligationType" NOT NULL,
    "dueDate" TIMESTAMPTZ NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" "ObligationStatus" NOT NULL DEFAULT 'PENDING',
    "satisfiedAt" TIMESTAMPTZ,
    "satisfiedByUserId" TEXT,
    "evidencePackId" TEXT,
    "notes" TEXT,
    "deletedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "obligations_pkey" PRIMARY KEY ("id")
);

-- Alert
CREATE TABLE IF NOT EXISTS "alerts" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodId" TEXT,
    "alertType" "AlertType" NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "ruleId" TEXT,
    "evidence" JSONB,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "acknowledgedAt" TIMESTAMPTZ,
    "acknowledgedByUserId" TEXT,
    "acknowledgementReason" TEXT,
    "deletedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- Incident
CREATE TABLE IF NOT EXISTS "incidents" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "incidentType" "IncidentType" NOT NULL,
    "severity" "IncidentSeverity" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "affectedEntities" JSONB,
    "rootCause" TEXT,
    "resolution" TEXT,
    "resolvedAt" TIMESTAMPTZ,
    "resolvedByUserId" TEXT,
    "deletedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- BasReturn (full schema including all BAS label fields)
CREATE TABLE IF NOT EXISTS "bas_returns" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "periodType" TEXT NOT NULL,
    "periodStart" TIMESTAMPTZ NOT NULL,
    "periodEnd" TIMESTAMPTZ NOT NULL,

    -- GST fields
    "g1TotalSalesCents" INTEGER NOT NULL DEFAULT 0,
    "g2ExportSalesCents" INTEGER NOT NULL DEFAULT 0,
    "g3OtherGSTFreeCents" INTEGER NOT NULL DEFAULT 0,
    "g4InputTaxedSalesCents" INTEGER NOT NULL DEFAULT 0,
    "g5GSTFreeSubtotalCents" INTEGER NOT NULL DEFAULT 0,
    "g6TotalSalesSubjectCents" INTEGER NOT NULL DEFAULT 0,
    "g7AdjustmentsCents" INTEGER NOT NULL DEFAULT 0,
    "g8TotalSalesAfterAdjCents" INTEGER NOT NULL DEFAULT 0,
    "g9ExportWithGSTCents" INTEGER NOT NULL DEFAULT 0,
    "g10CapitalPurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g11NonCapitalPurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g12TotalPurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g13InputTaxedPurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g14SubtotalPurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g15PrivateUsePurchasesCents" INTEGER NOT NULL DEFAULT 0,
    "g16SubtotalPurchases2Cents" INTEGER NOT NULL DEFAULT 0,
    "g17TotalPurchasesSubjectCents" INTEGER NOT NULL DEFAULT 0,
    "g18AdjustmentsPurchCents" INTEGER NOT NULL DEFAULT 0,
    "g19TotalPurchasesAfterAdjCents" INTEGER NOT NULL DEFAULT 0,
    "g20PurchasesGSTCents" INTEGER NOT NULL DEFAULT 0,

    -- PAYGW fields
    "w1TotalSalaryWagesCents" INTEGER NOT NULL DEFAULT 0,
    "w2AmountWithheldCents" INTEGER NOT NULL DEFAULT 0,
    "w3AbnWithholdingCents" INTEGER NOT NULL DEFAULT 0,
    "w4TotalPAYGWCents" INTEGER NOT NULL DEFAULT 0,
    "w5VoluntaryAgreementCents" INTEGER NOT NULL DEFAULT 0,

    -- GST summary
    "label1AGSTOnSalesCents" INTEGER NOT NULL DEFAULT 0,
    "label1BGSTPurchasesCents" INTEGER NOT NULL DEFAULT 0,

    -- PAYG Instalment (T labels)
    "t1InstalmentIncomeCents" INTEGER NOT NULL DEFAULT 0,
    "t2InstalmentRateBasisPts" INTEGER NOT NULL DEFAULT 0,
    "t4EstimatedTaxCents" INTEGER NOT NULL DEFAULT 0,
    "t7VariedAmountCents" INTEGER NOT NULL DEFAULT 0,
    "t8ReasonCode" TEXT DEFAULT '',
    "t9InstalmentAmountCents" INTEGER NOT NULL DEFAULT 0,

    -- FBT Instalment (F labels)
    "f1AtoInstalmentCents" INTEGER NOT NULL DEFAULT 0,
    "f2EstimatedTotalFBTCents" INTEGER NOT NULL DEFAULT 0,
    "f3VariedAmountCents" INTEGER NOT NULL DEFAULT 0,
    "f4ReasonCode" TEXT DEFAULT '',

    -- Credits (5A-5B, 6A-6B)
    "label5AInstalmentCreditCents" INTEGER NOT NULL DEFAULT 0,
    "label5BVariationCreditCents" INTEGER NOT NULL DEFAULT 0,
    "label6ADeferredInstalmentCents" INTEGER NOT NULL DEFAULT 0,
    "label6BDeferredCreditCents" INTEGER NOT NULL DEFAULT 0,

    -- Fuel Tax Credits (7C-7D)
    "label7CEligibleLitres" INTEGER NOT NULL DEFAULT 0,
    "label7DFuelTaxCreditCents" INTEGER NOT NULL DEFAULT 0,

    -- Calculated
    "gstPayableCents" INTEGER NOT NULL DEFAULT 0,
    "totalPayableCents" INTEGER NOT NULL DEFAULT 0,

    -- Metadata
    "fieldMapping" JSONB,
    "autoPayOnLodge" BOOLEAN NOT NULL DEFAULT true,
    "lodgedAt" TIMESTAMPTZ,
    "lodgedByUserId" TEXT,
    "atoReferenceNumber" TEXT,
    "paymentDueDate" TIMESTAMPTZ,
    "paidAt" TIMESTAMPTZ,
    "paymentEntryIds" JSONB,
    "payToPaymentId" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "bas_returns_pkey" PRIMARY KEY ("id")
);

-- PayToAgreement
CREATE TABLE IF NOT EXISTS "payto_agreements" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "mandateId" TEXT NOT NULL,
    "debtorName" TEXT NOT NULL,
    "debtorBSB" TEXT NOT NULL,
    "debtorAccountNumber" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "maxAmountCents" INTEGER NOT NULL,
    "frequency" TEXT NOT NULL DEFAULT 'QUARTERLY',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payto_agreements_pkey" PRIMARY KEY ("id")
);

-- PayToPayment
CREATE TABLE IF NOT EXISTS "payto_payments" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "agreementId" TEXT NOT NULL,
    "basReturnId" TEXT,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "paymentRef" TEXT,
    "submittedAt" TIMESTAMPTZ,
    "settledAt" TIMESTAMPTZ,
    "failedReason" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "payto_payments_pkey" PRIMARY KEY ("id")
);

-- LearnCourse
CREATE TABLE IF NOT EXISTS "learn_courses" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "difficultyLevel" TEXT NOT NULL DEFAULT 'BEGINNER',
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 30,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "learn_courses_pkey" PRIMARY KEY ("id")
);

-- LearnLesson
CREATE TABLE IF NOT EXISTS "learn_lessons" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "estimatedMinutes" INTEGER NOT NULL DEFAULT 10,
    "quizQuestions" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "learn_lessons_pkey" PRIMARY KEY ("id")
);

-- LearnProgress
CREATE TABLE IF NOT EXISTS "learn_progress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "lessonId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "quizScore" INTEGER,
    "completedAt" TIMESTAMPTZ,
    "timeSpentMinutes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "learn_progress_pkey" PRIMARY KEY ("id")
);

-- LearnCertificate
CREATE TABLE IF NOT EXISTS "learn_certificates" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "certificateNumber" TEXT NOT NULL,
    "issuedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ,
    "averageQuizScore" INTEGER NOT NULL,
    "totalTimeMinutes" INTEGER NOT NULL,

    CONSTRAINT "learn_certificates_pkey" PRIMARY KEY ("id")
);

-- AiAnomalyAlert
CREATE TABLE IF NOT EXISTS "ai_anomaly_alerts" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "periodId" TEXT,
    "anomalyType" TEXT NOT NULL,
    "severity" TEXT NOT NULL DEFAULT 'WARNING',
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "evidence" JSONB,
    "acknowledged" BOOLEAN NOT NULL DEFAULT false,
    "acknowledgedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_anomaly_alerts_pkey" PRIMARY KEY ("id")
);

-- AiChatMessage
CREATE TABLE IF NOT EXISTS "ai_chat_messages" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contextSummary" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_chat_messages_pkey" PRIMARY KEY ("id")
);

-- RefreshToken
CREATE TABLE IF NOT EXISTS "refresh_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "revokedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- ============================================================================
-- UNIQUE CONSTRAINTS
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS "integration_unique_name" ON "connector_integrations"("organisationId", "connectorType", "displayName");
CREATE UNIQUE INDEX IF NOT EXISTS "mapping_unique_external" ON "connector_account_mappings"("integrationId", "externalAccountId");
CREATE UNIQUE INDEX IF NOT EXISTS "evidence_packs_organisationId_periodId_packId_key" ON "evidence_packs"("organisationId", "periodId", "packId");
CREATE UNIQUE INDEX IF NOT EXISTS "obligations_organisationId_periodId_obligationType_key" ON "obligations"("organisationId", "periodId", "obligationType");
CREATE UNIQUE INDEX IF NOT EXISTS "learn_courses_slug_key" ON "learn_courses"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "learn_lessons_courseId_slug_key" ON "learn_lessons"("courseId", "slug");
CREATE UNIQUE INDEX IF NOT EXISTS "learn_progress_userId_courseId_lessonId_key" ON "learn_progress"("userId", "courseId", "lessonId");
CREATE UNIQUE INDEX IF NOT EXISTS "learn_certificates_certificateNumber_key" ON "learn_certificates"("certificateNumber");
CREATE UNIQUE INDEX IF NOT EXISTS "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS "connector_integrations_organisationId_status_idx" ON "connector_integrations"("organisationId", "status");
CREATE INDEX IF NOT EXISTS "connector_integrations_organisationId_connectorType_idx" ON "connector_integrations"("organisationId", "connectorType");
CREATE INDEX IF NOT EXISTS "connector_integrations_organisationId_isActive_idx" ON "connector_integrations"("organisationId", "isActive");
CREATE INDEX IF NOT EXISTS "connector_sync_logs_integrationId_startedAt_idx" ON "connector_sync_logs"("integrationId", "startedAt" DESC);
CREATE INDEX IF NOT EXISTS "connector_sync_logs_organisationId_startedAt_idx" ON "connector_sync_logs"("organisationId", "startedAt" DESC);
CREATE INDEX IF NOT EXISTS "connector_account_mappings_integrationId_idx" ON "connector_account_mappings"("integrationId");
CREATE INDEX IF NOT EXISTS "connector_account_mappings_organisationId_idx" ON "connector_account_mappings"("organisationId");
CREATE INDEX IF NOT EXISTS "evidence_packs_organisationId_periodId_idx" ON "evidence_packs"("organisationId", "periodId");
CREATE INDEX IF NOT EXISTS "evidence_packs_organisationId_generatedAt_idx" ON "evidence_packs"("organisationId", "generatedAt");
CREATE INDEX IF NOT EXISTS "obligations_organisationId_status_idx" ON "obligations"("organisationId", "status");
CREATE INDEX IF NOT EXISTS "obligations_organisationId_dueDate_idx" ON "obligations"("organisationId", "dueDate");
CREATE INDEX IF NOT EXISTS "alerts_organisationId_acknowledged_idx" ON "alerts"("organisationId", "acknowledged");
CREATE INDEX IF NOT EXISTS "alerts_organisationId_severity_idx" ON "alerts"("organisationId", "severity");
CREATE INDEX IF NOT EXISTS "alerts_organisationId_createdAt_idx" ON "alerts"("organisationId", "createdAt");
CREATE INDEX IF NOT EXISTS "incidents_organisationId_severity_idx" ON "incidents"("organisationId", "severity");
CREATE INDEX IF NOT EXISTS "incidents_organisationId_resolvedAt_idx" ON "incidents"("organisationId", "resolvedAt");
CREATE INDEX IF NOT EXISTS "bas_returns_organisationId_idx" ON "bas_returns"("organisationId");
CREATE INDEX IF NOT EXISTS "bas_returns_periodId_idx" ON "bas_returns"("periodId");
CREATE INDEX IF NOT EXISTS "payto_agreements_organisationId_idx" ON "payto_agreements"("organisationId");
CREATE INDEX IF NOT EXISTS "payto_agreements_organisationId_status_idx" ON "payto_agreements"("organisationId", "status");
CREATE INDEX IF NOT EXISTS "payto_payments_organisationId_idx" ON "payto_payments"("organisationId");
CREATE INDEX IF NOT EXISTS "payto_payments_agreementId_idx" ON "payto_payments"("agreementId");
CREATE INDEX IF NOT EXISTS "payto_payments_basReturnId_idx" ON "payto_payments"("basReturnId");
CREATE INDEX IF NOT EXISTS "learn_courses_category_idx" ON "learn_courses"("category");
CREATE INDEX IF NOT EXISTS "learn_courses_isPublished_sortOrder_idx" ON "learn_courses"("isPublished", "sortOrder");
CREATE INDEX IF NOT EXISTS "learn_lessons_courseId_sortOrder_idx" ON "learn_lessons"("courseId", "sortOrder");
CREATE INDEX IF NOT EXISTS "learn_progress_userId_organisationId_idx" ON "learn_progress"("userId", "organisationId");
CREATE INDEX IF NOT EXISTS "learn_progress_organisationId_idx" ON "learn_progress"("organisationId");
CREATE INDEX IF NOT EXISTS "learn_certificates_userId_organisationId_idx" ON "learn_certificates"("userId", "organisationId");
CREATE INDEX IF NOT EXISTS "learn_certificates_organisationId_idx" ON "learn_certificates"("organisationId");
CREATE INDEX IF NOT EXISTS "learn_certificates_certificateNumber_idx" ON "learn_certificates"("certificateNumber");
CREATE INDEX IF NOT EXISTS "ai_anomaly_alerts_organisationId_acknowledged_idx" ON "ai_anomaly_alerts"("organisationId", "acknowledged");
CREATE INDEX IF NOT EXISTS "ai_anomaly_alerts_organisationId_anomalyType_idx" ON "ai_anomaly_alerts"("organisationId", "anomalyType");
CREATE INDEX IF NOT EXISTS "ai_anomaly_alerts_organisationId_createdAt_idx" ON "ai_anomaly_alerts"("organisationId", "createdAt");
CREATE INDEX IF NOT EXISTS "ai_chat_messages_organisationId_sessionId_createdAt_idx" ON "ai_chat_messages"("organisationId", "sessionId", "createdAt");
CREATE INDEX IF NOT EXISTS "ai_chat_messages_userId_createdAt_idx" ON "ai_chat_messages"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");
CREATE INDEX IF NOT EXISTS "refresh_tokens_expiresAt_idx" ON "refresh_tokens"("expiresAt");

-- ============================================================================
-- FOREIGN KEYS (wrapped in DO blocks for idempotency)
-- ============================================================================

DO $$ BEGIN
  ALTER TABLE "connector_integrations" ADD CONSTRAINT "connector_integrations_credentialId_fkey"
    FOREIGN KEY ("credentialId") REFERENCES "connector_credentials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "connector_sync_logs" ADD CONSTRAINT "connector_sync_logs_integrationId_fkey"
    FOREIGN KEY ("integrationId") REFERENCES "connector_integrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "connector_account_mappings" ADD CONSTRAINT "connector_account_mappings_integrationId_fkey"
    FOREIGN KEY ("integrationId") REFERENCES "connector_integrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "connector_account_mappings" ADD CONSTRAINT "connector_account_mappings_internalAccountId_fkey"
    FOREIGN KEY ("internalAccountId") REFERENCES "accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "evidence_packs" ADD CONSTRAINT "evidence_packs_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "evidence_packs" ADD CONSTRAINT "evidence_packs_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "obligations" ADD CONSTRAINT "obligations_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "obligations" ADD CONSTRAINT "obligations_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "obligations" ADD CONSTRAINT "obligations_evidencePackId_fkey"
    FOREIGN KEY ("evidencePackId") REFERENCES "evidence_packs"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "alerts" ADD CONSTRAINT "alerts_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "alerts" ADD CONSTRAINT "alerts_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "incidents" ADD CONSTRAINT "incidents_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "bas_returns" ADD CONSTRAINT "bas_returns_periodId_fkey"
    FOREIGN KEY ("periodId") REFERENCES "periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "bas_returns" ADD CONSTRAINT "bas_returns_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "payto_agreements" ADD CONSTRAINT "payto_agreements_organisationId_fkey"
    FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "payto_payments" ADD CONSTRAINT "payto_payments_agreementId_fkey"
    FOREIGN KEY ("agreementId") REFERENCES "payto_agreements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "learn_lessons" ADD CONSTRAINT "learn_lessons_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "learn_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "learn_courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "learn_progress" ADD CONSTRAINT "learn_progress_lessonId_fkey"
    FOREIGN KEY ("lessonId") REFERENCES "learn_lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- RLS ON NEW TABLES
-- ============================================================================

ALTER TABLE connector_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_integrations FORCE ROW LEVEL SECURITY;
ALTER TABLE connector_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_sync_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE connector_account_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_account_mappings FORCE ROW LEVEL SECURITY;
ALTER TABLE evidence_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_packs FORCE ROW LEVEL SECURITY;
ALTER TABLE obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE obligations FORCE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents FORCE ROW LEVEL SECURITY;
ALTER TABLE bas_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE bas_returns FORCE ROW LEVEL SECURITY;
ALTER TABLE payto_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payto_agreements FORCE ROW LEVEL SECURITY;
ALTER TABLE payto_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payto_payments FORCE ROW LEVEL SECURITY;
ALTER TABLE learn_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE learn_progress FORCE ROW LEVEL SECURITY;
ALTER TABLE ai_anomaly_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_anomaly_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_messages FORCE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;

-- RLS policies (idempotent via pg_policies guard)
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_integrations_tenant_isolation') THEN
    CREATE POLICY connector_integrations_tenant_isolation ON connector_integrations FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_sync_logs_tenant_isolation') THEN
    CREATE POLICY connector_sync_logs_tenant_isolation ON connector_sync_logs FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_account_mappings_tenant_isolation') THEN
    CREATE POLICY connector_account_mappings_tenant_isolation ON connector_account_mappings FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'evidence_packs_tenant_isolation') THEN
    CREATE POLICY evidence_packs_tenant_isolation ON evidence_packs FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'obligations_tenant_isolation') THEN
    CREATE POLICY obligations_tenant_isolation ON obligations FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'alerts_tenant_isolation') THEN
    CREATE POLICY alerts_tenant_isolation ON alerts FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'incidents_tenant_isolation') THEN
    CREATE POLICY incidents_tenant_isolation ON incidents FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'bas_returns_tenant_isolation') THEN
    CREATE POLICY bas_returns_tenant_isolation ON bas_returns FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_agreements_tenant_isolation') THEN
    CREATE POLICY payto_agreements_tenant_isolation ON payto_agreements FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_payments_tenant_isolation') THEN
    CREATE POLICY payto_payments_tenant_isolation ON payto_payments FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'learn_progress_tenant_isolation') THEN
    CREATE POLICY learn_progress_tenant_isolation ON learn_progress FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_anomaly_alerts_tenant_isolation') THEN
    CREATE POLICY ai_anomaly_alerts_tenant_isolation ON ai_anomaly_alerts FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_chat_messages_tenant_isolation') THEN
    CREATE POLICY ai_chat_messages_tenant_isolation ON ai_chat_messages FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'refresh_tokens_tenant_isolation') THEN
    CREATE POLICY refresh_tokens_tenant_isolation ON refresh_tokens FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;
