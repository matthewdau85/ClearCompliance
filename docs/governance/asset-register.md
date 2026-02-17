# Information Asset Register

**Standard:** ISO/IEC 27001:2022, Annex A.8 (Asset Management)
**Owner:** CTO / Head of Engineering
**Review Frequency:** Quarterly
**Last Reviewed:** 2026-02-17
**Next Review:** 2026-05-17

---

## Asset Inventory

| ID | Asset Name | Type | Classification | Owner | Location | Protection Controls | Status |
|----|-----------|------|----------------|-------|----------|-------------------|--------|
| A-01 | PostgreSQL Database | Data Store | Confidential | Engineering | AWS RDS / Embedded PG | Encryption at rest (AES-256), TLS in transit, daily backups, tenant isolation middleware | Active |
| A-02 | Application Source Code | Information | Internal | Engineering | GitHub (private repo) | Branch protection, signed commits, code review, 2FA required | Active |
| A-03 | API Gateway (Fastify) | Software | Internal | Engineering | AWS ECS Fargate / Desktop | JWT auth, rate limiting, CORS, security headers, request logging | Active |
| A-04 | Web Application (React) | Software | Public-facing | Engineering | AWS S3 + CloudFront / Desktop | CSP headers, XSS protection, CSRF tokens, input validation | Active |
| A-05 | Audit Log Chain | Data Store | Confidential | Compliance | PostgreSQL | Hash chaining (SHA-256), immutability middleware, tamper detection | Active |
| A-06 | Ledger Entries | Data Store | Confidential | Finance | PostgreSQL | Immutability middleware, idempotency keys, tenant isolation | Active |
| A-07 | Connector Credentials | Data Store | Restricted | Engineering | PostgreSQL (encrypted) | AES-256 encryption, env-var key management, audit on access | Active |
| A-08 | Evidence Packs | Data Store | Confidential | Compliance | File system / S3 | SHA-256 manifest checksums, signed export, period-locked | Active |
| A-09 | User Credentials | Data Store | Restricted | Engineering | PostgreSQL | bcrypt hashing, JWT access tokens (15min), refresh token rotation | Active |
| A-10 | Tax Calculation Engine | Software | Internal | Engineering | Node.js runtime | Plugin architecture, golden fixture tests, deterministic computation | Active |
| A-11 | CI/CD Pipeline | Infrastructure | Internal | Engineering | GitHub Actions | Secret scanning, dependency audit, lint + test gates, branch protection | Active |
| A-12 | Desktop Application | Software | Internal | Engineering | Electron (local install) | Embedded PostgreSQL, port isolation, ASAR unpacking controls | Active |
| A-13 | Mobile Application | Software | Internal | Engineering | Capacitor (iOS/Android) | HashRouter, safe area CSS, desktop-only feature gating | Active |
| A-14 | Redis Cache | Infrastructure | Internal | Engineering | AWS ElastiCache / In-memory | TLS in transit, rate limit state, OAuth state storage, TTL expiry | Active |
| A-15 | Terraform IaC | Infrastructure | Internal | Engineering | GitHub (private repo) | State file encryption, plan review before apply, least-privilege IAM | Active |
| A-16 | k6 Load Tests | Testing | Internal | Engineering | GitHub (private repo) | SLA threshold validation, JWT auth support, results archival | Active |
| A-17 | ATO Monitor Service | Software | Internal | Compliance | Node.js runtime | Scheduled page checks, SHA-256 change detection, alert creation | Active |
| A-18 | PayTo Payment Gateway | Integration | Confidential | Finance | NPP via aggregator API | Transaction wrapping, idempotency, mock mode for testing | Active |
| A-19 | Xero Integration | Integration | Confidential | Engineering | OAuth2 + API | PKCE flow, JWKS token verification, webhook signature validation | Active |
| A-20 | BAS Returns | Data Store | Confidential | Finance | PostgreSQL | Status lifecycle (DRAFT→LODGED→PAID), unique constraints, manual overrides | Active |

---

## Asset Classification Levels

| Level | Description | Examples |
|-------|-------------|----------|
| **Restricted** | Highest sensitivity. Breach would cause severe harm. | Encryption keys, user passwords, API secrets |
| **Confidential** | Business-critical data. Breach would cause significant harm. | Financial records, audit logs, tax data, PII |
| **Internal** | Internal use only. Not for public disclosure. | Source code, infrastructure config, test data |
| **Public-facing** | Accessible to external users. | Web application UI, public API endpoints |

---

## Protection Requirements by Classification

| Classification | Encryption at Rest | Encryption in Transit | Access Control | Audit Logging | Backup |
|---------------|-------------------|---------------------|----------------|---------------|--------|
| Restricted | Required (AES-256) | Required (TLS 1.2+) | MFA + role-based | Full audit trail | Encrypted backups |
| Confidential | Required | Required (TLS 1.2+) | Role-based | Full audit trail | Daily backups |
| Internal | Recommended | Required (TLS 1.2+) | Authentication | Access logging | Regular backups |
| Public-facing | N/A | Required (TLS 1.2+) | Public access | Request logging | CDN caching |

---

## Review History

| Date | Reviewer | Changes |
|------|----------|---------|
| 2026-02-17 | Engineering | Initial register created with 20 assets |

---

## Related Documents

- [Threat Model](../security/threat-model.md) — Assets A-01 through A-14 map to threat model assets
- [ISO 27001 SoA](../compliance/iso27001-soa.md) — Statement of Applicability
- [Security Architecture](../governance/security-architecture.md)
- [Access Policy](../governance/access-policy.md)
