# ADR-0009: Demo Seed Strategy

## Status

Accepted

## Context

Demo mode needs realistic data for presentations and testing without requiring external integrations or real financial data.

## Decision

- Seed core tables only: org, user, tax profile, designated accounts, periods, ledger entries, obligations, evidence pack
- Use deterministic fixtures with explicit dates inside the chosen quarter/month
- Ensure predictable lock/reopen behaviour for demo scenarios
- Demo data is idempotent — re-seeding produces the same state

## Consequences

- Demo mode works offline without external service dependencies
- Deterministic fixtures make E2E tests reproducible
- Seed data must be updated when schema changes (maintenance overhead)
