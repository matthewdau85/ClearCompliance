-- ============================================================================
-- C3 — DROP PLAINTEXT TFN COLUMN  (employees.tfn)
-- ============================================================================
--
-- !! REQUIRES HUMAN REVIEW BEFORE RUNNING AGAINST ANY DATABASE WITH REAL DATA !!
--
-- WHY: TFNs must never be stored in plaintext (Privacy (Tax File Number)
-- Rule 2015 / APP 11). The application now writes TFNs only to the encrypted
-- columns (`tfnEncrypted` + `tfnMasked`); the plaintext `tfn` column is
-- deprecated and removed here.
--
-- BEFORE APPLYING:
--   1. Run the application-level migration to encrypt any residual plaintext
--      TFNs:  TfnService.migrateOrgTFNs(orgId)  (route: POST /stp/tfn-migrate)
--      for EVERY organisation. SQL cannot encrypt — it needs the app key.
--   2. When you apply this drop, ALSO:
--        - remove the `tfn` field from `model Employee` in schema.prisma, and
--        - remove the plaintext read-fallback in tfnService.retrieveEmployeeTFN
--          and the plaintext branch in tfnService.migrateOrgTFNs,
--      otherwise Prisma will report drift / the client will reference a column
--      that no longer exists.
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
