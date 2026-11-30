# ClearCompliance — Initial Security and Delivery Audit

**Audit date:** 30 November 2026  
**Repository:** `matthewdau85/ClearCompliance`  
**Audited base:** `main` at `d7e5d698255ddeb343d94dc96e2365832071d433` (29 November 2026)  
**Scope:** application security, tenant isolation, TFN/privacy controls, AI data handling, ledger integrity, CI/security assurance, and the current remediation PR set.  
**Method:** read-only review of the repository, schema, migrations, workflows, current main commit, open PR metadata/patches, and GitHub Actions logs. No code or infrastructure was changed as part of the audit.

## Executive decision

**Do not treat the current main branch as production-ready for real client TFNs or multi-tenant financial records.** The most serious gaps are predictable deployment secrets, mock-header authentication outside development/test, fail-open database tenant policies, incomplete RLS coverage, plaintext TFN storage, and sensitive-data exposure through logging. The AI integration also sends identifiable organisational and transaction information to a US endpoint when enabled.

The existing draft PRs contain useful remediation work, but they are not merge-ready as a set. They overlap, some require irreversible data migration, CI is not currently providing a trustworthy test baseline, and at least one draft (#172) has a confirmed TypeScript build error.

**No PRs were merged. No deployment was attempted. No secrets or client records were accessed.**

## Priority findings

Severity reflects potential impact and exposure, not a formal external penetration-test rating.

| ID | Severity | Finding | Evidence / current state | Existing remediation |
|---|---|---|---|---|
| SEC-01 | Critical | Predictable default secrets in Compose | `docker-compose.yml` uses fallback database password, JWT secret, connector key and encryption key; `docker-compose.dev.yml` hardcodes the database password. An operator who fails to override these values can run with known credentials. | PR #171 |
| SEC-02 | Critical | Header-authentication bypass outside production | `auth.ts` describes JWT-first auth with header fallback and sets production status by checking only `NODE_ENV === production`. The current logic therefore treats staging and other non-production labels as eligible for header auth; trusted-header mode can accept a role from a request header. | PR #171 |
| SEC-03 | Critical | Database RLS policies fail open | Existing policies use `COALESCE(NULLIF(current_setting('app.current_org', true), ''), "organisationId")`. When the setting is absent, the predicate becomes effectively `organisationId = organisationId`, so it does not isolate tenants. The current application does not set the tenant variable on every request/transaction. | PRs #145 and #169 partially wire tenant transactions; global fail-closed migration remains parked |
| SEC-04 | Critical | Incomplete RLS policy coverage | The current schema contains tenant-scoped models for which the current migrations do not create policies. The current remediation drafts identify 12 uncovered tables: `employees`, `stp_events`, `refund_verifications`, `sbr_submissions`, `outbound_payments`, `payment_events`, `trust_holds`, `mfa_secrets`, `mfa_recovery_codes`, `webauthn_credentials`, `subscriptions`, and `billing_invoices`. | PRs #145 and #169 add coverage; neither establishes global fail-closed enforcement |
| SEC-05 | Critical | Plaintext TFN column/read fallback remains on main | `Employee.tfn` remains in the schema. `TfnService.retrieveEmployeeTFN` selects both `tfnEncrypted` and `tfn`, and retains a plaintext fallback. The draft #145 removes the column and fallback, but this is an irreversible schema change requiring a verified pre-deploy migration and backup. | PR #145 |
| SEC-06 | High | TFN and connector credentials share an encryption key | Main `TfnService` falls back from `TFN_ENCRYPTION_KEY` to `CONNECTOR_SECRET_KEY`; masked TFNs currently expose more digits than necessary. Existing ciphertext compatibility must be preserved during key separation. | PR #170 |
| SEC-07 | High | Sensitive data can escape through logs and error reporting | `emailService.ts` writes recipient, subject and full email body to `console.log`; password-reset bodies contain reset tokens. Main log redaction covers top-level and one-level fields, not arbitrary nested structures. Main Sentry configuration does not scrub request bodies. | PR #172; its current branch has a confirmed TypeScript build error (see delivery findings) |
| SEC-08 | High | AI requests transmit identifiable data to a US endpoint | Main `aiService.ts` calls `https://api.anthropic.com/v1/messages`. Transaction descriptions/amounts, organisation context and chat history are sent when the feature is enabled. `AI_ENABLED=false` is the documented default, but the current path is not Australian-hosted or comprehensively de-identified. TFN-pattern masking alone would not solve the wider cross-border disclosure. | PR #173 is a partial backstop, not a data-residency solution |
| SEC-09 | High | Concurrent ledger posting needs database-level proof | Main ledger posting has no equivalent per-organisation advisory lock in the transaction. PR #174 adds one, but its mocked test only proves call ordering; a real-Postgres concurrency test is still required. | PR #174 |
| OPS-01 | High | CI does not currently establish a valid test baseline | On main commit `d7e5d69`, Test jobs failed during pnpm setup because workflows specify pnpm version `9` while root `package.json` specifies `pnpm@9.15.9`. Unit, integration, lint and E2E commands therefore did not execute in that run. The same setup failure affects the current security draft PRs. | CI repair required before accepting application fixes |
| OPS-02 | High | Security scanning is not operationally reporting clean results | The Security workflow fails on pnpm setup; CodeQL and Trivy SARIF uploads fail because GitHub code scanning is not enabled for the repository. The Gitleaks PR scan on #172 fails with GitHub API 403 (`Resource not accessible by integration`), not a confirmed secret finding. | Enable code scanning or change upload behaviour; grant least-privilege PR-read permission for Gitleaks |
| OPS-03 | Medium | Build/SBOM and deployment workflows fail | Main Build fails during SBOM generation: Syft cannot parse the image reference built from mixed-case `github.repository` (`ghcr.io/matthewdau85/ClearCompliance/...`). Main deployment runs also fail on unavailable deployment credentials/configuration. | Correct image naming and separately validate deployment secrets/config |
| OPS-04 | Medium | Branch protection could not be verified | GitHub's branch-protection endpoint returned 403 to the connected integration. Required checks, review rules and bypass permissions remain unverified. | Confirm repository rules directly in GitHub settings |

## CI evidence

For main commit `d7e5d698255ddeb343d94dc96e2365832071d433` (29 November 2026):

- **Test run:** `46252110127` — all test/lint jobs stopped at pnpm setup; no test suite result.
- **Security run:** `46252110065` — pnpm setup failed; SARIF uploads also failed because code scanning is disabled.
- **Build run:** `46252110059` — API and webapp images built, but SBOM generation failed when Syft could not parse the mixed-case GHCR image reference.
- **Deploy runs:** `46252110108` and `46252110088` — staging/production deployment did not complete; deployment credentials/configuration were unavailable.

For PR #172, the Build workflow ran far enough to compile the API and reported:
- `src/server.ts(167,5)`: Sentry `beforeSend` callback return type is incompatible with `ErrorEvent`.
- `src/server.ts(168,31)`: `ErrorEvent` is not assignable to the scrubber's `MutableRecord` parameter.
Its commit-lint check also failed because the commit subject contains uppercase text (`Sentry`). The Gitleaks job failed on a 403 API permission error; this is not evidence of a leaked secret.

## Remediation PR disposition

All PRs below were open drafts at the time of audit. Their current checks are not sufficient evidence of correctness because the test workflow is blocked by the pnpm setup defect.

| PR | Topic | Audit disposition |
|---|---|---|
| #145 | RLS/TFN transaction wiring and plaintext TFN column removal | **Hold for sequencing and migration proof.** Base is older than current main. The plaintext-column drop is irreversible. Run the current migration endpoint before removal, verify zero residual plaintext-only rows, back up, and test against real PostgreSQL. |
| #169 | RLS coverage and ledger transaction context | **Do not merge separately from #145.** It duplicates the helper and missing-table migration work. Rebase after #145 and remove duplicate helper/migration changes. The PR itself acknowledges that RLS remains fail-open outside wrapped paths. |
| #170 | Dedicated TFN encryption key and masking | **Promising; requires key-rotation sequencing.** Confirm existing ciphertext can still be decrypted during transition. The old connector key must remain available as the previous decryption key until all existing TFNs are re-encrypted and verified. |
| #171 | Remove default secrets, close header-auth bypass, rate-limit failure behaviour | **Highest-priority code remediation.** Review as separate, testable changes if practical. Terraform plan is blocked by unavailable AWS credentials; this is not a code test result. |
| #172 | Deep log redaction, email logging, Sentry scrubbing | **Do not merge yet.** Fix the confirmed TypeScript errors and Gitleaks permissions; test that reset tokens and nested PII are absent from logs and Sentry payloads. |
| #173 | US AI path disclosure and TFN-pattern sanitisation | **Partial mitigation only.** Does not make the provider Australian-hosted or de-identify all personal/financial information. Keep AI disabled until a documented privacy/data-residency decision is made. |
| #174 | Per-organisation ledger advisory lock | **Promising; requires real concurrency tests.** Test same-organisation serialisation, different-organisation independence, rollback and evidence snapshot consistency. |
| #175 | ClearLearn BAS quiz and superannuation correction | Outside this security-first audit; retain for a separate tax-content review. |
| #176 | Remove stale demo fixtures | Low-risk housekeeping; verify seed/test references before merge. |

## Recommended execution order

### Gate 0 — restore trustworthy verification
1. Resolve the duplicate pnpm version declaration consistently across workflows.
2. Fix the GHCR image reference so the SBOM scanner receives a valid lowercase image name.
3. Make CodeQL/Trivy reporting work: enable repository code scanning or safely handle unavailable SARIF upload; give Gitleaks only the permissions it needs.
4. Confirm a green full-repository run for lint, typecheck, unit, integration, API E2E, web E2E, build and SBOM. Preserve the first green run as the baseline.

### Iteration 1 — authentication and deployment secrets
1. Remove predictable defaults from production and development Compose configurations.
2. Fail startup when required secrets are missing or weak in every deployed environment, not only when `NODE_ENV` is exactly `production`.
3. Allow header-based mock auth only under an explicit development/test condition; prove staging cannot use it, including when `TRUST_AUTH_HEADERS=true`.
4. Add negative tests for missing secrets, staging header auth, spoofed role headers and rate-limit backend failure.

### Iteration 2 — TFN and tenant isolation
1. Reconcile #145 and #169 into one ordered change set.
2. Decide and test the encryption-key transition (#170) before changing production configuration.
3. Prove the pre-deploy TFN migration on a representative database; verify zero plaintext-only rows and a restorable backup before dropping the column.
4. Complete a table-by-table tenant/RLS inventory, including all raw SQL and pre-authentication lookups.
5. Keep the global fail-closed policy migration parked until every tenant request path sets transaction-local context and the integration tests use a restricted database role (not superuser/BYPASSRLS).
6. Prove cross-tenant reads and writes fail against real PostgreSQL.

### Iteration 3 — logs and AI data
1. Fix #172's type errors; remove reset-token bodies from logs; scrub nested request data, query strings, Sentry extras, contexts and breadcrumbs.
2. Add negative tests that assert secrets are absent from emitted log records and captured Sentry events.
3. Keep AI disabled by default. Decide whether to remove the US provider, move to a Sydney-pinned Australian service, or permit a narrowly scoped transfer after a documented privacy assessment. TFN-pattern masking is not a substitute for this decision.

### Iteration 4 — ledger integrity
1. Reconcile #174 with the RLS transaction wrapper so both operations occur in the same transaction before tenant queries.
2. Test concurrent posting against real PostgreSQL, including idempotency, account balance consistency and evidence-pack snapshot integrity.
3. Test failure and rollback behaviour.

## Iteration review panel

Every implementation iteration must be reviewed against the following seven roles:

1. **Security reviewer:** threat model, attack paths, authentication, authorisation, tenant boundaries and exploitability.
2. **Privacy reviewer:** TFN/PII exposure, data minimisation, logging, retention, consent and cross-border transfer.
3. **Adversarial tester:** negative tests attempting cross-tenant reads/writes, auth spoofing, missing configuration and failure-mode bypasses.
4. **QA engineer:** full regression, edge cases, reproducibility, typecheck/build and integration evidence.
5. **Australian tax-administration / ATO-perspective reviewer:** assess the design against publicly available ATO requirements, administrative practice and digital-service expectations. Check correct distinction between taxpayer, registered agent, software provider and ATO; recordkeeping and audit trail; authorisation and identity; lodgement/status semantics; evidence quality; accessibility and support; and whether product language could imply ATO approval, endorsement or delegated authority. This is an informed institutional perspective, **not an actual ATO review, government position or endorsement**. Any uncertain interpretation must be checked against current primary ATO material or a qualified registered tax/BAS agent.
6. **Service design and workflow reviewer:** examine end-to-end user journeys, role boundaries, exception paths, error recovery, cognitive load, accessibility, operational hand-offs and the work users must do outside the product. Identify unnecessary steps, duplicate data entry, ambiguous states, unsafe shortcuts and points where users could misunderstand what has or has not been submitted or verified.
7. **Product/compliance reviewer:** confirms the fix does not silently break lawful Australian tax/compliance workflows or misstate product capability.

For each iteration, record:
- baseline commit and exact change set;
- risk being addressed and expected security property;
- tests added and tests run (including environment and database role);
- findings from each reviewer role, with file/line evidence;
- defects found and corrected;
- residual risks and explicit non-goals;
- before/after outcome, with CI links.

**Independence limitation:** these are separate review roles and adversarial test passes, not five independent foundation-model agents. Unless an external reviewer/model is actually connected and invoked, the record must not describe the perspectives as independent AI agents. Human penetration testing and specialist privacy/security review remain necessary before real client data is introduced.

## Acceptance rule

An iteration is complete only when:
- the targeted risk is demonstrably reduced;
- regression and negative tests pass;
- the full relevant CI suite is green;
- all five review roles have no unresolved Critical/High finding;
- migrations and rollback/recovery are documented and tested where applicable;
- residual risk is explicitly recorded.

A green unit-test run alone is not sufficient. No draft PR is approved for merge by this audit. No production migration, key rotation, secret change or deployment is authorised by this document.

## Limits of this audit

This is a repository and workflow review, not a penetration test, formal privacy impact assessment, legal opinion, ATO assurance, production configuration review or proof of runtime behaviour. GitHub branch-protection settings could not be read through the available integration. Production database state, deployed environment variables, real client records, external vendor agreements and live infrastructure were not inspected.
