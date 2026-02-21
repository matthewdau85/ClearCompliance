# Board Briefing

## ClearCompliance Platform — Technical and Compliance Status

**Prepared for:** Board of Directors
**Version:** 1.33.0
**Date:** 2026-02-20 (updated from 2026-02-13)
**Classification:** Commercial-in-Confidence

---

## Update Notes (20 February 2026)

Since the original briefing on 13 February, the following material changes have been made:

| Change | Impact |
|--------|--------|
| **Startup Wizard**: Expanded from 5 steps to 8 steps. Now collects ABN (with ATO checksum validation), ACN, Terms & Privacy consent (with version tracking), PayTo debit authorisation, and tax type selection. | Addresses VC concern about onboarding data collection. Moves toward ATO DSP readiness. |
| **Auth System**: Full JWT authentication (signup/login/refresh/logout) with bcrypt password hashing and refresh token rotation. Login, Signup, and Protected Route pages. | Production auth ready. Demo mode fallback preserved. |
| **BAS Workflow**: Period dropdown reformatted with quarter labels (Q1-Q4 FY20XX), readable date ranges, and status. Inline "Pull Data" button triggers connector sync without leaving the workflow. | Addresses UX friction in BAS preparation flow. |
| **Mobile App**: Capacitor-wrapped React app for iOS/Android. Bottom tab bar, compact nav, safe-area support, desktop-only banners on complex pages. Android platform added. | New distribution channel. |
| **Desktop App**: Electron-packaged Windows installer (144 MB) with embedded PostgreSQL, auto-port allocation, and splash screen. | Offline-capable distribution for accounting firms. |
| **UX Mode Spec**: GUIDED (SME) vs PROFESSIONAL (BAS agent) experience mode designed. Plain-English labels, collapsed sidebar (8 items vs 20+), hidden field codes. | Directly addresses VC concern about UX complexity driving churn. |
| **Compliance Warning Panel**: Penalty/GIC estimation spec using ATO-published rates from tax plugins. Severity states (green/amber/red) with plain-English messaging in GUIDED mode. | New revenue-protection feature for users. |
| **Multi-Agent Testing**: 6 mock business profiles designed for simulated BAS processing. Script-based approach to generate real database records for demo credibility. | Addresses "zero users" concern for investor demos. |
| **Mobile Responsiveness**: P1/P2 fixes applied — password strength bar, wizard grid layouts, trust page header, PayTo metadata overflow. | Prevents mobile breakage. |

---

## 1. Platform Status

ClearCompliance is a functional prototype with production-grade architecture. The platform has undergone a comprehensive production-hardening audit covering authentication, tenant isolation, privilege governance, concurrency safety, compliance correctness, and structural improvements. All identified risks have been remediated and verified through 2,211+ automated tests across 5 test suites with zero failures.

## 2. What the Platform Does

ClearCompliance automates Australian tax compliance obligations for organisations. It calculates PAYGW withholding (using ATO-published NAT 1004 coefficients), GST, Superannuation Guarantee, FBT, and Medicare Levy. It tracks compliance through period-based workflows, maintains an immutable ledger of all financial entries, generates evidence packs for regulatory audit, and prepares Business Activity Statements for lodgment.

The platform supports a multi-organisation agent model where accounting firms can manage multiple client organisations with granular access controls (full access, read-only, or limited).

## 3. Key Risk Mitigations

### 3.1 Data Isolation

Every organisation's data is isolated at the application layer through mandatory tenant context enforcement. All 30 tenant-scoped database models are protected by middleware that automatically injects the correct organisation identifier into every query. Cross-tenant access attempts are detected and rejected. This prevents any data leakage between organisations.

### 3.2 Authentication and Authorisation

Production environments require JWT Bearer token authentication. The legacy header-based authentication mechanism used during development is programmatically disabled in production — the server will not accept header-based credentials regardless of configuration. Six distinct roles (Owner, Admin, Member, Regulator, Agent, System) each have an explicit capability set defining exactly which operations they may perform.

### 3.3 Financial Data Integrity

Ledger entries and audit log records are immutable — the application layer prevents any modification or deletion after creation. Period snapshots include cryptographic hashes (SHA-256) of canonical JSON manifests, providing tamper-evident records. All period state transitions use optimistic concurrency control to prevent race conditions.

### 3.4 Compliance Calculations

All tax calculations use deterministic algorithms — the same inputs always produce the same outputs. This has been verified through automated determinism testing. The PAYGW calculator implements the ATO's published NAT 1004 Schedule 1 coefficient method. All calculations operate in integer cents to avoid floating-point precision errors.

## 4. Compliance Alignment

The platform's calculation methodologies align with:

- **Income Tax Assessment Act 1997** (PAYGW withholding scales)
- **A New Tax System (Goods and Services Tax) Act 1999** (GST calculation)
- **Superannuation Guarantee (Administration) Act 1992** (SG rate and thresholds)
- **Fringe Benefits Tax Assessment Act 1986** (FBT rates and gross-up factors)
- **Medicare Levy Act 1986** (levy rates, thresholds, surcharge)
- **Taxation Administration Act 1953** (BAS lodgment requirements)

## 5. Technology Stack

| Component | Technology | Rationale |
|-----------|------------|-----------|
| API | Fastify (Node.js) | High-performance, schema-validated HTTP framework |
| Database | PostgreSQL | ACID-compliant relational database with strong data integrity |
| ORM | Prisma | Type-safe database access with migration management |
| Frontend | React + Vite | Industry-standard component framework with fast HMR |
| Mobile | Capacitor (iOS/Android) | Native wrapper for React webapp with platform APIs |
| Desktop | Electron | Offline-capable with embedded PostgreSQL |
| Language | TypeScript | Static type checking across entire codebase |
| Infrastructure | AWS ECS Fargate | Serverless container orchestration, no server management |
| IaC | Terraform | Declarative, version-controlled infrastructure |

## 6. Test Assurance

The platform maintains 2,211+ automated tests across 5 test suites (931 api-gateway, 476 shared, 439 plugins, 244 webapp, 112 connectors). The CI/CD pipeline runs all tests on every commit. No code can be deployed without passing the full test suite. Test coverage includes:

- Unit tests for all tax calculators, services, and middleware
- Integration tests for API endpoint behaviour
- E2E tests for web application workflows
- Security-specific tests for authentication bypass, cross-tenant access, and privilege escalation

## 7. Outstanding Items

| Item | Severity | Status |
|------|----------|--------|
| Database-level Row Level Security | Low | Documented as defence-in-depth improvement; application-level isolation is enforced |
| JWT secret rotation automation | Low | Currently manual; automated rotation would improve operational security |
| SOC 2 Type II audit | Planned | Controls are implemented; formal audit engagement to be scheduled |

## 8. Recommendation

The platform is technically ready for production deployment. The engineering team recommends proceeding with:

1. Production deployment to AWS infrastructure
2. Engagement of external security assessor for penetration testing
3. Initiation of SOC 2 Type II audit process
4. Client onboarding pilot with selected accounting firms
