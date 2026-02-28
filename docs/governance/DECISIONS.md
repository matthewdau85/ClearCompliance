# Decisions (MVP locked)

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** Content verified

> **Note:** These decisions have been formalised as Architecture Decision Records in [`docs/adr/`](../adr/README.md). The ADR directory is the canonical location for all architectural decisions going forward.

This document records MVP decisions for ClearCompliance / APGMS.

## Product posture
- Prototype, but enforces deterministic calculations and auditability patterns.

## Period model
- Default quarterly periods, with option for monthly.
- Periods can be locked.
- Evidence packs must be tied to a locked period and be provably "as-at".

## Ledger invariants
- Entry types + validation rules.
- Balance recomputation function with golden fixtures.
- Idempotency key support for posting.

## Idempotency across mutations
- MVP: store response JSON (practical) with redaction.
- Request dedupe table.
- Transaction boundaries around critical writes.

## Contracts / schema validation
- MVP: Zod across all endpoints.
- Zod schemas in packages/shared/contracts.
- Shared contract types consumed by UI + API.

## Connector credential storage
- MVP encryption: app-managed key (env var).
- Audit events on secret changes.

## Audit log tamper story
- MVP: hash chaining enabled.
- Each audit event stores prevHash and eventHash.
- eventHash = sha256(canonicalJson(eventFields + prevHash)).

## Evidence verification
- Provide verify command and manifest verification.
- Signature placeholder.

## Regulator access
- RegulatorToken(scope="EVIDENCE_READ_TENANT")
- Middleware restricts endpoints to evidence-only.
- Logs regulator access.

## Demo seed
- MVP: seed core tables only:
  - org/user
  - tax profile
  - designated account
  - period(s)
  - ledger entries
  - obligations
  - one evidence pack
- Deterministic fixtures with explicit dates that sit inside the chosen quarter/month.
- Predictable lock/reopen behavior.

## Tests
- Unit/integration: Vitest
- E2E smoke: Playwright
- MVP test floor:
  - tax engine determinism
  - ledger recompute invariants
  - evidence canonicalization snapshot
  - setup gating integration
  - tenant isolation integration
  - e2e smoke: login -> setup -> dashboard

## Config
- MVP: Zod config schema.
- Validate on startup.
- Fail fast + print redacted config summary.
