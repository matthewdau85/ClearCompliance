# RLS Activation Plan — fail-closed tenant isolation

**Date:** 29 November 2026
**Base verified:** live main `d7e5d69` (not the `33726be` cited in earlier reviews — main has moved).
**Status:** DRAFT PR only. Nothing merged, nothing deployed. Do NOT activate fail-closed policies on any environment until §4 is complete and §5 has passed on staging Postgres.

## 1. What was wrong

Tenant isolation rested entirely on the Prisma middleware (`middleware/tenantIsolation.ts`, default-deny via AsyncLocalStorage). The Postgres RLS policies were fail-open and the application never set `app.current_org`, so the database added no protection. Worse, 12 tenant-scoped tables had no policy at all.

## 2. Audit — verified against live main `d7e5d69`

37 Prisma models carry an `organisationId` column. 26 tables had an RLS policy (migrations `20260205100000` — 8 tables — and `20260220100000` — 18 tables). The 12 tables with NO policy were:

| Table | Model | Carries |
|---|---|---|
| `employees` | Employee | TFN (plaintext column still live on main), DOB, name |
| `stp_events` | StpEvent | TFN-linked pay events |
| `mfa_secrets` | MfaSecret | TOTP secrets (encrypted) |
| `mfa_recovery_codes` | MfaRecoveryCode | Recovery codes |
| `webauthn_credentials` | WebAuthnCredential | Passkey credentials |
| `outbound_payments` | OutboundPayment | Money movement |
| `payment_events` | PaymentEvent | Payment history |
| `trust_holds` | TrustHold | Held-money records |
| `refund_verifications` | RefundVerification | Refund checks |
| `sbr_submissions` | SbrSubmission | Lodgement records |
| `subscriptions` | Subscription | Billing |
| `billing_invoices` | BillingInvoice | Billing |

Deliberately NOT tenant-scoped (no policy, by design): `organisations` (top-level), `period_snapshots` (cross-tenant verification), `learn_courses` / `learn_lessons` (global content), `ato_monitor_hashes` / `ato_monitor_events` (global ATO reference data), `plans` (global), `agent_client_access` (has a policy — two-org predicate, agent OR client org). `RefreshToken` has an `organisationId` and a policy, but is NOT in the Prisma middleware list: it is looked up by `tokenHash` before any tenant context exists (pre-auth carve-out, documented in `tenantIsolation.ts`).

## 3. What this PR changes

- **Coverage:** new migration `20261129000001_rls_missing_tables` adds fail-open policies (same predicate as the existing 26) for the 12 tables above. Coverage only, deliberately — see §4.
- **Enforcement, one path:** new `utils/rlsTransaction.ts` — `withTenantTransaction(prisma, orgId, fn)` runs `fn` in a Prisma interactive transaction whose first statement is `SELECT set_config('app.current_org', $org, true)` (transaction-local; pinned to one pooled connection). Fails closed on a missing/empty/non-string org. Wired into `LedgerService.postEntry` (the money path) so ledger writes are now DB-enforced too.
- **Tests:** `rlsTransaction.test.ts` (9 mocked tests); `ledgerService.test.ts` gains a SET LOCAL ordering assertion; `rlsCrossTenant.test.ts` (real-Postgres integration tests, skipped without `TEST_DATABASE_URL`).
- **Docs:** this plan; `tenantIsolation.ts` header comment corrected (it previously said RLS was "PREPARED BUT NOT ACTIVE" with no mention of the 12 missing tables).

## 4. Raw-SQL audit (what bypasses the middleware)

Raw queries (`$queryRaw` / `$executeRaw` / `$queryRawUnsafe`) bypass the Prisma middleware entirely — RLS is the only thing that can constrain them. Sites verified by reading live main:

| Site | Query | Assessment |
|---|---|---|
| `services/authService.ts` — signup | `$queryRaw` `SELECT COUNT(*) FROM users WHERE email = …` | Pre-auth, no org filter possible or needed (email is globally unique for signup). Safe; do not "fix" by adding an org filter. |
| `services/authService.ts` — `validateCredentials` | `$queryRaw` `SELECT … FROM users WHERE email = … LIMIT 1` | Pre-auth login lookup, keyed by the email the caller supplied; password checked by bcrypt. Safe. |
| `services/auditLogService.ts` — `emitAuditEventInTx` | `$executeRaw` `SELECT pg_advisory_xact_lock(hashtext(orgId))` | Lock only, no data returned. Org-keyed. Safe. |
| `services/ledgerService.ts` — `postEntry` (this PR) | `$executeRaw` `SELECT set_config('app.current_org', …)` | First statement of the transaction; sets the RLS scope. This is the fix. |
| Everything else | — | **NOT fully audited in this session.** The MCP read path used here cannot grep the whole repo. Before activation, run this in CI and attach the output to the activation PR: `grep -rn '\$queryRaw\|\$executeRaw\|\$queryRawUnsafe' apps/ packages/ --include='*.ts' | grep -v test`. Every hit must be classified (pre-auth / org-keyed / must be wrapped in `withTenantTransaction`) and the list attached to the PR. |

## 5. Fail-closed activation checklist (do in order, on staging first)

1. Run the raw-SQL audit above; wrap every tenant raw query in `withTenantTransaction` (or prove it pre-auth).
2. Extend `withTenantTransaction` wiring beyond the ledger path: TFN paths (draft PR #145), audit emission, allocation, BAS lodgement, connector sync. Every tenant write path must set the variable or the fail-closed migration will break it.
3. Create a dedicated Postgres role for the application WITHOUT `BYPASSRLS`, and a separate migration/BYPASSRLS role for pre-auth lookups (signup email check, token refresh, OAuth callback) and migrations. Today the app role is effectively superuser-equivalent for RLS purposes if it owns the tables — verify `FORCE ROW LEVEL SECURITY` + role grants on staging.
4. Apply the parked fail-closed migration (drop + recreate all 38 policies with a strict `organisationId = current_setting('app.current_org')` predicate) **on staging only**.
5. Run `rlsCrossTenant.test.ts` against staging Postgres with `TEST_DATABASE_URL` set: own-org reads pass, cross-org reads return zero rows, cross-org writes are rejected, and the "unscoped session sees rows" test FAILS (delete it at that point — it documents fail-open behaviour only).
6. Run the full existing test suite + a manual cross-tenant attempt (`attemptCrossTenantRead`, PR #143) on staging.
7. Only then schedule the same migration for production, with a database backup first and a rollback plan (re-apply the fail-open policies).

## 6. What this PR does NOT fix

- RLS is still fail-open everywhere except the ledger path (and the TFN paths, in unmerged PR #145). Do not claim DB-level tenant isolation.
- The Prisma middleware remains the primary enforcement; a middleware bug is still a cross-tenant leak.
- No pen test, no staging environment, no production deployment exists to verify against. The staging tests in this PR are blocked until staging Postgres exists — see the PR body.
- `RefreshToken` remains outside the middleware by design (pre-auth lookup); its RLS policy is the only DB-level protection for it.
