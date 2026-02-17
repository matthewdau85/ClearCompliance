# ADR-0003: Idempotency Across Mutations

## Status

Accepted

## Context

Network failures, retries, and concurrent requests can cause duplicate writes. For a financial system, duplicate ledger entries or duplicate payments are unacceptable.

## Decision

- Store response JSON (with redaction of sensitive fields) for request deduplication
- Maintain a request dedupe table keyed by idempotency key
- Wrap critical writes in transaction boundaries
- Return the stored response on duplicate requests

## Consequences

- Safe retries for all mutation endpoints
- Slight storage overhead for response caching
- Transaction boundaries add latency but guarantee atomicity
