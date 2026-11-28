-- ============================================================================
-- C3 — DROP PLAINTEXT TFN COLUMN  (employees.tfn)
-- Promoted from _migrations_hold/20260607000000_deprecate_plaintext_tfn
-- (same guard + DROP; header updated — the code changes in step 2 ship
-- in this PR and the pre-deploy step 1 must run on the current release).
-- ============================================================================
--
-- !! REQUIRES HUMAN REVIEW BEFORE RUNNING AGAINST ANY DATABASE WITH REAL DATA !!
--
-- WHY: TFNs must never be stored in plaintext (Privacy (Tax File Number)
-- Rule 2015 / APP 11). The application now writes TFNs only to the encrypted
-- columns (`tfnEncrypted` + `tfnMasked`); the plaintext `tfn` column is
-- deprecated and removed here.
--
-- BEFORE APPLYING — PRE-DEPLOY CHECKLIST (see docs/assessments/GAP4_RLS_TFN_CLOSURE.md):
--   1. Run the application-level migration to encrypt any residual plaintext
--      TFNs:  TfnService.migrateOrgTFNs(orgId)  (route: POST /stp/tfn-migrate)
--      for EVERY organisation, on the CURRENT release (which still has that
--      method and route). SQL cannot encrypt — it needs the app key.
--      Do this BEFORE deploying this PR: this PR REMOVES migrateOrgTFNs and
--      the /stp/tfn-migrate route, so after deploy there is no code path
--      left that can encrypt a residual plaintext TFN.
--   2. Confirm the guard count is zero (no employee has tfn set with
--      tfnEncrypted null). The guard below aborts the migration if it is
--      not, so data cannot be lost silently — but check first, do not rely
--      on a failed deploy to tell you.
--   3. Back up the database. This drop is not reversible from the
--      migration alone (the column and its contents are gone).
--
-- CODE CHANGES THAT SHIP WITH THIS MIGRATION (same PR, same deploy):
--   - `tfn` field removed from `model Employee` in schema.prisma;
--   - plaintext read-fallback removed from tfnService.retrieveEmployeeTFN;
--   - `tfn: null` writes removed from tfnService.storeEmployeeTFN and
--     stpService.createEmployee (Prisma errors on unknown fields);
--   - TfnService.migrateOrgTFNs and POST /stp/tfn-migrate removed
--     (their only input — the plaintext column — no longer exists);
--   - the parked copy of this migration is deleted from _migrations_hold/.
--   The pre-existing writers already never wrote a non-null plaintext TFN
--   (storeEmployeeTFN and createEmployee both wrote `tfn: null`), so the
--   column is write-dead; only the retrieve fallback still read it.
--
-- The guard below ABORTS the migration if any employee still has a plaintext
-- TFN that has not been encrypted, so data cannot be lost silently.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  unmigrated_count integer;
BEGIN
  SELECT count(*)
    INTO unmigrated_count
    FROM "employees"
   WHERE "tfn" IS NOT NULL
     AND "tfnEncrypted" IS NULL;

  IF unmigrated_count > 0 THEN
    RAISE EXCEPTION
      'Refusing to drop employees.tfn: % employee(s) still have an un-encrypted plaintext TFN. Run TfnService.migrateOrgTFNs for all organisations first.',
      unmigrated_count;
  END IF;
END $$;

ALTER TABLE "employees" DROP COLUMN IF EXISTS "tfn";
