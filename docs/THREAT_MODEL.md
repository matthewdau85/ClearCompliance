# Threat Model (MVP)

## Attacker goals
- Steal tokens
- Extract connector secrets
- Break tenant isolation
- Tamper with evidence/audit logs

## Top risks
- Token theft
- Credential exposure
- Tenant breakout
- Non-deterministic evidence

## MVP mitigations
- Tenant scoping enforced server-side
- No orgId accepted from clients
- Encrypted credential storage (env key)
- Audit hash chaining
- Evidence pack checksums + verifier
- Structured logging with requestId + redaction
