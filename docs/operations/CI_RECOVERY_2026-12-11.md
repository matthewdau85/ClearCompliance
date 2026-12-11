# CI recovery - 11 December 2026

Recovery issue: #183. Implementation branch: #178. No application release or live integration.

## Observed failures

- Attempt 4 of Test run 46383370752 executed successfully as infrastructure, but API E2E returned 30 passed / 19 failed. Older tests addressed routes without /v1, read obsolete response envelopes and used unsupported request fields or period deletion.
- The BAS test prepared a return for a seeded period that already has a draft.
- Evidence generation requires an Ed25519 signing key; the isolated CI process did not receive one. The JSON response paths also parsed README/CSV as JSON.
- Browser tests expect the synthetic demo but the Vite test server did not explicitly enable it.
- Governance PR #184 still runs the pre-recovery package-manager setup and rejects the governance scope used in its existing commits. It needs the CI baseline dependency and a consistent documented scope.

## Changes

- Align all API smoke/lifecycle request paths, bodies and assertions with current routes and shared contracts. Keep lifecycle dependencies serial, assign server-generated IDs and use retry-owned periods. Replace nonexistent deletion with the supported archive lifecycle, retaining rejection of premature archive.
- Create a fresh locked period for BAS preparation, preserving the seeded draft. Remove a silent early return from the dependent BAS test.
- Generate and mask a disposable Ed25519 PKCS8 DER key in CI. Production signing requirements are retained.
- Preserve text/CSV attachments in evidence JSON and their original bytes during verification. Return 400 for an unlocked-period evidence request. Add mixed-format regulator regression coverage and signed-pack verification/tamper rejection to API E2E.
- Enable the existing synthetic browser demo only in the Playwright web-server environment.
- Run Test, Build and Security for all pull-request target branches, including stacked recovery branches. Existing push and deployment triggers are unchanged.

## Local validation before push

- Prettier 3.8.1 formatting checks.
- TypeScript 5.9.3 syntax/transpile checks for seven changed TypeScript files (not a full workspace type check).
- Parse workflow YAML and bash -n on shell steps.
- Execute both changed evidence route handlers with isolated service/Prisma mocks: JSON/text/CSV responses and unlocked-period rejection pass. These are focused handler checks, not authenticated end-to-end or database tests.

A full local checkout and its workspace dependencies were unavailable through the connected executor. Current-head GitHub CI is the integration validation path. No passing CI result, independent approval or production readiness is claimed by this document.

## Handoff

Keep #178 and #184 unmerged until required current-head checks and independent review pass. Preserve simulation, authentication, tenant and signing controls. Record new workflow run IDs, final outcomes and any remaining failure causes in #183.

## First remediation run

At head 60b1694, API E2E reached 36 passes, four root failures and dependent serial
skips. The logs identify missing idempotency keys on verification POSTs, a global
JSON content-type on bodyless requests, and an ADMIN user attempting OWNER-only
token issuance. Correct the request setup and use the seeded OWNER for issuance;
retain an explicit 403 assertion for ADMIN. Do not weaken RBAC or assertions.

## Second remediation findings and focused security checks

At head 35ce349, 39 API checks passed. Remaining root failures exposed a snapshot
DB-to-response mapping mismatch and regulator opaque tokens reaching JWT auth.
Map immutable snapshot fields at the response boundary; preserve the stored manifest
and hash. Delegate only explicitly registered regulator routes to their existing
token validator, with a narrowly projected unique-hash bootstrap lookup. Subsequent
usage writes, access logs and resources bind to the validated tenant. General
user endpoints and token management retain JWT/role checks.

Local Vitest 4.0.18: 27 existing tenant-isolation tests plus eight new bootstrap
boundary tests pass (35 total). New E2E assertions cover missing/invalid/revoked
tokens, denial on general user endpoints, ADMIN issuance rejection and snapshot
response fields. Independent security review remains required before integration.

## Third remediation findings

At b128f74, API E2E reached 46 passes with one root failure in regulator usage
tracking. A lazily evaluated Prisma update was being adopted after leaving the
tenant-context callback. Await it inside an async callback; a focused local check
executes the actual token service and tenant middleware with a lazy query and
verifies the validated tenant and unchanged outer context. A regression test is added.

Build passed. Dependency, licence and secret scans passed; CodeQL analysis failed
at upload because code scanning is not enabled for the private repository. Do not
skip or soften that required gate. Repository capability/settings require separate
verification; no paid feature or permission expansion is authorised by these fixes.

## Handler continuation fix

At 7e7e165, 46 API E2E checks passed, but the regulator resource query lost its
tenant context when Fastify resumed after the async authentication hook. Each
regulator handler now runs within a fresh isolated scope derived exclusively
from validated regulatorAuth. General auth, token bootstrap restrictions and
Prisma default-deny remain intact.

A real Fastify injection regression fails without this fix and passes with it.
It interleaves eight requests for two organisations, rejects forged tenant headers,
checks the actual isolation middleware, verifies missing/invalid token rejection
and confirms no unauthenticated resource query executes. Together with the existing
tenant/bootstrap tests, 36 focused tests pass locally. Remote current-head Test,
Build and Security and independent review remain required.

## Browser diagnostic budget

The browser suite contains 212 tests. Failed runs stop after three final failures
(including existing retries), preserving a red outcome and reporting unexecuted tests.
A passing run still executes the full suite. This bounds repeated stale-selector
failures so artifacts and diagnostics become available without hours of waiting;
no assertion or release gate is removed. API E2E now reports 52 passed; Build,
Unit, Integration, Lint and Commit Lint pass on 4a72bf7. Browser remains unresolved.

## First bounded browser findings

At 113703e, 15 browser tests passed, three failed and 194 did not run after the
failure limit. Tests expected obsolete Quick Actions/Manage Periods/View Ledger
copy and a ledger selection prompt despite automatic period selection. Align
assertions with the actual named Quick actions navigation, its destination links,
and automatic ledger entries; update related golden-path expectations as well.
No test is skipped and authentication/data behaviour is unchanged. Browser CI must
be rerun; these static repairs are not a claim of passing browser verification.

## Full browser report and consolidated repairs

An earlier complete run on #184 at ee94011 finished 163 passed / 49 failed
(job 149710945132). Its complete diagnostics were used to group repairs instead
of repeatedly stopping after three new failures. At 9227abf, 50 passed / three
failed / 159 not run; its remaining causes match the full report.

Fix the real reconciliation-page crash when an unreconciled period has a null
reconciledAt. Render "Not yet reconciled" and assert the fresh-period state in
browser coverage. Update stale copy, exact filter/field selectors, named ledger
tables, the Transactions sidebar link and mobile Finance bottom-sheet navigation.
Wait for rendered period content instead of inspecting an immediate async count.

The browser identity is ADMIN and AI is OFF in the default simulation. Test those
actual boundaries: no OWNER token UI, no AI chat/scan controls, clear explanations
and safe navigation. Do not grant OWNER privileges or enable AI to make tests
pass. All 212 existing browser tests are preserved; a later tour regression adds one; enabled-AI and OWNER interactive browser
paths require their own authorised fixtures and are not certified by this demo
run. OWNER issuance and ADMIN rejection are covered by the API E2E suite.

No assertion is quarantined, no skip is introduced and all mandatory workflow
gates remain. Current-head full CI and independent review remain required.

## Cross-branch tour race and regression coverage

At b5ab8ec, Test and Build passed with 212 browser tests. The separate #184 run
at f5bc88e reached 211 passed and one ledger-sorting failure. Trace evidence shows
the delayed first-visit tour navigating to the dashboard during sorting. This is
a fixture isolation defect, not evidence that changing documentation breaks sort.

Workflow scenarios now initialise the existing "tour already completed" preference
for the fixed synthetic ADMIN identity, without changing authentication, roles,
AI defaults or production tour behaviour. First-visit coverage opts out of that
preference and verifies automatic start, accessible dismissal, persistence and
explicit restart. The tour overlay no longer hides its interactive dialog from
assistive technology: only the decorative SVG mask remains aria-hidden.

Local Playwright discovery verifies 213 tests across 11 spec files. The 212
previous scenarios remain and one dedicated tour regression is added. Current
exact-head results and publication evidence are maintained in issue #183 and PR
metadata. This record preserves prior outcomes as historical checkpoints; it does
not certify later heads or close the CodeQL/settings and independent-review gates.

## Historical unit exclusions restored

Both the recovery and documentation branches passed all 213 browser scenarios
with the tour fixture and accessibility repair. Review of the six historical
webapp unit exclusions found a disabled IntegrationsPage group (five cases) and
one read-only evidence case. Restore them without changing permission guards:
use exact current headings and awaited user interactions, then assert that the
read-only evidence mutation is not called. Exact current-head outcomes are in
issue #183; removing a skip is not itself a passing result.
