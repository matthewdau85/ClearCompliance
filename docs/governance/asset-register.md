# Information Asset Register

**Standard:** ISO/IEC 27001:2022, Annex A.8 (Asset Management)
**Owner:** CTO / Head of Engineering
**Review Frequency:** Quarterly
**Last Reviewed:** 2026-02-17
**Next Review:** 2026-05-17

---

## Asset Inventory

| ID | Asset Name | Type | Classification | Status |
|----|-----------|------|----------------|--------|
| A-01 | PostgreSQL Database | Data Store | Confidential | Active |
| A-02 | Application Source Code | Information | Internal | Active |
| A-03 | API Gateway (Fastify) | Software | Internal | Active |
| A-04 | Web Application (React) | Software | Public-facing | Active |
| A-05 | Audit Log Chain | Data Store | Confidential | Active |
| A-06 | Ledger Entries | Data Store | Confidential | Active |
| A-07 | Connector Credentials | Data Store | Restricted | Active |
| A-08 | Evidence Packs | Data Store | Confidential | Active |
| A-09 | User Credentials | Data Store | Restricted | Active |
| A-10 | Tax Calculation Engine | Software | Internal | Active |
| A-11 | CI/CD Pipeline | Infrastructure | Internal | Active |
| A-12 | Desktop Application | Software | Internal | Active |
| A-13 | Mobile Application | Software | Internal | Active |
| A-14 | Redis Cache | Infrastructure | Internal | Active |
| A-15 | Terraform IaC | Infrastructure | Internal | Active |
| A-16 | k6 Load Tests | Testing | Internal | Active |
| A-17 | ATO Monitor Service | Software | Internal | Active |
| A-18 | PayTo Payment Gateway | Integration | Confidential | Active |
| A-19 | Xero Integration | Integration | Confidential | Active |
| A-20 | BAS Returns | Data Store | Confidential | Active |

#### Asset Details

**A-01 PostgreSQL Database** — Owner: Engineering. Location: AWS RDS / Embedded PG. Controls: Encryption at rest (AES-256), TLS in transit, daily backups, tenant isolation middleware.

**A-02 Application Source Code** — Owner: Engineering. Location: GitHub (private repo). Controls: Branch protection, signed commits, code review, 2FA required.

**A-03 API Gateway (Fastify)** — Owner: Engineering. Location: AWS ECS Fargate / Desktop. Controls: JWT auth, rate limiting, CORS, security headers, request logging.

**A-04 Web Application (React)** — Owner: Engineering. Location: AWS S3 + CloudFront / Desktop. Controls: CSP headers, XSS protection, CSRF tokens, input validation.

**A-05 Audit Log Chain** — Owner: Compliance. Location: PostgreSQL. Controls: Hash chaining (SHA-256), immutability middleware, tamper detection.

**A-06 Ledger Entries** — Owner: Finance. Location: PostgreSQL. Controls: Immutability middleware, idempotency keys, tenant isolation.

**A-07 Connector Credentials** — Owner: Engineering. Location: PostgreSQL (encrypted). Controls: AES-256 encryption, env-var key management, audit on access.

**A-08 Evidence Packs** — Owner: Compliance. Location: File system / S3. Controls: SHA-256 manifest checksums, signed export, period-locked.

**A-09 User Credentials** — Owner: Engineering. Location: PostgreSQL. Controls: bcrypt hashing, JWT access tokens (15min), refresh token rotation.

**A-10 Tax Calculation Engine** — Owner: Engineering. Location: Node.js runtime. Controls: Plugin architecture, golden fixture tests, deterministic computation.

**A-11 CI/CD Pipeline** — Owner: Engineering. Location: GitHub Actions. Controls: Secret scanning, dependency audit, lint + test gates, branch protection.

**A-12 Desktop Application** — Owner: Engineering. Location: Electron (local install). Controls: Embedded PostgreSQL, port isolation, ASAR unpacking controls.

**A-13 Mobile Application** — Owner: Engineering. Location: Capacitor (iOS/Android). Controls: HashRouter, safe area CSS, desktop-only feature gating.

**A-14 Redis Cache** — Owner: Engineering. Location: AWS ElastiCache / In-memory. Controls: TLS in transit, rate limit state, OAuth state storage, TTL expiry.

**A-15 Terraform IaC** — Owner: Engineering. Location: GitHub (private repo). Controls: State file encryption, plan review before apply, least-privilege IAM.

**A-16 k6 Load Tests** — Owner: Engineering. Location: GitHub (private repo). Controls: SLA threshold validation, JWT auth support, results archival.

**A-17 ATO Monitor Service** — Owner: Compliance. Location: Node.js runtime. Controls: Scheduled page checks, SHA-256 change detection, alert creation.

**A-18 PayTo Payment Gateway** — Owner: Finance. Location: NPP via aggregator API. Controls: Transaction wrapping, idempotency, mock mode for testing.

**A-19 Xero Integration** — Owner: Engineering. Location: OAuth2 + API. Controls: PKCE flow, JWKS token verification, webhook signature validation.

**A-20 BAS Returns** — Owner: Finance. Location: PostgreSQL. Controls: Status lifecycle (DRAFT→LODGED→PAID), unique constraints, manual overrides.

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

| Classification | Encryption | Access Control | Audit Logging | Backup |
|---------------|-----------|----------------|---------------|--------|
| Restricted | AES-256 at rest + TLS 1.2+ in transit | MFA + role-based | Full audit trail | Encrypted backups |
| Confidential | Required at rest + TLS 1.2+ in transit | Role-based | Full audit trail | Daily backups |
| Internal | Recommended at rest + TLS 1.2+ in transit | Authentication | Access logging | Regular backups |
| Public-facing | TLS 1.2+ in transit | Public access | Request logging | CDN caching |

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
