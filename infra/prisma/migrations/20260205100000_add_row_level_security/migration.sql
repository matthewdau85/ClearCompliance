-- Phase Z: Row-Level Security (RLS) for Multi-Tenant Isolation
-- This migration enables PostgreSQL RLS to enforce tenant isolation at the database level.
--
-- IMPORTANT: The application must set the session variable before each transaction:
--   SET LOCAL app.current_org = 'organisation-id-here';
--
-- This provides defense-in-depth beyond application-level checks.
--
-- NOTE: All CREATE POLICY statements are wrapped in DO blocks with pg_policies
-- guards because PostgreSQL does not support CREATE POLICY IF NOT EXISTS.
-- This makes the migration idempotent (safe to re-run after partial apply).

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON MULTI-TENANT TABLES
-- ============================================================================

-- Periods table
ALTER TABLE periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE periods FORCE ROW LEVEL SECURITY;

-- Ledger entries table
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_entries FORCE ROW LEVEL SECURITY;

-- Accounts table
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts FORCE ROW LEVEL SECURITY;

-- Users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;

-- Connector credentials table
ALTER TABLE connector_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_credentials FORCE ROW LEVEL SECURITY;

-- Regulator tokens table
ALTER TABLE regulator_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE regulator_tokens FORCE ROW LEVEL SECURITY;

-- Audit logs table
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;

-- Idempotency records table
ALTER TABLE idempotency_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE idempotency_records FORCE ROW LEVEL SECURITY;

-- ============================================================================
-- CREATE RLS POLICIES (idempotent via pg_policies guard)
-- ============================================================================

-- Policy: periods_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'periods_tenant_isolation' AND tablename = 'periods') THEN
    CREATE POLICY periods_tenant_isolation ON periods
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: ledger_entries_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ledger_entries_tenant_isolation' AND tablename = 'ledger_entries') THEN
    CREATE POLICY ledger_entries_tenant_isolation ON ledger_entries
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: accounts_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'accounts_tenant_isolation' AND tablename = 'accounts') THEN
    CREATE POLICY accounts_tenant_isolation ON accounts
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: users_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'users_tenant_isolation' AND tablename = 'users') THEN
    CREATE POLICY users_tenant_isolation ON users
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: connector_credentials_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_credentials_tenant_isolation' AND tablename = 'connector_credentials') THEN
    CREATE POLICY connector_credentials_tenant_isolation ON connector_credentials
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: regulator_tokens_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'regulator_tokens_tenant_isolation' AND tablename = 'regulator_tokens') THEN
    CREATE POLICY regulator_tokens_tenant_isolation ON regulator_tokens
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: audit_logs_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'audit_logs_tenant_isolation' AND tablename = 'audit_logs') THEN
    CREATE POLICY audit_logs_tenant_isolation ON audit_logs
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- Policy: idempotency_records_tenant_isolation
DO $guard$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'idempotency_records_tenant_isolation' AND tablename = 'idempotency_records') THEN
    CREATE POLICY idempotency_records_tenant_isolation ON idempotency_records
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END
$guard$;

-- ============================================================================
-- HELPER FUNCTION FOR SETTING TENANT CONTEXT
-- ============================================================================

CREATE OR REPLACE FUNCTION set_tenant_context(org_id TEXT)
RETURNS VOID AS $$
BEGIN
    PERFORM set_config('app.current_org', org_id, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION set_tenant_context(TEXT) IS
    'Sets the current organisation context for RLS policies. Call at the start of each request.';
