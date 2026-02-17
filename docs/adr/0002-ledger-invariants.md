# ADR-0002: Ledger Invariants

## Status

Accepted

## Context

The ledger is the financial backbone of the system. Incorrect balances or tampered entries would undermine trust in compliance reporting. We need guarantees that the ledger is deterministic and verifiable.

## Decision

- Define explicit entry types with validation rules per type
- Implement a balance recomputation function with golden fixtures for regression testing
- Support idempotency keys for posting to prevent duplicate entries
- Ledger entries are immutable once created (enforced by Prisma middleware)

## Consequences

- Balance recomputation is always reproducible from raw entries — no cached totals to drift
- Immutability prevents accidental or malicious modification of financial records
- Idempotency keys allow safe retries of failed writes without double-counting
