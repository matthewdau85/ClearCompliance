# ADR-0005: Connector Credential Storage

## Status

Accepted

## Context

Third-party connectors (Xero, banks, ATO) require stored credentials. These secrets must be protected at rest and auditable.

## Decision

- Encrypt credentials with an application-managed key (from environment variable)
- Emit audit events on all secret changes (create, update, rotate)
- Store encrypted blobs in the database alongside connector metadata
- Key rotation supported via re-encryption on next access

## Consequences

- No plaintext secrets in the database
- Key management is simpler than a dedicated KMS for MVP, but less secure
- Audit trail provides accountability for credential access patterns
