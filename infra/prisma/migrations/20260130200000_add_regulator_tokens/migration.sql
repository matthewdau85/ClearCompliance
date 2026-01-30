-- Phase H: Regulator Tokens for evidence-only access
CREATE TABLE "regulator_tokens" (
    "id" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuedByUserId" TEXT NOT NULL,
    "issuedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "revokedAt" TIMESTAMPTZ,
    "revokedByUserId" TEXT,
    "lastUsedAt" TIMESTAMPTZ,
    "useCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "regulator_tokens_pkey" PRIMARY KEY ("id")
);

-- Unique constraint on token hash
CREATE UNIQUE INDEX "regulator_tokens_tokenHash_key" ON "regulator_tokens"("tokenHash");

-- Index for finding active tokens by org
CREATE INDEX "regulator_tokens_organisationId_expiresAt_idx" ON "regulator_tokens"("organisationId", "expiresAt");

-- Index for finding revoked tokens
CREATE INDEX "regulator_tokens_organisationId_revokedAt_idx" ON "regulator_tokens"("organisationId", "revokedAt");
