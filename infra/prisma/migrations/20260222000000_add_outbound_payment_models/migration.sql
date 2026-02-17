-- Add outbound payment configuration fields to organisations
ALTER TABLE "organisations" ADD COLUMN "paymentTimingStrategy" TEXT NOT NULL DEFAULT 'IMMEDIATE';
ALTER TABLE "organisations" ADD COLUMN "atoBpayBillerCode" TEXT;
ALTER TABLE "organisations" ADD COLUMN "atoBpayCRN" TEXT;
ALTER TABLE "organisations" ADD COLUMN "atoNppPayeeId" TEXT;

-- CreateTable: outbound_payments
CREATE TABLE "outbound_payments" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "basReturnId" TEXT NOT NULL,
    "periodId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "paymentMethod" TEXT,
    "timingStrategy" TEXT NOT NULL DEFAULT 'IMMEDIATE',
    "scheduledAt" TIMESTAMPTZ,
    "status" TEXT NOT NULL DEFAULT 'PENDING_BALANCE_CHECK',
    "idempotencyKey" TEXT NOT NULL,
    "correlationId" TEXT NOT NULL,
    "externalRef" TEXT,
    "externalMetadata" JSONB,
    "bpayBillerCode" TEXT,
    "bpayCRN" TEXT,
    "nppPayeeId" TEXT,
    "eftBSB" TEXT,
    "eftAccountNumber" TEXT,
    "eftAccountName" TEXT,
    "eftReference" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "maxRetries" INTEGER NOT NULL DEFAULT 3,
    "lastError" TEXT,
    "nextRetryAt" TIMESTAMPTZ,
    "heldAt" TIMESTAMPTZ,
    "submittedAt" TIMESTAMPTZ,
    "settledAt" TIMESTAMPTZ,
    "failedAt" TIMESTAMPTZ,
    "cancelledAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "outbound_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable: payment_events
CREATE TABLE "payment_events" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "outboundPaymentId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "previousStatus" TEXT NOT NULL,
    "newStatus" TEXT NOT NULL,
    "actorUserId" TEXT,
    "idempotencyKey" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable: trust_holds
CREATE TABLE "trust_holds" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "outboundPaymentId" TEXT NOT NULL,
    "basReturnId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "releasedAt" TIMESTAMPTZ,
    "releaseReason" TEXT,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trust_holds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: outbound_payments
CREATE UNIQUE INDEX "outbound_payments_idempotencyKey_key" ON "outbound_payments"("idempotencyKey");
CREATE UNIQUE INDEX "outbound_payments_correlationId_key" ON "outbound_payments"("correlationId");
CREATE INDEX "outbound_payments_organisationId_idx" ON "outbound_payments"("organisationId");
CREATE INDEX "outbound_payments_organisationId_status_idx" ON "outbound_payments"("organisationId", "status");
CREATE INDEX "outbound_payments_basReturnId_idx" ON "outbound_payments"("basReturnId");
CREATE INDEX "outbound_payments_status_nextRetryAt_idx" ON "outbound_payments"("status", "nextRetryAt");
CREATE INDEX "outbound_payments_correlationId_idx" ON "outbound_payments"("correlationId");

-- CreateIndex: payment_events
CREATE INDEX "payment_events_outboundPaymentId_createdAt_idx" ON "payment_events"("outboundPaymentId", "createdAt");
CREATE INDEX "payment_events_organisationId_createdAt_idx" ON "payment_events"("organisationId", "createdAt");

-- CreateIndex: trust_holds
CREATE INDEX "trust_holds_organisationId_status_idx" ON "trust_holds"("organisationId", "status");
CREATE INDEX "trust_holds_outboundPaymentId_idx" ON "trust_holds"("outboundPaymentId");
CREATE INDEX "trust_holds_expiresAt_idx" ON "trust_holds"("expiresAt");

-- AddForeignKey
ALTER TABLE "outbound_payments" ADD CONSTRAINT "outbound_payments_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_events" ADD CONSTRAINT "payment_events_outboundPaymentId_fkey" FOREIGN KEY ("outboundPaymentId") REFERENCES "outbound_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "trust_holds" ADD CONSTRAINT "trust_holds_outboundPaymentId_fkey" FOREIGN KEY ("outboundPaymentId") REFERENCES "outbound_payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
