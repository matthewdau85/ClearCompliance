-- CreateTable
CREATE TABLE "idempotency_records" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "requestFingerprint" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "responseStatusCode" INTEGER NOT NULL,
    "responseBodyJson" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idempotency_records_organisationId_endpoint_idx" ON "idempotency_records"("organisationId", "endpoint");

-- CreateIndex
CREATE INDEX "idempotency_records_expiresAt_idx" ON "idempotency_records"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_records_organisationId_requestFingerprint_key" ON "idempotency_records"("organisationId", "requestFingerprint");
