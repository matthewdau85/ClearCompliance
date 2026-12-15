-- ============================================================================
-- RLS policy coverage for the 12 tenant-scoped tables that had none
-- (security hardening PR, Nov 2026; audit verified against live main
-- d7e5d69: 26 tables had policies, these 12 did not)
--
-- OVERLAP WITH DRAFT PR #145: #145 contains an identical migration
-- (20261129000000_gap4_rls_missing_tables). Merge #145 first, then drop
-- this migration on rebase — or drop #145's. Do NOT apply both.
-- ============================================================================
--
-- WHY: the two RLS migrations (20260205100000, 20260214000000,
-- 20260220100000) created policies on 26 tables, but 12 of the 36
-- tenant-scoped models in middleware/tenantIsolation.ts had NO policy at
-- all — including `employees` and `stp_events`, the two tables that carry
-- TFNs and other employee PII. A table with no policy is not "fail-open",
-- it is simply unprotected at the DB layer.
--
-- HONEST STATUS — READ THIS BEFORE CLAIMING RLS IS ENFORCED:
-- These policies use the SAME fail-open predicate as the other 26
-- (`COALESCE(NULLIF(current_setting('app.current_org', true), ''),
-- "organisationId")`), so when the application has not set
-- `app.current_org` the predicate reduces to `organisationId =
-- organisationId` and the policy permits everything. That is deliberate
-- and unchanged by this migration: the application still does not set the
-- variable on every session (see utils/rlsTransaction.ts — only the TFN
-- paths set it today), so flipping these 12 tables to fail-closed now
-- would break every query against them. This migration closes the
-- *coverage* gap (every tenant-scoped table now has a policy); the
-- *enforcement* gap is closed by the parked fail-closed migration in
-- _migrations_hold/20261129000000_rls_fail_closed_policies — DO NOT apply
-- that one until the activation checklist in
-- docs/assessments/RLS_ACTIVATION_PLAN.md is complete.
--
-- Idempotent: each CREATE POLICY is guarded on pg_policies, matching the
-- pattern of the earlier RLS migrations.
--
-- employees
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE employees FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'employees_tenant_isolation' AND tablename = 'employees') THEN
    CREATE POLICY employees_tenant_isolation ON employees
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- stp_events
ALTER TABLE stp_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE stp_events FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'stp_events_tenant_isolation' AND tablename = 'stp_events') THEN
    CREATE POLICY stp_events_tenant_isolation ON stp_events
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- mfa_secrets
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

-- mfa_recovery_codes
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

-- webauthn_credentials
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

-- outbound_payments
ALTER TABLE outbound_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbound_payments FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'outbound_payments_tenant_isolation' AND tablename = 'outbound_payments') THEN
    CREATE POLICY outbound_payments_tenant_isolation ON outbound_payments
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- payment_events
ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'payment_events_tenant_isolation' AND tablename = 'payment_events') THEN
    CREATE POLICY payment_events_tenant_isolation ON payment_events
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- trust_holds
ALTER TABLE trust_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE trust_holds FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'trust_holds_tenant_isolation' AND tablename = 'trust_holds') THEN
    CREATE POLICY trust_holds_tenant_isolation ON trust_holds
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- subscriptions
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'subscriptions_tenant_isolation' AND tablename = 'subscriptions') THEN
    CREATE POLICY subscriptions_tenant_isolation ON subscriptions
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- billing_invoices
ALTER TABLE billing_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_invoices FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'billing_invoices_tenant_isolation' AND tablename = 'billing_invoices') THEN
    CREATE POLICY billing_invoices_tenant_isolation ON billing_invoices
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- refund_verifications
ALTER TABLE refund_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_verifications FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'refund_verifications_tenant_isolation' AND tablename = 'refund_verifications') THEN
    CREATE POLICY refund_verifications_tenant_isolation ON refund_verifications
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;

-- sbr_submissions
ALTER TABLE sbr_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sbr_submissions FORCE ROW LEVEL SECURITY;
DO $guard$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'sbr_submissions_tenant_isolation' AND tablename = 'sbr_submissions') THEN
    CREATE POLICY sbr_submissions_tenant_isolation ON sbr_submissions
      FOR ALL
      USING ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"))
      WITH CHECK ("organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId"));
  END IF;
END $guard$;
