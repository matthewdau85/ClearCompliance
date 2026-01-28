# Ledger Invariants

A compliance-grade ledger is not just "transactions in a table".

## Invariants (MVP floor)
- Idempotent posting using idempotency keys.
- Deterministic ordering rules for postings where needed.
- Recompute produces the same totals as incremental posting.
- Entries validated against schema and business rules.

## Recommended fields
- tenantId
- periodId
- entryId (uuid)
- idempotencyKey
- postedAt (timestamp)
- accountCode
- direction (debit/credit)
- amount (integer cents preferred)
- sourceType/sourceId (connector provenance)
- metadata (redacted of secrets)

## Recompute strategy
- Define "golden fixture" test cases
- Recompute from event stream -> expected balances
- Compare to stored balances
- Raise incident if mismatch and lock cannot proceed