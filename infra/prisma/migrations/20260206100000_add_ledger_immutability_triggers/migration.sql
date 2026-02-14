-- Ledger Immutability Triggers
--
-- Enforce append-only semantics on ledger_entries at the database level.
-- This prevents any UPDATE or DELETE operations, regardless of application code.
-- Only INSERT is allowed, making the ledger a true append-only log.
--
-- NOTE: DROP TRIGGER IF EXISTS before CREATE makes this idempotent.
-- CREATE OR REPLACE FUNCTION is already idempotent.

-- Trigger function: raises exception on any UPDATE or DELETE attempt
CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries is append-only: % not allowed', TG_OP;
END;
$$ LANGUAGE plpgsql;

-- Block UPDATE on ledger_entries (idempotent: drop first)
DROP TRIGGER IF EXISTS ledger_entries_no_update ON ledger_entries;
CREATE TRIGGER ledger_entries_no_update
  BEFORE UPDATE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

-- Block DELETE on ledger_entries (idempotent: drop first)
DROP TRIGGER IF EXISTS ledger_entries_no_delete ON ledger_entries;
CREATE TRIGGER ledger_entries_no_delete
  BEFORE DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
