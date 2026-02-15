-- Multi-Factor Authentication models and user/org fields

-- User MFA fields
ALTER TABLE "users" ADD COLUMN "mfaEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "mfaMethod" TEXT;

-- Organisation MFA enforcement
ALTER TABLE "organisations" ADD COLUMN "mfaRequired" BOOLEAN NOT NULL DEFAULT false;

-- TOTP secrets (encrypted with AES-256-GCM)
CREATE TABLE "mfa_secrets" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "encryptedSecret" TEXT NOT NULL,
    "iv" TEXT NOT NULL,
    "authTag" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_secrets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "mfa_secrets_userId_key" ON "mfa_secrets"("userId");
CREATE INDEX "mfa_secrets_organisationId_idx" ON "mfa_secrets"("organisationId");
ALTER TABLE "mfa_secrets" ADD CONSTRAINT "mfa_secrets_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Recovery codes (bcrypt hashed, one-time use)
CREATE TABLE "mfa_recovery_codes" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "usedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_recovery_codes_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "mfa_recovery_codes_userId_idx" ON "mfa_recovery_codes"("userId");
CREATE INDEX "mfa_recovery_codes_organisationId_idx" ON "mfa_recovery_codes"("organisationId");
ALTER TABLE "mfa_recovery_codes" ADD CONSTRAINT "mfa_recovery_codes_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- WebAuthn credentials
CREATE TABLE "webauthn_credentials" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organisationId" TEXT NOT NULL,
    "credentialId" TEXT NOT NULL,
    "credentialPublicKey" TEXT NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "deviceName" TEXT,
    "transports" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webauthn_credentials_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "webauthn_credentials_credentialId_key" ON "webauthn_credentials"("credentialId");
CREATE INDEX "webauthn_credentials_userId_idx" ON "webauthn_credentials"("userId");
CREATE INDEX "webauthn_credentials_organisationId_idx" ON "webauthn_credentials"("organisationId");
ALTER TABLE "webauthn_credentials" ADD CONSTRAINT "webauthn_credentials_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS on new MFA tables
ALTER TABLE mfa_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE mfa_secrets FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mfa_secrets_tenant_isolation' AND tablename = 'mfa_secrets') THEN
    CREATE POLICY mfa_secrets_tenant_isolation ON mfa_secrets
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

ALTER TABLE mfa_recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE mfa_recovery_codes FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mfa_recovery_codes_tenant_isolation' AND tablename = 'mfa_recovery_codes') THEN
    CREATE POLICY mfa_recovery_codes_tenant_isolation ON mfa_recovery_codes
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

ALTER TABLE webauthn_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE webauthn_credentials FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'webauthn_credentials_tenant_isolation' AND tablename = 'webauthn_credentials') THEN
    CREATE POLICY webauthn_credentials_tenant_isolation ON webauthn_credentials
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;
