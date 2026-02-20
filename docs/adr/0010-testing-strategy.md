# ADR-0010: Testing Strategy

## Status

Accepted

## Context

A compliance system needs high test coverage to prevent regressions in financial calculations and data integrity. The test strategy must balance thoroughness with development velocity.

## Decision

- Unit and integration tests: Vitest
- E2E smoke tests: Playwright
- MVP test floor covers:
  - Tax engine determinism (golden fixture comparison)
  - Ledger recompute invariants
  - Evidence canonicalisation snapshot tests
  - Setup gating integration
  - Tenant isolation integration
  - E2E smoke: login → setup → dashboard

## Consequences

- Vitest provides fast feedback loops with TypeScript support
- Playwright covers critical user journeys end-to-end
- Test floor prevents shipping with broken core invariants
- Current test suite: 2,202+ tests across 5 packages
