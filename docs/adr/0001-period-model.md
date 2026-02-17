# ADR-0001: Period Model

## Status

Accepted

## Context

ClearCompliance needs a temporal model for grouping financial transactions and obligations. Australian BAS lodgement follows quarterly cycles for most businesses, but some elect monthly reporting. Evidence packs and reconciliation must be tied to a specific closed period.

## Decision

- Default to quarterly periods, with option for monthly
- Periods can be locked (immutable once locked) to establish a point-in-time snapshot
- Evidence packs must be tied to a locked period and be provably "as-at"
- Period status lifecycle: OPEN → LOCKED → ARCHIVED

## Consequences

- Ledger entries are always scoped to a period, enabling deterministic balance computation
- Locking a period prevents post-hoc modification, which is required for audit trail integrity
- Monthly periods increase data volume 3x but provide finer-grained compliance tracking
