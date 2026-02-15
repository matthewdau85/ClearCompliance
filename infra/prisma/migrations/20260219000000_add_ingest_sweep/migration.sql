-- Add automated ingestion fields to organisations
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "sweepFrequency" TEXT NOT NULL DEFAULT 'MONTHLY';
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "enabledTaxTypes" TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "autoIngestEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "lastIngestAt" TIMESTAMPTZ;

-- Create ingest sweep log table
CREATE TABLE IF NOT EXISTS "ingest_sweep_logs" (
  "id" TEXT NOT NULL,
  "organisationId" TEXT NOT NULL,
  "triggeredBy" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "status" TEXT NOT NULL DEFAULT 'STARTED',
  "integrationsSynced" INTEGER NOT NULL DEFAULT 0,
  "transactionsFetched" INTEGER NOT NULL DEFAULT 0,
  "transactionsImported" INTEGER NOT NULL DEFAULT 0,
  "allocationsCreated" INTEGER NOT NULL DEFAULT 0,
  "totalSweptCents" INTEGER NOT NULL DEFAULT 0,
  "sweepDetails" JSONB,
  "errors" TEXT,
  "startedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ,
  "durationMs" INTEGER,
  CONSTRAINT "ingest_sweep_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ingest_sweep_logs_organisationId_startedAt_idx"
  ON "ingest_sweep_logs"("organisationId", "startedAt" DESC);
