# Database migration and release procedure

## Supported fresh-install target

As verified on 2 January 2027, use a dedicated PostgreSQL database with the default public schema (explicit schema=public in the Prisma URL). Historical migrations 20260227000000 and 20260227000001 query public by name. A non-public schema in a shared database is not a supported fresh-install target: the latter migration fails with P3018 / PostgreSQL 42710.

All 41 unchanged migrations applied on a dedicated PostgreSQL 17.4 database; redeploy reported no pending migrations; migration status was up to date. The authenticated integration fixture passed on that migrated database. This evidence is limited to a fresh synthetic database and its test role. It does not certify non-owner RLS enforcement, populated upgrades, or rollback.

## Fresh disposable database

1. Provision a new empty local PostgreSQL database, not a schema inside a shared database.
2. Set DATABASE_URL explicitly in an isolated shell to that database, with schema=public. Never print credentials.
3. Apply the unchanged migration chain and confirm status.

```sh
pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma
pnpm exec prisma migrate status --schema=infra/prisma/schema.prisma
pnpm prisma:generate
```

For the authenticated test fixture, see [Aegis rehearsal](AEGIS_REHEARSAL.md). CI uses a disposable PostgreSQL service. For a release database, use an approved direct connection (not a pooler), backup and release procedure. Do not run migrations at runtime or on serverless cold starts.

## Existing or populated database

Stop before migrating or baselining. The 2026-06-08 reconciliation migration contains destructive drop-and-recreate operations when used on populated data. Earlier history also had schema drift from schema push. A schema-only match is insufficient to prove migration-only controls or data transformations.

Required evidence:

- Exact deployed commit, database and schema, current migration ledger and checksums.
- Verified backup and restore rehearsal into a separate disposable database.
- Schema comparison, data reconciliation and checks for migration-only constraints, RLS, grants, triggers and indexes.
- Explicitly reviewed upgrade or baseline plan, approved migration IDs and rollback procedure.

Never bulk-mark migrations as applied, ignore errors, or change previously applied SQL to make checks pass. Preserve the failed database and logs. Recovery from a partially applied migration requires investigation and an approved migration-specific repair; running schema push is not equivalent to migration deployment.

## Held migration and known limitations

- Keep `_migrations_hold/20260607000000_deprecate_plaintext_tfn` outside the active migration directory until encrypted TFN handling and schema changes are verified. Do not restore or execute it here.
- Previously dropped performance indexes require explicit assessment and a new forward migration if still needed.
- Arbitrary non-public schema support requires a separately reviewed compatibility/baseline strategy; do not rewrite applied migration history.
- Verify non-owner RLS, migration-only immutability triggers, populated upgrade and rollback before production release.
