# Regulator Portal (Read-Only)

## Goals
- Provide evidence access without granting operational control.
- Allow independent verification of evidence pack integrity.

## Access model (MVP)
- RegulatorToken:
  - scope: EVIDENCE_READ_TENANT
  - tenantId bound
  - expiry
  - revocation support
- All access is audit logged (hash chained).

## UI/UX semantics
- Read-only banner and scope display
- Only evidence endpoints accessible
- Download endpoints provide:
  - evidence pack zip
  - manifest
  - verify report