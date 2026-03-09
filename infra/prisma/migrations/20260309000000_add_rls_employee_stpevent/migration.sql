-- Add Row-Level Security to Employee and StpEvent tables.
-- These tables have organisationId but were missing RLS policies.
-- Follows the same pattern as 20260220100000_extend_rls_all_tenant_models.
--
-- Security audit ref: SECURITY_ARCHITECTURE_AUDIT.md §4 Finding #4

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
