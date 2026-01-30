# Threat Model (APGMS)

This document describes APGMS-specific threats and mitigations. For baseline security, see `docs/THREAT_MODEL.md`.

---

## Primary Risks

### 1. Token Theft (User/Regulator)

**Threat:** Attacker steals authentication token or regulator token

**Mitigations:**
- Regulator tokens are time-limited (7 days default, 30 max)
- Regulator tokens can be revoked immediately
- Token usage is tracked (useCount, lastUsedAt)
- All token access is audited
- Tokens are stored as SHA-256 hashes (not plaintext)

### 2. Connector Credential Leakage

**Threat:** Attacker obtains API keys for bank/payroll systems

**Mitigations:**
- Secrets encrypted at rest with AES-256-GCM
- Encryption key from environment variable
- Decrypted secrets never logged
- Key version tracking for rotation
- All credential operations audited

### 3. Tenant Isolation Failures

**Threat:** User from Org A accesses Org B's data

**Mitigations:**
- All queries scoped by organisationId from auth context
- Organisation ID never accepted from client input
- Cross-tenant access returns 404 (not 403) to prevent enumeration
- Users bound to single organisation
- Database indexes enforce tenant scoping

### 4. Evidence/Audit Tampering

**Threat:** Attacker modifies compliance records

**Mitigations:**
- Audit logs are append-only (no updates/deletes)
- Each audit event hashed with previous event (chain)
- Evidence packs include checksums
- Verification CLI recomputes and compares
- rootHash provides single integrity check

### 5. Duplicate Injection

**Threat:** Attacker submits duplicate transactions to alter liabilities

**Mitigations:**
- Global idempotency system (Phase C)
- Idempotency key required on mutations
- Duplicate requests return cached response
- Fingerprint includes organisationId + endpoint + body hash

### 6. RBAC Bypass

**Threat:** User performs actions beyond their role

**Mitigations:**
- Central capability map (Phase L)
- Role looked up from database (not trusted from client)
- Authorization check before every operation
- Actions return 403 when forbidden
- RBAC tested with unit tests

---

## Role-Based Access Control

### Roles

| Role | Access Level |
|------|-------------|
| OWNER | Full access including org management |
| ADMIN | Full operational access |
| MEMBER | Read + ledger entry creation |
| REGULATOR_READONLY | Evidence and audit read-only |
| SYSTEM | Internal operations |

### Key Restrictions

| Role | Cannot Do |
|------|-----------|
| ADMIN | Delete periods, manage org users/settings |
| MEMBER | Create periods, issue tokens, lock periods |
| REGULATOR | Any write operations |

---

## Regulator Access Model

### Token Properties

- **Scope:** Read-only access to evidence and audit logs
- **Expiry:** 7 days default, 30 days maximum
- **Revocation:** Immediate effect
- **Audit:** All access logged with token ID

### Protected Actions

Regulators can:
- List periods
- View evidence packs
- Read audit logs

Regulators cannot:
- Create or modify periods
- Create ledger entries
- Access connector credentials
- Issue tokens

---

## Attack Scenarios

### Scenario 1: Stolen Regulator Token

1. Attacker obtains regulator token
2. Attacker can read evidence (limited impact - read-only)
3. Detection: Unusual access patterns in audit log
4. Response: Revoke token immediately
5. Limitation: 30-day max expiry limits window

### Scenario 2: Insider Threat (Admin)

1. Malicious admin attempts data exfiltration
2. All actions audited with user ID
3. Cannot access other tenants
4. Cannot delete audit logs
5. Detection: Audit log review

### Scenario 3: SQL Injection Attempt

1. Attacker sends malicious input
2. Zod validation rejects invalid input
3. Prisma parameterizes all queries
4. No raw SQL execution
5. Input logged for analysis

---

## What We Do NOT Claim (MVP)

- Full SOC2/ISO control coverage
- Production-grade key management (need KMS)
- Penetration test completion
- Multi-factor authentication
- Real-time threat detection
- DDoS protection
- WAF integration

---

## Security Roadmap (Post-MVP)

1. **KMS Integration** - AWS KMS for encryption keys
2. **JWT Authentication** - Replace mock auth
3. **MFA** - Multi-factor for sensitive operations
4. **Rate Limiting** - Enforce per-endpoint limits
5. **Security Headers** - CSP, HSTS, X-Frame-Options
6. **SIEM Integration** - Export audit logs
7. **Penetration Testing** - External assessment

---

## References

- **Baseline Threat Model:** `docs/THREAT_MODEL.md`
- **RBAC Implementation:** `packages/shared/src/rbac/`
- **Encryption:** `packages/shared/src/utils/encryption.ts`
- **Audit Service:** `apps/api-gateway/src/services/auditLogService.ts`
- **Regulator Routes:** `apps/api-gateway/src/routes/regulator.ts`
