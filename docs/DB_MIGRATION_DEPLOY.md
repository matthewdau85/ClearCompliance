# Database migration & deploy procedure

How to apply the Prisma migrations to a database. Read this before pointing `migrate` at anything that holds real data.

## Context — what was repaired (2026-06-08)

The migration history had drifted badly from `schema.prisma` (the app's source of truth): a bogus `20260226` migration rebuilt `LedgerEntryType` with the wrong values and failed on a fresh DB, and two whole tables (`employees`, `stp_events`) plus ~35 columns and several enum values only ever existed via `prisma db push`. That meant **a fresh database could not be built from the migrations at all.**

This was fixed: `20260226` was neutralised, and a single `20260608070530_reconcile_schema_drift` migration now captures everything that was missing. It is **verified** that a blank Postgres 16 reproduces `schema.prisma` exactly from the migration chain (a `migrate dev` diff afterwards is empty).

Two consequences drive everything below:

- The reconcile migration contains **drop-and-recreate** steps (e.g. the `ato_monitor_*` snake_case→camelCase rename, `security_audit_log.severity`). These are **safe on an empty database but destructive on a populated one.**
- Any database that was previously managed with `db push` already has the final schema but **no record** of these migrations.

So a **fresh** database just runs the migrations; an **existing/populated** database must be **baselined** (migrations marked as already-applied, never run).

---

## Path A — Fresh database (Neon / Vercel) — the trial deploy

This is the normal case for the trial. The migrations build the schema from scratch; nothing is destructive because there's no data.

```bash
# 1. Point DATABASE_URL (and DIRECT_URL if your schema uses it) at the new empty DB.
#    Neon: use the DIRECT (non-pooled) URL for migrations.
export DATABASE_URL="postgresql://USER:PASS@HOST/DB?sslmode=require"

# 2. Apply the whole history.
pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma

# 3. Confirm.
pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma     # -> "Database schema is up to date!"
```

That's it. (We proved this end-to-end on local Postgres 16; the chain ends with `…reconcile_schema_drift`.) Then generate the client and run normally:

```bash
pnpm run prisma:generate
```

> On Vercel, run `prisma migrate deploy` as a build/release step against `DIRECT_URL`, not at runtime — never auto-migrate from a serverless cold start.

---

## Path B — Baseline an existing, populated database

Use this **only** for a database that already has the schema + data (e.g. your current dev/staging DB built with `db push`) and you want it to start tracking migrations. **Do not run the reconcile migration against it** — baseline instead.

### B1. Back up first (non-negotiable)

```bash
pg_dump "$PROD_DATABASE_URL" --format=custom --file=backup_$(date +%Y%m%d_%H%M%S).dump
```

### B2. Confirm the DB already matches `schema.prisma` (the safety gate)

If this diff is **empty**, the DB is at the migrations' end-state and baselining is safe. If it prints SQL, there is real drift to resolve *before* baselining — stop and investigate.

```bash
pnpm exec prisma migrate diff \
  --from-url "$PROD_DATABASE_URL" \
  --to-schema-datamodel infra/prisma/schema.prisma \
  --script
# expect: "-- This is an empty migration." (or no statements)
```

### B3. See what the DB already records

```bash
DATABASE_URL="$PROD_DATABASE_URL" pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma
```

- If it says the `_prisma_migrations` table is empty / not found → none are recorded; mark them all (B4).
- If some are already recorded as applied → mark only the **remaining** ones.

### B4. Mark every migration as applied (records them WITHOUT running their SQL)

```bash
export DATABASE_URL="$PROD_DATABASE_URL"
for m in $(ls infra/prisma/migrations | grep -vx migration_lock.toml); do
  pnpm exec prisma migrate resolve --applied "$m" --schema=infra/prisma/schema.prisma || true
done
```

(`|| true` so already-recorded migrations don't stop the loop.)

### B5. Verify

```bash
DATABASE_URL="$PROD_DATABASE_URL" pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma
# -> "Database schema is up to date!" and no pending migrations
```

From now on, that database is migration-tracked: future changes ship as new migrations applied with `migrate deploy`.

### Rollback

If anything looks wrong before you trust it: `pg_restore --clean --dbname="$PROD_DATABASE_URL" backup_*.dump`. `migrate resolve` only writes to the `_prisma_migrations` bookkeeping table (it doesn't touch your data), so baselining itself is low-risk — but the backup is there regardless.

---

## Still held / not in the deploy

- **`_migrations_hold/20260607000000_deprecate_plaintext_tfn`** — the plaintext-TFN column drop. Kept out of `infra/prisma/migrations/` deliberately. Do **not** restore it until the `sbrXmlService` (and `tfnService` read/migrate) paths are refactored to use the *decrypted* TFN, and `tfn` is removed from `schema.prisma`. Restoring it now would (a) drift from the schema and (b) leave the STP XML emitting empty `<TFN>`.
- **Dropped performance indexes** — the reconcile dropped some hand-added `idx_*` indexes that aren't in `schema.prisma`. If you want them, add them back as `@@index(...)` in `schema.prisma` and create a normal migration.

## Quick reference

| Situation | Command |
|---|---|
| New empty DB (Neon/Vercel/local) | `prisma migrate deploy` |
| Existing DB with data, no tracking | back up → `migrate diff` (expect empty) → loop `migrate resolve --applied` → `migrate status` |
| Check state | `prisma migrate status` |
| Confirm DB == schema | `prisma migrate diff --from-url <db> --to-schema-datamodel infra/prisma/schema.prisma --script` |
| Regenerate client | `pnpm run prisma:generate` |
