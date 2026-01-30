# Threat Model (MVP Baseline)

This document describes the baseline threat model for the ClearCompliance repository. For APGMS-specific threats, see `docs/apgms/THREAT_MODEL_APGMS.md`.

---

## Attacker Goals

1. **Steal authentication tokens** - Gain unauthorized access
2. **Extract connector secrets** - Obtain API keys, passwords
3. **Break tenant isolation** - Access other organisations' data
4. **Tamper with evidence/audit logs** - Alter compliance records
5. **Privilege escalation** - Gain higher permissions than assigned

---

## Top Risks

| Risk | Severity | Likelihood | Impact |
|------|----------|------------|--------|
| Token theft | High | Medium | Full account access |
| Credential exposure | Critical | Low | Third-party system compromise |
| Tenant breakout | Critical | Low | Data breach |
| Non-deterministic evidence | High | Low | Audit failure |
| RBAC bypass | High | Medium | Unauthorized actions |

---

## MVP Mitigations

### 1. Authentication & Authorization

| Control | Implementation |
|---------|----------------|
| RBAC | Central capability map (Phase L) |
| Role validation | Database lookup for user roles |
| Action authorization | `authorizeOrThrow()` in routes |
| Cross-tenant 404 | Return 404 (not 403) for other tenants |

### 2. Tenant Isolation

| Control | Implementation |
|---------|----------------|
| Server-side scoping | All queries filtered by `organisationId` |
| No client orgId | Organisation from auth context only |
| User-org binding | Users can only access their org |

### 3. Credential Protection

| Control | Implementation |
|---------|----------------|
| Encryption at rest | AES-256-GCM for connector secrets |
| Key management | Environment variable (MVP) |
| Key versioning | Track for future rotation |
| No plaintext storage | Secrets never stored in plaintext |

### 4. Audit & Evidence Integrity

| Control | Implementation |
|---------|----------------|
| Hash chaining | SHA-256 chain for audit logs |
| Deterministic hashing | Canonical JSON + SHA-256 |
| Evidence checksums | Manifest with file hashes |
| Verifier tool | CLI to verify pack integrity |

### 5. Request Tracing

| Control | Implementation |
|---------|----------------|
| Request ID | `X-Request-ID` header correlation |
| Structured logging | JSON logs with context |
| Audit correlation | Request ID in audit events |

---

## Security Headers

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Request-ID` | UUID | Request correlation |
| `X-Organisation-Id` | org ID | Tenant context (mock auth) |
| `X-User-Id` | user ID | User context (mock auth) |

---

## Not Claimed (MVP Limitations)

- Full SOC2/ISO control coverage
- Production-grade key management (KMS)
- Penetration test completion
- Real JWT authentication
- Rate limiting enforcement
- WAF/DDoS protection

---

## Post-MVP Security Roadmap

1. **KMS Integration** - AWS KMS or similar for key management
2. **JWT Authentication** - Replace mock auth with real tokens
3. **Rate Limiting** - Enforce limits per endpoint
4. **Security Headers** - CSP, HSTS, etc.
5. **Audit Log Export** - SIEM integration
6. **Penetration Testing** - External security assessment

---

## References

- **RBAC Implementation:** `packages/shared/src/rbac/`
- **Auth Middleware:** `apps/api-gateway/src/middleware/auth.ts`
- **Encryption:** `packages/shared/src/utils/encryption.ts`
- **Audit Service:** `apps/api-gateway/src/services/auditLogService.ts`
