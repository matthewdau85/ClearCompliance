# ADR-0008: Regulator Access

## Status

Accepted

## Context

ATO and other regulators need read-only access to compliance data. This access must be scoped, time-limited, and fully logged.

## Decision

- Issue `RegulatorToken(scope="EVIDENCE_READ_TENANT")` for regulator sessions
- Middleware restricts regulator tokens to evidence-read endpoints only
- All regulator access is logged to the audit trail with actor type `REGULATOR`

## Consequences

- Regulators cannot modify data or access non-evidence endpoints
- Audit trail provides complete visibility into what regulators viewed
- Token scope model is extensible for future access patterns
