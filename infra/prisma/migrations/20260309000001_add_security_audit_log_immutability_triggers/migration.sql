-- SecurityAuditLog Immutability Triggers
--
-- Enforce append-only semantics on security_audit_log at the database level.
-- Matches the pattern used for audit_logs (20260306000000) and ledger_entries (20260206100000).
--
-- Security audit ref: SECURITY_ARCHITECTURE_AUDIT.md §4 Finding #5

-- Trigger function: raises exception on any UPDATE or DELETE attempt
CREATE OR REPLACE FUNCTION prevent_security_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_log is append-only: % not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

-- Block UPDATE on security_audit_log (idempotent: drop first)
DROP TRIGGER IF EXISTS security_audit_log_no_update ON security_audit_log;
CREATE TRIGGER security_audit_log_no_update
  BEFORE UPDATE ON security_audit_log
  FOR EACH ROW EXECUTE FUNCTION prevent_security_audit_log_mutation();

-- Block DELETE on security_audit_log (idempotent: drop first)
DROP TRIGGER IF EXISTS security_audit_log_no_delete ON security_audit_log;
CREATE TRIGGER security_audit_log_no_delete
  BEFORE DELETE ON security_audit_log
  FOR EACH ROW EXECUTE FUNCTION prevent_security_audit_log_mutation();
