-- ============================================================================
-- C9 — DETERMINISTIC AUDIT-CHAIN ORDERING  (audit_logs.seq)
-- ============================================================================
--
-- !! REVIEW BEFORE RUNNING AGAINST A POPULATED DATABASE !!
--
-- WHY: The hash chain was ordered by `createdAt` with NO tiebreaker. Postgres
-- now() is transaction-scoped, so every audit row written inside the same
-- transaction shares an identical `createdAt`. With ties, both the write-side
-- "find previous event" query and verifyChain's ordering were non-deterministic,
-- so a perfectly intact chain could VERIFY AS TAMPERED (false positive).
--
-- FIX: a monotonic, gap-tolerant BIGSERIAL `seq` assigned at INSERT time. Both
-- the chain writer (previous = max seq) and verifyChain (ascending seq) now use
-- it, giving a single, stable, insertion-true order.
--
-- POPULATED DB NOTE: BIGSERIAL backfills existing rows in physical (insertion)
-- order, which for this append-only table matches chronological order. If you
-- need to be certain, re-number existing rows by (createdAt, id) BEFORE relying
-- on the chain — see the optional backfill block (commented) below.
-- ----------------------------------------------------------------------------

ALTER TABLE "audit_logs" ADD COLUMN "seq" BIGSERIAL;

-- Optional, for an already-populated table — re-number deterministically by
-- (createdAt, id) so historical ordering is reproducible. Safe to run once.
-- UPDATE "audit_logs" a
--    SET "seq" = s.rn
--   FROM (
--     SELECT id, row_number() OVER (ORDER BY "createdAt" ASC, "id" ASC) AS rn
--       FROM "audit_logs"
--   ) s
--  WHERE a.id = s.id;
-- SELECT setval(pg_get_serial_sequence('audit_logs', 'seq'),
--               COALESCE((SELECT max("seq") FROM "audit_logs"), 1));

CREATE UNIQUE INDEX "audit_logs_seq_key" ON "audit_logs"("seq");
CREATE INDEX "audit_logs_organisationId_seq_idx" ON "audit_logs"("organisationId", "seq");
