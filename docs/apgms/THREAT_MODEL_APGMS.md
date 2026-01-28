# Threat Model (APGMS)

## Primary risks
- Token theft (user/regulator)
- Connector credential leakage
- Tenant isolation failures
- Evidence/audit tampering
- Duplicate injection to alter liabilities

## MVP mitigations
- Scoped regulator tokens (evidence-only) + expiry + revocation + audit
- Secrets never committed; encryption-at-rest later
- Server-side tenancy scoping; tests for tenant breakout
- Canonical JSON + sha256 manifests + verifier tool
- Idempotency keys + dedup store

## What you should not claim in MVP
- Full SOC2/ISO control coverage
- Production key management
- Pen test completion