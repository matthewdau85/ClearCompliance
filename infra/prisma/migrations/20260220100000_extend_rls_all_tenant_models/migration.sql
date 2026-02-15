-- Extend Row-Level Security to all remaining tenant-scoped models.
-- Previous migration (20260205100000) covered 8 tables.
-- This migration adds the remaining 16 standard tables + 2 special cases.
--
-- Same pattern: COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId")
-- allows access when no tenant context is set (superuser/migration), but restricts
-- to the configured org when context is active.

-- ============================================================================
-- STANDARD TABLES (organisationId column)
-- ============================================================================

-- obligations
ALTER TABLE obligations ENABLE ROW LEVEL SECURITY;
ALTER TABLE obligations FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'obligations_tenant_isolation' AND tablename = 'obligations') THEN
    CREATE POLICY obligations_tenant_isolation ON obligations
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- alerts
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'alerts_tenant_isolation' AND tablename = 'alerts') THEN
    CREATE POLICY alerts_tenant_isolation ON alerts
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- incidents
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'incidents_tenant_isolation' AND tablename = 'incidents') THEN
    CREATE POLICY incidents_tenant_isolation ON incidents
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- evidence_packs
ALTER TABLE evidence_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE evidence_packs FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'evidence_packs_tenant_isolation' AND tablename = 'evidence_packs') THEN
    CREATE POLICY evidence_packs_tenant_isolation ON evidence_packs
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- bas_returns
ALTER TABLE bas_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE bas_returns FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'bas_returns_tenant_isolation' AND tablename = 'bas_returns') THEN
    CREATE POLICY bas_returns_tenant_isolation ON bas_returns
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- connector_integrations
ALTER TABLE connector_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_integrations FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_integrations_tenant_isolation' AND tablename = 'connector_integrations') THEN
    CREATE POLICY connector_integrations_tenant_isolation ON connector_integrations
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- connector_sync_logs
ALTER TABLE connector_sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_sync_logs FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_sync_logs_tenant_isolation' AND tablename = 'connector_sync_logs') THEN
    CREATE POLICY connector_sync_logs_tenant_isolation ON connector_sync_logs
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- connector_account_mappings
ALTER TABLE connector_account_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE connector_account_mappings FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_account_mappings_tenant_isolation' AND tablename = 'connector_account_mappings') THEN
    CREATE POLICY connector_account_mappings_tenant_isolation ON connector_account_mappings
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- payto_agreements
ALTER TABLE payto_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE payto_agreements FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_agreements_tenant_isolation' AND tablename = 'payto_agreements') THEN
    CREATE POLICY payto_agreements_tenant_isolation ON payto_agreements
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- payto_payments
ALTER TABLE payto_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payto_payments FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_payments_tenant_isolation' AND tablename = 'payto_payments') THEN
    CREATE POLICY payto_payments_tenant_isolation ON payto_payments
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- learn_progress
ALTER TABLE learn_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE learn_progress FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'learn_progress_tenant_isolation' AND tablename = 'learn_progress') THEN
    CREATE POLICY learn_progress_tenant_isolation ON learn_progress
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- learn_certificates
ALTER TABLE learn_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE learn_certificates FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'learn_certificates_tenant_isolation' AND tablename = 'learn_certificates') THEN
    CREATE POLICY learn_certificates_tenant_isolation ON learn_certificates
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- ai_anomaly_alerts
ALTER TABLE ai_anomaly_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_anomaly_alerts FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_anomaly_alerts_tenant_isolation' AND tablename = 'ai_anomaly_alerts') THEN
    CREATE POLICY ai_anomaly_alerts_tenant_isolation ON ai_anomaly_alerts
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- ai_chat_messages
ALTER TABLE ai_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_chat_messages FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_chat_messages_tenant_isolation' AND tablename = 'ai_chat_messages') THEN
    CREATE POLICY ai_chat_messages_tenant_isolation ON ai_chat_messages
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- refresh_tokens
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'refresh_tokens_tenant_isolation' AND tablename = 'refresh_tokens') THEN
    CREATE POLICY refresh_tokens_tenant_isolation ON refresh_tokens
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- ingest_sweep_logs
ALTER TABLE ingest_sweep_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingest_sweep_logs FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ingest_sweep_logs_tenant_isolation' AND tablename = 'ingest_sweep_logs') THEN
    CREATE POLICY ingest_sweep_logs_tenant_isolation ON ingest_sweep_logs
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- ============================================================================
-- SPECIAL CASE: agent_client_access (two organisation columns)
-- Allow access if EITHER agentOrganisationId or clientOrganisationId matches.
-- ============================================================================

ALTER TABLE agent_client_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_client_access FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'agent_client_access_tenant_isolation' AND tablename = 'agent_client_access') THEN
    CREATE POLICY agent_client_access_tenant_isolation ON agent_client_access
      FOR ALL
      USING (
        "agentOrganisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "agentOrganisationId")
        OR "clientOrganisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "clientOrganisationId")
      )
      WITH CHECK (
        "agentOrganisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "agentOrganisationId")
        OR "clientOrganisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "clientOrganisationId")
      );
  END IF;
END $guard$;

-- ============================================================================
-- SPECIAL CASE: security_audit_log (nullable organisationId)
-- Allow access when organisationId matches OR is NULL (system events).
-- ============================================================================

ALTER TABLE security_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_log FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'security_audit_log_tenant_isolation' AND tablename = 'security_audit_log') THEN
    CREATE POLICY security_audit_log_tenant_isolation ON security_audit_log
      FOR ALL
      USING (
        organisation_id IS NULL
        OR organisation_id = COALESCE(NULLIF(current_setting('app.current_org', true), ''), organisation_id)
      )
      WITH CHECK (
        organisation_id IS NULL
        OR organisation_id = COALESCE(NULLIF(current_setting('app.current_org', true), ''), organisation_id)
      );
  END IF;
END $guard$;

-- ============================================================================
-- NOTE: Tables intentionally excluded from RLS:
--   - organisations: Top-level entity, not tenant-scoped
--   - period_snapshots: Cross-tenant verification (design choice)
--   - learn_courses / learn_lessons: Global content, not tenant-scoped
--   - ato_monitor_hashes: Global ATO reference data
-- ============================================================================
