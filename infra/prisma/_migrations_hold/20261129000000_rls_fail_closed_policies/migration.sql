-- ============================================================================
-- PARKED — DO NOT APPLY. FAIL-CLOSED RLS POLICIES (gap 4 activation)
-- ============================================================================
--
-- !! DO NOT MOVE THIS INTO migrations/ UNTIL THE ACTIVATION CHECKLIST IN
-- !! docs/assessments/GAP4_RLS_TFN_CLOSURE.md IS COMPLETE. APPLYING IT NOW
-- !! BREAKS THE APPLICATION: the app does not yet set `app.current_org`
-- !! on every session, and with these policies an unset variable denies
-- !! EVERY row (that is the point — fail closed), so all tenant queries
-- !! would return zero rows / reject all writes.
--
-- WHAT THIS DOES: drops each `<table>_tenant_isolation` policy and
-- recreates it fail-closed. The predicate is
--   "organisationId" = NULLIF(current_setting('app.current_org', true), '')
-- `current_setting(..., true)` returns NULL when the variable is unset
-- (instead of erroring), NULLIF turns an empty string into NULL, and
-- `organisationId = NULL` is NULL — never true — so an unset or empty
-- variable denies all rows on read and rejects all writes (WITH CHECK).
-- When the variable IS set to an org id, the predicate is exactly
-- `organisationId = '<that org>'`.
--
-- COVERS: all 38 tables that have a tenant-isolation policy after PR gap-4
-- (26 pre-existing + 12 added by 20261129000000_gap4_rls_missing_tables).
--
-- ACTIVATION BLOCKERS (all must be done first — see the closure doc):
--   1. The application must set `app.current_org` (SET LOCAL / set_config
--      with is_local=true) at the start of EVERY transaction that touches
--      a tenant table, on every path: HTTP requests, scheduler jobs,
--      demo seed/reset, CLI scripts. `utils/rlsTransaction.ts` is the
--      helper; it is only wired into the TFN paths today.
--   2. Pre-auth lookups that run with NO tenant context must NOT go
--      through the RLS-enforced role: User lookup by email/id at
--      login/signup/refresh, RefreshToken lookup by tokenHash, and the
--      ConnectorIntegration lookup by externalTenantId in the OAuth
--      callback. With fail-closed policies those return zero rows and
--      login/refresh/OAuth break. They need a separate BYPASSRLS service
--      role (or equivalent) used ONLY for those keyed lookups.
--   3. `prisma.$queryRaw` / `$executeRaw` bypass the Prisma tenant
--      middleware entirely; audit every raw query for an explicit
--      organisationId filter before activation.
--   4. Prove it on a real Postgres (staging, synthetic data only):
--      unset variable -> zero rows; variable set to org A -> only org A
--      rows; cross-tenant insert rejected. Then, and only then, move this
--      file into migrations/ with a fresh timestamp and deploy.
--
-- Idempotent: DROP is guarded on pg_policies; safe to re-run after a
-- partial apply.
--
-- accounts
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'accounts_tenant_isolation' AND tablename = 'accounts') THEN
    DROP POLICY accounts_tenant_isolation ON accounts;
  END IF;
  CREATE POLICY accounts_tenant_isolation ON accounts
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- agent_client_access
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'agent_client_access_tenant_isolation' AND tablename = 'agent_client_access') THEN
    DROP POLICY agent_client_access_tenant_isolation ON agent_client_access;
  END IF;
  CREATE POLICY agent_client_access_tenant_isolation ON agent_client_access
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- ai_anomaly_alerts
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_anomaly_alerts_tenant_isolation' AND tablename = 'ai_anomaly_alerts') THEN
    DROP POLICY ai_anomaly_alerts_tenant_isolation ON ai_anomaly_alerts;
  END IF;
  CREATE POLICY ai_anomaly_alerts_tenant_isolation ON ai_anomaly_alerts
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- ai_chat_messages
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ai_chat_messages_tenant_isolation' AND tablename = 'ai_chat_messages') THEN
    DROP POLICY ai_chat_messages_tenant_isolation ON ai_chat_messages;
  END IF;
  CREATE POLICY ai_chat_messages_tenant_isolation ON ai_chat_messages
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- alerts
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'alerts_tenant_isolation' AND tablename = 'alerts') THEN
    DROP POLICY alerts_tenant_isolation ON alerts;
  END IF;
  CREATE POLICY alerts_tenant_isolation ON alerts
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- audit_logs
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'audit_logs_tenant_isolation' AND tablename = 'audit_logs') THEN
    DROP POLICY audit_logs_tenant_isolation ON audit_logs;
  END IF;
  CREATE POLICY audit_logs_tenant_isolation ON audit_logs
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- bas_returns
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'bas_returns_tenant_isolation' AND tablename = 'bas_returns') THEN
    DROP POLICY bas_returns_tenant_isolation ON bas_returns;
  END IF;
  CREATE POLICY bas_returns_tenant_isolation ON bas_returns
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- billing_invoices
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'billing_invoices_tenant_isolation' AND tablename = 'billing_invoices') THEN
    DROP POLICY billing_invoices_tenant_isolation ON billing_invoices;
  END IF;
  CREATE POLICY billing_invoices_tenant_isolation ON billing_invoices
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- connector_account_mappings
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_account_mappings_tenant_isolation' AND tablename = 'connector_account_mappings') THEN
    DROP POLICY connector_account_mappings_tenant_isolation ON connector_account_mappings;
  END IF;
  CREATE POLICY connector_account_mappings_tenant_isolation ON connector_account_mappings
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- connector_credentials
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_credentials_tenant_isolation' AND tablename = 'connector_credentials') THEN
    DROP POLICY connector_credentials_tenant_isolation ON connector_credentials;
  END IF;
  CREATE POLICY connector_credentials_tenant_isolation ON connector_credentials
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- connector_integrations
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_integrations_tenant_isolation' AND tablename = 'connector_integrations') THEN
    DROP POLICY connector_integrations_tenant_isolation ON connector_integrations;
  END IF;
  CREATE POLICY connector_integrations_tenant_isolation ON connector_integrations
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- connector_sync_logs
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'connector_sync_logs_tenant_isolation' AND tablename = 'connector_sync_logs') THEN
    DROP POLICY connector_sync_logs_tenant_isolation ON connector_sync_logs;
  END IF;
  CREATE POLICY connector_sync_logs_tenant_isolation ON connector_sync_logs
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- employees
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'employees_tenant_isolation' AND tablename = 'employees') THEN
    DROP POLICY employees_tenant_isolation ON employees;
  END IF;
  CREATE POLICY employees_tenant_isolation ON employees
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- evidence_packs
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'evidence_packs_tenant_isolation' AND tablename = 'evidence_packs') THEN
    DROP POLICY evidence_packs_tenant_isolation ON evidence_packs;
  END IF;
  CREATE POLICY evidence_packs_tenant_isolation ON evidence_packs
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- idempotency_records
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'idempotency_records_tenant_isolation' AND tablename = 'idempotency_records') THEN
    DROP POLICY idempotency_records_tenant_isolation ON idempotency_records;
  END IF;
  CREATE POLICY idempotency_records_tenant_isolation ON idempotency_records
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- incidents
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'incidents_tenant_isolation' AND tablename = 'incidents') THEN
    DROP POLICY incidents_tenant_isolation ON incidents;
  END IF;
  CREATE POLICY incidents_tenant_isolation ON incidents
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- ingest_sweep_logs
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ingest_sweep_logs_tenant_isolation' AND tablename = 'ingest_sweep_logs') THEN
    DROP POLICY ingest_sweep_logs_tenant_isolation ON ingest_sweep_logs;
  END IF;
  CREATE POLICY ingest_sweep_logs_tenant_isolation ON ingest_sweep_logs
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- learn_certificates
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'learn_certificates_tenant_isolation' AND tablename = 'learn_certificates') THEN
    DROP POLICY learn_certificates_tenant_isolation ON learn_certificates;
  END IF;
  CREATE POLICY learn_certificates_tenant_isolation ON learn_certificates
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- learn_progress
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'learn_progress_tenant_isolation' AND tablename = 'learn_progress') THEN
    DROP POLICY learn_progress_tenant_isolation ON learn_progress;
  END IF;
  CREATE POLICY learn_progress_tenant_isolation ON learn_progress
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- ledger_entries
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'ledger_entries_tenant_isolation' AND tablename = 'ledger_entries') THEN
    DROP POLICY ledger_entries_tenant_isolation ON ledger_entries;
  END IF;
  CREATE POLICY ledger_entries_tenant_isolation ON ledger_entries
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- mfa_recovery_codes
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mfa_recovery_codes_tenant_isolation' AND tablename = 'mfa_recovery_codes') THEN
    DROP POLICY mfa_recovery_codes_tenant_isolation ON mfa_recovery_codes;
  END IF;
  CREATE POLICY mfa_recovery_codes_tenant_isolation ON mfa_recovery_codes
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- mfa_secrets
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'mfa_secrets_tenant_isolation' AND tablename = 'mfa_secrets') THEN
    DROP POLICY mfa_secrets_tenant_isolation ON mfa_secrets;
  END IF;
  CREATE POLICY mfa_secrets_tenant_isolation ON mfa_secrets
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- obligations
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'obligations_tenant_isolation' AND tablename = 'obligations') THEN
    DROP POLICY obligations_tenant_isolation ON obligations;
  END IF;
  CREATE POLICY obligations_tenant_isolation ON obligations
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- outbound_payments
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'outbound_payments_tenant_isolation' AND tablename = 'outbound_payments') THEN
    DROP POLICY outbound_payments_tenant_isolation ON outbound_payments;
  END IF;
  CREATE POLICY outbound_payments_tenant_isolation ON outbound_payments
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- payment_events
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payment_events_tenant_isolation' AND tablename = 'payment_events') THEN
    DROP POLICY payment_events_tenant_isolation ON payment_events;
  END IF;
  CREATE POLICY payment_events_tenant_isolation ON payment_events
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- payto_agreements
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_agreements_tenant_isolation' AND tablename = 'payto_agreements') THEN
    DROP POLICY payto_agreements_tenant_isolation ON payto_agreements;
  END IF;
  CREATE POLICY payto_agreements_tenant_isolation ON payto_agreements
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- payto_payments
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payto_payments_tenant_isolation' AND tablename = 'payto_payments') THEN
    DROP POLICY payto_payments_tenant_isolation ON payto_payments;
  END IF;
  CREATE POLICY payto_payments_tenant_isolation ON payto_payments
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- periods
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'periods_tenant_isolation' AND tablename = 'periods') THEN
    DROP POLICY periods_tenant_isolation ON periods;
  END IF;
  CREATE POLICY periods_tenant_isolation ON periods
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- refresh_tokens
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'refresh_tokens_tenant_isolation' AND tablename = 'refresh_tokens') THEN
    DROP POLICY refresh_tokens_tenant_isolation ON refresh_tokens;
  END IF;
  CREATE POLICY refresh_tokens_tenant_isolation ON refresh_tokens
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- refund_verifications
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'refund_verifications_tenant_isolation' AND tablename = 'refund_verifications') THEN
    DROP POLICY refund_verifications_tenant_isolation ON refund_verifications;
  END IF;
  CREATE POLICY refund_verifications_tenant_isolation ON refund_verifications
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- regulator_tokens
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'regulator_tokens_tenant_isolation' AND tablename = 'regulator_tokens') THEN
    DROP POLICY regulator_tokens_tenant_isolation ON regulator_tokens;
  END IF;
  CREATE POLICY regulator_tokens_tenant_isolation ON regulator_tokens
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- sbr_submissions
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'sbr_submissions_tenant_isolation' AND tablename = 'sbr_submissions') THEN
    DROP POLICY sbr_submissions_tenant_isolation ON sbr_submissions;
  END IF;
  CREATE POLICY sbr_submissions_tenant_isolation ON sbr_submissions
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- security_audit_log
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'security_audit_log_tenant_isolation' AND tablename = 'security_audit_log') THEN
    DROP POLICY security_audit_log_tenant_isolation ON security_audit_log;
  END IF;
  CREATE POLICY security_audit_log_tenant_isolation ON security_audit_log
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- stp_events
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'stp_events_tenant_isolation' AND tablename = 'stp_events') THEN
    DROP POLICY stp_events_tenant_isolation ON stp_events;
  END IF;
  CREATE POLICY stp_events_tenant_isolation ON stp_events
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- subscriptions
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'subscriptions_tenant_isolation' AND tablename = 'subscriptions') THEN
    DROP POLICY subscriptions_tenant_isolation ON subscriptions;
  END IF;
  CREATE POLICY subscriptions_tenant_isolation ON subscriptions
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- trust_holds
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'trust_holds_tenant_isolation' AND tablename = 'trust_holds') THEN
    DROP POLICY trust_holds_tenant_isolation ON trust_holds;
  END IF;
  CREATE POLICY trust_holds_tenant_isolation ON trust_holds
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- users
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'users_tenant_isolation' AND tablename = 'users') THEN
    DROP POLICY users_tenant_isolation ON users;
  END IF;
  CREATE POLICY users_tenant_isolation ON users
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;

-- webauthn_credentials
DO $guard$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'webauthn_credentials_tenant_isolation' AND tablename = 'webauthn_credentials') THEN
    DROP POLICY webauthn_credentials_tenant_isolation ON webauthn_credentials;
  END IF;
  CREATE POLICY webauthn_credentials_tenant_isolation ON webauthn_credentials
    FOR ALL
    USING ("organisationId" = NULLIF(current_setting('app.current_org', true), ''))
    WITH CHECK ("organisationId" = NULLIF(current_setting('app.current_org', true), ''));
END $guard$;
