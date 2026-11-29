# Gap 4 closure — RLS, plaintext TFN (29 Nov 2026, draft PR)

> Status: draft, unmerged. Nothing in this document is a claim about a
> production system. The RLS/TFN-drop changes need a real Postgres test
> before production (see "Still open" below), and full repo CI must run
> before merge.

## 1. Why each part of the gap existed

### 1a. RLS inert (fail-open policies, variable never set)

Postgres RLS was added as migrations in Feb 2026
(`20260205100000_add_row_level_security`, `20260214000000`, `20260220100000`)
before the application had any mechanism to set the session variable the
policies key off. Every policy uses the predicate

```sql
"organisationId" = COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId")
```

When `app.current_org` is unset, `current_setting(..., true)` returns NULL,
the `COALESCE` falls back to `"organisationId"`, and the predicate becomes
`organisationId = organisationId` — true for every row. The migration
authors chose this deliberately (the Feb 20 migration's own comment says the
pattern "allows access when no tenant context is set (superuser/migration)"),
so the policies were defence-in-depth scaffolding, never enforcement.

Meanwhile the application grew the other way: tenant isolation is enforced
by the Prisma middleware in `apps/api-gateway/src/middleware/tenantIsolation.ts`
(default-deny via `AsyncLocalStorage`, set per request by
`tenantContextMiddleware`). That middleware is the only live enforcement, and
its own header comment said so ("PREPARED BUT NOT ACTIVE … Do not rely on
DB-level RLS"). Nothing ever bridged the two: Prisma's pooled client has no
per-request hook to run `SET LOCAL`, and `SET LOCAL` outside a transaction
is a no-op in Postgres, so there was no small place to put the call.

Two further coverage facts, verified against the migration SQL and
`schema.prisma` on main `a0c0d34`:

- The three RLS migrations cover **26 tables**. `TENANT_SCOPED_MODELS` in the
  middleware lists **36 models** — 12 of them had **no policy at all**:
  `employees`, `stp_events`, `mfa_secrets`, `mfa_recovery_codes`,
  `webauthn_credentials`, `outbound_payments`, `payment_events`,
  `trust_holds`, `subscriptions`, `billing_invoices`,
  `refund_verifications`, `sbr_submissions`. The two tables carrying TFNs
  were among the unprotected ones.
- The README claimed "DB-level tenant isolation (45 models)". No count in
  the repo supports 45: 26 tables have policies, 36 models are middleware-
  scoped. The claim was wrong in both directions.

### 1b. Plaintext TFN column live beside `tfnEncrypted`

`employees.tfn` predates encryption: TFNs were first stored in plaintext,
then `tfnEncrypted` (AES-256-GCM) + `tfnMasked` were added and all writers
were moved over (`TfnService.storeEmployeeTFN` and
`StpService.createEmployee` both write `tfn: null` — the column was already
write-dead). The column survived because the read side was never cut over:
`retrieveEmployeeTFN` selected `tfn` and fell back to it when
`tfnEncrypted` was null, and `migrateOrgTFNs` (route `POST /stp/tfn-migrate`)
was the only tool that could encrypt residual plaintext rows — SQL cannot
encrypt, it needs the app key. Dropping the column before every org had run
that migration would have destroyed un-encrypted TFNs, so the drop was
written (with a guard that aborts if any `tfn IS NOT NULL AND
tfnEncrypted IS NULL` row remains) and then parked in
`infra/prisma/_migrations_hold/20260607000000_deprecate_plaintext_tfn`,
where it sat. The existing test suite even asserted the fallback
("should fall back to plain text for pre-migration employees"), which
entrenched it.

### 1c. Log redaction (separate PR)

Pino redaction itself was already wired on main (audit fix H1):
`utils/logRedaction.ts` + the Fastify root logger in `server.ts` + the
standalone `utils/logger.ts` all redact `tfn`/`tfnEncrypted`/`taxFileNumber`,
passwords, tokens and auth headers. What was missing was (a) bank-account
and card fields, (b) deeply nested TFN paths (`*.tfn` only covers one level),
(c) some secret field names, and (d) any test proving redaction happens.
That is closed in the companion PR `fix/gap4-log-redaction`, not here.

## 2. What this PR changes

| File | Change |
|---|---|
| `infra/prisma/migrations/20261129000000_gap4_rls_missing_tables/migration.sql` | NEW. Fail-open policies (same pattern as the existing 26) for the 12 missing tables. Closes the *coverage* gap; deliberately does not change enforcement semantics. Idempotent (`pg_policies` guards). |
| `infra/prisma/_migrations_hold/20261129000000_rls_fail_closed_policies/migration.sql` | NEW, PARKED. Drops and recreates all 38 policies fail-closed (`organisationId = NULLIF(current_setting('app.current_org', true), '')` — unset/empty denies everything). **Do not apply** until §4 is done. |
| `apps/api-gateway/src/utils/rlsTransaction.ts` | NEW. `withTenantTransaction(prisma, orgId, fn)` — runs `fn` in a Prisma interactive transaction whose first statement is `SELECT set_config('app.current_org', $org, true)` (transaction-local; pinned to one pooled connection, cannot leak). Fails closed: missing/empty/non-string org throws before any DB call. |
| `apps/api-gateway/src/utils/rlsTransaction.test.ts` | NEW. Mocked-Prisma tests: `set_config` first with the org as a bound parameter, result/error propagation, fail-closed on null/undefined/''/whitespace/non-string, per-call org values. |
| `apps/api-gateway/src/services/tfnService.ts` | `storeEmployeeTFN` / `retrieveEmployeeTFN` run inside `withTenantTransaction` (TFN paths are now DB-enforced). Plaintext fallback removed; `retrieveEmployeeTFN` returns `null` when no encrypted TFN exists. `migrateOrgTFNs` removed (its only input is gone). |
| `apps/api-gateway/src/services/tfnService.test.ts` | Fallback test replaced with a null-return test; store test asserts the write contains no `tfn` key; new tests assert the RLS-scoped transaction + `set_config` call, the encrypted-only select, fail-closed on empty org, and absence of `migrateOrgTFNs`. |
| `apps/api-gateway/src/services/stpService.ts` | Removed `tfn: null` from the employee-create data (unknown field once the column is dropped) and updated the C3 comment. |
| `apps/api-gateway/src/routes/stp.ts` | Removed `POST /stp/tfn-migrate` and its header-doc line. Store/retrieve TFN routes unchanged (request/response `tfn` fields are payloads, not the column). |
| `infra/prisma/schema.prisma` | Removed `tfn` from `model Employee`. |
| `infra/prisma/migrations/20261129000001_drop_plaintext_tfn/migration.sql` | NEW. The parked hold migration promoted verbatim (same guard + `DROP COLUMN`), header updated with the pre-deploy checklist. Deletes the hold copy (see below). |
| `infra/prisma/_migrations_hold/20260607000000_deprecate_plaintext_tfn/` | DELETED (superseded by the live migration above). |
| `apps/api-gateway/src/middleware/tenantIsolation.ts` | Header comment updated to the true post-PR state (no behaviour change). |
| `README.md` | "DB-level tenant isolation (45 models)" replaced with the true statement (middleware-enforced, 36 models; RLS fail-open except TFN paths). |

Notes on what was deliberately **not** changed:

- The SBR payload types (`sbrXmlService.ts`, `sbrSubmissionService.ts`,
  `routes/sbr.ts`) have a `tfn: string` field. That is an in-memory
  lodgement payload (the TFN being reported to the ATO for that pay event),
  not the `employees.tfn` column. Untouched.
- `CreateEmployeeSchema` / `CreateEmployeeInput` still accept a `tfn`
  input. That is correct: the TFN arrives in the request, is encrypted by
  `StpService.createEmployee` via `TfnService`, and only the encrypted +
  masked values are stored.
- `GET /stp/employees/:id/tfn` still returns the decrypted TFN to an
  authorised, audit-logged caller. That is the designed function, not a leak.

## 3. Pre-deploy checklist (do this in order — the drop is not reversible)

1. **On the current release (before deploying this PR), for EVERY
   organisation:** call `POST /stp/tfn-migrate` (or
   `TfnService.migrateOrgTFNs`) so any residual plaintext TFN is encrypted.
   This PR removes that method and route — after deploy there is no code
   path left that can encrypt a residual plaintext TFN.
2. Confirm the guard count is zero:
   `SELECT count(*) FROM employees WHERE tfn IS NOT NULL AND tfnEncrypted IS NULL;`
   must be `0`. The migration aborts if it is not, but check first.
3. Back up the database. `DROP COLUMN` cannot be undone from the migration.
4. Deploy code + migrations together (`prisma migrate deploy`). The code
   and the drop must land in the same release: the new code references no
   `tfn` field, and the old code would fail against the new schema.
5. After deploy, verify with a grep that no `\.tfn\b` DB reference remains
   outside the SBR payload types and the (removed) tests:
   `grep -rn "\.tfn\b" apps packages scripts --include="*.ts"`.
   Full-repo `tsc -b` in CI is the backstop: any missed caller of a removed
   method/field is a compile error.

## 4. Still open after this PR (what blocks "A+" here)

1. **RLS is still fail-open everywhere except the TFN paths.** Full
   activation is a project, not a flag flip:
   - every session (HTTP, scheduler, demo seed/reset, CLI scripts) must set
     `app.current_org` via `withTenantTransaction` or equivalent;
   - pre-auth lookups with no tenant context (User by email/id at
     login/signup/refresh, RefreshToken by tokenHash, ConnectorIntegration by
     `externalTenantId` in the OAuth callback) return zero rows under
     fail-closed policies — they need a separate `BYPASSRLS` service role
     used only for those keyed lookups;
   - `prisma.$queryRaw` / `$executeRaw` bypass the Prisma tenant middleware
     entirely — every raw query needs an explicit `organisationId` filter
     audit before activation;
   - then prove on real Postgres with synthetic data (unset variable → zero
     rows; org A → only org A rows; cross-tenant insert rejected) and only
     then move the parked migration into `migrations/` with a fresh
     timestamp. Until then, do not claim DB-level tenant isolation.
2. **No real Postgres test has been run for this PR.** Tests below are
   mocked-Prisma vitest + `prisma validate` on the edited schema. The two
   migrations (policy creation, column drop) and the `set_config`
   behaviour need a real Postgres run (`prisma migrate deploy` against a
   scratch database, then the §4.1 checks) before production.
3. **`console.log` bypasses pino redaction.** `emailService.ts` logs
   recipient/subject/body via `console.log`, and `server.ts` has startup
   `console.log` calls. Pino `redact` cannot touch those. Routing service
   logging through `createLogger` is a named follow-up, not done here.
4. **Pino redaction is object-path only.** A TFN typed into a free-text log
   message (not a logged object field) is not redacted. See the companion
   log-redaction PR body.
5. **No pen test, no external PIA.** A database-level tenant-isolation claim
   and TFN handling still warrant an external penetration test and a
   Privacy Impact Assessment before any real pilot with real TFNs. This PR
   does not substitute for either.

## 5. Tests run (local, 29 Nov 2026)

- Vitest scratch harness (real repo files + new files, mocked Prisma,
  `pino` 10): `rlsTransaction.test.ts`, `tfnService.test.ts`,
  `tenantIsolation.test.ts` (existing, regression) — see PR body for the
  exact pass counts. Full repo `vitest run` / `tsc -b` / `prisma generate`
  were **not** run locally (no full checkout in this environment); CI must
  run before merge.
- `prisma validate` on the edited `schema.prisma` — see PR body.
- Not run: real Postgres migration + RLS proof (§4.2). Required before
  production.
