# Security Policy

> **Development assurance notice - 11 December 2026.** The architecture and control
> descriptions below are design statements or historical implementation claims,
> not verified current production controls. Security CI and independent assurance
> remain unresolved under [recovery issue #183](https://github.com/matthewdau85/ClearCompliance/issues/183).
> Do not infer that tenant isolation, header-auth containment, provider regions,
> encryption, retention or scanning coverage is complete from this document.
> See the [recovery register](docs/governance/REPOSITORY_CLEANUP.md) for evidence boundaries.
> The reporting channel and response targets below are retained policy details;
> operational monitoring and response performance have not been verified by this review.

## Reporting a Vulnerability

We take security seriously at ClearCompliance. If you discover a security vulnerability, please report it responsibly.

### How to Report

**DO NOT** create a public GitHub issue for security vulnerabilities.

Instead, please email security issues to: **security@clearcompliance.com.au**

Include the following in your report:

- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fixes (optional)

### Response Timeline

- **Initial Response:** Within 48 hours
- **Triage & Assessment:** Within 5 business days
- **Resolution Target:** Within 30 days for critical issues

### Acknowledgment

We appreciate responsible disclosure and will acknowledge your contribution in our release notes (unless you prefer to remain anonymous).

---

## Security Architecture

### Authentication

- **Primary:** JWT Bearer tokens (access token: 15-minute expiry, refresh token: 7-day expiry)
- **Password Storage:** bcrypt hashing with salt rounds
- **Token Storage:** Refresh tokens stored as SHA-256 hashes in database
- **Fallback (dev/test):** Header-based authentication (X-Organisation-Id, X-User-Id) when JWT not provided
- **MFA:** TOTP-based multi-factor authentication (per-user enable, recovery codes)
- **Public Paths:** /health\*, OPTIONS, /v1/auth/signup, /v1/auth/login, /v1/auth/refresh, /v1/auth/logout, /v1/mfa/verify

### Authorization

- **RBAC Model:** Role-Based Access Control with capability mapping
- **Roles:** OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, SYSTEM
- **MFA:** Optional TOTP-based multi-factor authentication (RFC 6238)
- **Tenant Isolation:** Organisation-scoped data via Prisma middleware (AsyncLocalStorage, default-deny on 45 models)

### Data Protection

#### Encryption at Rest

- Database: AES-256 encryption (PostgreSQL native or cloud provider)
- Connector credentials: AES-256-GCM encryption with key versioning
- Evidence packs: SHA-256 integrity hashing

#### Encryption in Transit

- TLS 1.3 required for all connections
- HSTS enabled in production (max-age: 1 year, includeSubDomains)

### API Security

#### Rate Limiting

| Endpoint Category | Limit   |
| ----------------- | ------- |
| Authentication    | 20/min  |
| Regulator Access  | 60/min  |
| Evidence Download | 30/min  |
| General API       | 100/min |

#### Request Validation

- Body size limit: 1MB
- Input sanitization for XSS/injection prevention
- Zod schema validation on all endpoints

#### Security Headers

All API responses include:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Content-Security-Policy: default-src 'self'`
- `Strict-Transport-Security` (production only)
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy` (restrictive)

### Database Security

#### Tenant Isolation Middleware

Prisma middleware enforces tenant isolation at the database query level:

- All 45 Prisma models are scoped by `organisationId` via AsyncLocalStorage
- Default-deny: queries on tenant-scoped models without context are rejected
- Create/createMany operations auto-set or validate `organisationId` from tenant context
- Defense-in-depth: supplements route-level auth checks

#### Audit Logging

Two audit log systems:

1. **Business Audit Log:** Hash-chained for immutability, tracks data changes
2. **Security Audit Log:** Tracks auth events, access denials, suspicious activity

### Infrastructure Security

#### Container Security

- Distroless base images (minimal attack surface)
- Non-root user execution
- Read-only filesystem
- Dropped capabilities (ALL)

#### Secrets Management

- Environment variables for runtime secrets
- AWS Secrets Manager / HashiCorp Vault for production
- No secrets in code or version control

---

## Security Controls Summary

Current assurance status is unverified. Each control requires current code,
configuration and test evidence; the descriptions are retained for review.

| Control              | Status     | Description                                 |
| -------------------- | ---------- | ------------------------------------------- |
| Authentication       | Unverified | JWT (production), header fallback (dev)     |
| Authorization (RBAC) | Unverified | Role-based with capability map              |
| Rate Limiting        | Unverified | Per-endpoint limits                         |
| Input Validation     | Unverified | Zod schemas + sanitization                  |
| Security Headers     | Unverified | OWASP recommended headers                   |
| Tenant Isolation     | Unverified | Prisma middleware (45 models, default-deny) |
| Audit Logging        | Unverified | Business + Security logs                    |
| Encryption (Transit) | Unverified | TLS 1.3                                     |
| Encryption (Rest)    | Unverified | AES-256 for credentials                     |
| Dependency Scanning  | Unverified | Snyk + npm audit in CI                      |
| SAST                 | Unverified | CodeQL in CI                                |
| Container Scanning   | Unverified | Trivy + Grype in CI                         |
| Secret Scanning      | Unverified | Gitleaks in CI                              |

---

## Compliance

### ATO (Australian Taxation Office)

ClearCompliance is designed for ATO APGMS compliance:

- **Audit Trail:** Immutable, hash-chained audit logs
- **Evidence Packs:** Cryptographically signed, tamper-evident
- **Data Retention:** 7-year retention capability
- **Access Logging:** All regulator access logged

### OWASP Top 10 Mitigations

| Risk                          | Mitigation                                 |
| ----------------------------- | ------------------------------------------ |
| A01 Broken Access Control     | RBAC, Prisma tenant middleware, OCC        |
| A02 Cryptographic Failures    | AES-256, TLS 1.3, secure key management    |
| A03 Injection                 | Parameterized queries, input validation    |
| A04 Insecure Design           | Threat modeling, security reviews          |
| A05 Security Misconfiguration | Security headers, CSP, hardened containers |
| A06 Vulnerable Components     | Dependency scanning, Dependabot            |
| A07 Auth Failures             | Rate limiting, secure session management   |
| A08 Data Integrity Failures   | Hash-chained audit logs, signed evidence   |
| A09 Logging Failures          | Comprehensive security audit logging       |
| A10 SSRF                      | Input validation, URL allowlisting         |

---

## Security Testing

### Automated (CI/CD)

- Unit tests with security assertions
- Dependency vulnerability scanning (Snyk)
- Static analysis (CodeQL)
- Secret scanning (Gitleaks, TruffleHog)
- Container scanning (Trivy, Grype)
- License compliance checks

### Manual (Periodic)

- Penetration testing (recommended quarterly)
- Security code review
- Configuration audit

---

## Incident Response

### Severity Levels

| Level         | Description                        | Response Time |
| ------------- | ---------------------------------- | ------------- |
| P0 - Critical | Active exploitation, data breach   | Immediate     |
| P1 - High     | Exploitable vulnerability          | < 4 hours     |
| P2 - Medium   | Vulnerability requiring conditions | < 24 hours    |
| P3 - Low      | Minor issue, defense-in-depth      | < 1 week      |

### Response Process

1. **Detect:** Monitoring, alerts, or report received
2. **Contain:** Isolate affected systems if needed
3. **Investigate:** Determine scope and impact
4. **Remediate:** Fix the vulnerability
5. **Recover:** Restore normal operations
6. **Learn:** Post-incident review and improvements

---

## Version History

| Version | Date       | Changes                                                                        |
| ------- | ---------- | ------------------------------------------------------------------------------ |
| 1.0     | 2026-02-05 | Initial security policy (Phase Z)                                              |
| 1.1     | 2026-02-07 | P0 hardening: tenant create enforcement, OCC, CORS default closed              |
| 1.2     | 2026-02-08 | JWT auth (v1.3.0): bcrypt passwords, refresh tokens, header fallback           |
| 1.3     | 2026-02-21 | v1.41.0: Add AGENT role, MFA, ATO monitor, 45 Prisma models, outbound payments |
