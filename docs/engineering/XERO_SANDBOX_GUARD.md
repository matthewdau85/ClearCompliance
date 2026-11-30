# Xero sandbox guard — read-only sandbox import to BAS

## Why this exists

The Xero connector was built as if "connected" meant "correct": nothing
checked WHICH Xero organisation was connected (a production org and the
Demo Company look identical to the sync route), whether the connection
actually works, whether imported numbers agree with the manual BAS
calculation, or that the connector is read-only. A misclick could import
live client data into a trial. This PR lands the gate that sits in front
of sync for Xero: sandbox-only (Demo Company), read-only, connection
verified live, import matched against the manual BAS calculation before
anything is accepted.

## What is in this PR (stakeholder 3)

- `apps/api-gateway/src/services/xeroSandboxService.ts` — the guard
  service (connector-agent work, landed here with its tests):
  `isSandboxTenant` (Demo Company / Demo Company (AU) only),
  `assertReadOnlyOperation` (read-only allowlist; any write op throws),
  `verifySandboxConnection` (live call proving the tokens work),
  `matchXeroTotalsToManualBas` (field-by-field, zero tolerance — a
  cent wrong is a mismatch), `verifyAndMatchSandboxImport` (the whole
  gate in one call). It takes a minimal `XeroSandboxClient` adapter, so
  it is testable without the XeroConnector implementation.
- `scripts/xero-sandbox-walkthrough.ts` — a runnable walkthrough of the
  guard against the sandbox (same author).
- No production path exists here at all. Enabling one is a separate,
  external decision (Xero app certification / production approval).

## Wiring (not in this PR)

The guard plugs into `POST /connectors/integrations/:id/sync` in front
of the existing Xero sync: verify the sandbox connection, run the
import through `verifyAndMatchSandboxImport`, and refuse the sync when
it throws. That route edit is deliberately left out — the connector
agent owns the sync route, and this PR must not collide with its wiring
patch. The service is written so the wiring is a single call site.

## What remains EXTERNAL

- Xero app certification / production approval (there is no production
  Xero path in this code, by design).
- The Xero OAuth question: the brief said OAuth "broke June 2026
  (CX0018313398), now Client-Credentials-only". That could NOT be
  verified in the code (config still carries XERO_CLIENT_ID /
  XERO_CLIENT_SECRET and the routes still do user OAuth with PKCE), so
  the service verifies whichever connection the integration actually
  holds and refuses to assert which flow Xero currently allows. If
  Xero has in fact moved to client-credentials-only, the user-OAuth
  authorize route must be disabled for Xero separately.

## Tests

`apps/api-gateway/src/services/xeroSandboxService.test.ts` — run with
`pnpm --filter @clearcompliance/api-gateway test`.
