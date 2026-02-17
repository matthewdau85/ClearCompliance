# ADR-0006: Audit Log Tamper Protection

## Status

Accepted

## Context

Audit logs are a regulatory requirement. If logs can be silently modified, they lose evidentiary value. We need a mechanism to detect tampering.

## Decision

- Enable hash chaining on all audit events
- Each audit event stores `prevHash` and `eventHash`
- `eventHash = sha256(canonicalJson(eventFields + prevHash))`
- Audit log entries are immutable (enforced by Prisma middleware blocking updates/deletes)

## Consequences

- Any modification to a historical entry breaks the hash chain, making tampering detectable
- Verification can be performed offline by replaying the chain
- Immutability middleware prevents accidental corruption
- Chain verification is O(n) but only needed during audits, not on every write
