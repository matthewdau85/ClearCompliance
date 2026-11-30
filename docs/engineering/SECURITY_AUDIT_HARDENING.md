# Security audit hardening — the code that lets an auditor say yes

## Why this exists

"Clean pen-test on merged code" is the single proof a security
auditor needs, and it is EXTERNAL: no code in this repo can pass a
pen-test by itself. What code CAN do is make the system pen-test-
READY — headers set, secrets out of logs, tenant isolation enforced,
privileged actions MFA-gated — and make the readiness itself
checkable, so the pen-test starts from a known state instead of from
a surprise.

## What is in this PR (stakeholder 7)

- `packages/shared/src/security/auditRedaction.ts` — redaction BEFORE
  anything reaches the audit log: secrets, tokens, TFNs, bank
  details, passwords, authorisation headers, plus TFN-shaped values
  under innocent field names. Structural (shape preserved, hash chain
  intact), deterministic, with an allowlist mode (`redactAllExcept`)
  for the most sensitive events. The audit service must call
  `redactForAuditLog` on `changes`/`metadata` before `emitAuditEvent`
  — wiring is a follow-up at the service layer.
- `packages/shared/src/security/tenantIsolation.ts` — `assertSameTenant`
  (fails closed on any mismatch, including a missing organisationId),
  `tenantFilter` (the single helper every query ANDs in),
  `attemptCrossTenantRead` (the test helper for the trial's deliberate
  cross-tenant attempts).
- `packages/shared/src/security/mfaGate.ts` — privileged actions
  (period lock/reopen, BAS lodge, connector create/delete, org
  settings/users, regulator-token issue/revoke, ledger recompute,
  allocation execute) require MFA enrolled AND verified within the
  last 15 minutes. MFA itself already exists (TOTP + WebAuthn); this
  is the rule for WHEN it matters.
- `packages/shared/src/security/penTestReady.ts` — the readiness
  checklist as code (`checkPenTestReadiness`), the required security
  headers, and Postgres RLS policies as reviewable SQL strings (scoped
  to `organisation_id`, fail-closed, audit log append-only). RLS is
  NOT applied by this module — a DBA reviews and applies it against a
  real database.

## Coordination

Gap 4 (banks) owns leakage detection (`banking/leakageDetection.ts`,
PR 5 in this strand); this PR owns the redaction, tenant isolation,
MFA gate and readiness checklist it builds on. No duplication: the
trial's cross-tenant leak test uses `attemptCrossTenantRead` here.

## What remains EXTERNAL

- The pen-test itself, on merged CI-green code, by an independent tester.
- Applying the RLS policies to a real database.
- Wiring redaction into `AuditLogService.emitAuditEvent`, the MFA gate
  into the privileged routes, and the security headers into the server
  (follow-ups, each a small call-site change).

## Tests

`packages/shared/src/security/security.test.ts` — run with
`pnpm --filter @clearcompliance/shared test`.
