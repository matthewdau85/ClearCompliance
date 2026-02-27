-- Audit Log Immutability Triggers
--
-- Enforce append-only semantics on audit_logs at the database level.
-- This prevents any UPDATE or DELETE operations, regardless of application code.
-- Only INSERT is allowed, making the audit log a true append-only record.
--
-- Previously, AuditLog immutability was enforced only by Prisma middleware.
-- This migration adds database-level enforcement as defence-in-depth,
-- matching the pattern already used for ledger_entries.
--
-- NOTE: DROP TRIGGER IF EXISTS before CREATE makes this idempotent.
-- CREATE OR REPLACE FUNCTION is already idempotent.

-- Trigger function: raises exception on any UPDATE or DELETE attempt
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only: % not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

-- Block UPDATE on audit_logs (idempotent: drop first)
DROP TRIGGER IF EXISTS audit_logs_no_update ON audit_logs;
CREATE TRIGGER audit_logs_no_update
  BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

-- Block DELETE on audit_logs (idempotent: drop first)
DROP TRIGGER IF EXISTS audit_logs_no_delete ON audit_logs;
CREATE TRIGGER audit_logs_no_delete
  BEFORE DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();
