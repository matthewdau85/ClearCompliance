# Executive Summary

## ClearCompliance Platform

**Version:** 1.33.0
**Classification:** Commercial-in-Confidence
**Date:** 2026-02-20
**Author:** ClearCompliance Engineering
**Status:** Functional prototype — all features working in demo mode. Production deployment, real data integrations, and ATO DSP registration pending.

---

## 1. Purpose

ClearCompliance is an Australian tax compliance management platform designed for accounting firms, bookkeepers, and businesses that manage PAYGW, GST, Superannuation Guarantee, FBT, and BAS obligations. The platform provides automated calculation, period-based compliance tracking, immutable ledger management, evidence pack generation, and regulatory audit support.

## 2. Platform Scope

| Capability | Description |
|------------|-------------|
| **Tax Calculation** | PAYGW (NAT 1004), GST (1/11th), Super (11.5%), FBT (47%), Medicare Levy, PAYG Instalments |
| **Period Management** | Quarterly/monthly periods (OPEN->LOCKED->ARCHIVED), optimistic concurrency, crypto snapshots |
| **Ledger** | Immutable append-only, 8 entry types, auto balance reconciliation, cross-entry validation |
| **BAS** | Business Activity Statement preparation, lodgment workflow, auto-payment scheduling |
| **Reconciliation** | Automated reconciliation of PAYGW, GST, and Super obligations against ledger entries |
| **Evidence Packs** | Crypto-signed packs for regulator review; canonical JSON + SHA-256 hashing |
| **Multi-Tenancy** | Full tenant isolation via AsyncLocalStorage + Prisma middleware enforcement |
| **Agent/Client** | Multi-org agent model; accounting firms manage clients with scoped access (FULL/READ_ONLY/LIMITED) |
| **Education** | ClearLearn module with 5 built-in compliance courses, progress tracking, and certification |
| **AI Features** | Anomaly detection (Z-score), BAS forecasting, NL search, smart categorisation, chatbot |

## 3. Architecture Summary

ClearCompliance is a TypeScript monorepo comprising:

- **API Gateway** (`apps/api-gateway`): Fastify-based REST API with ~190 HTTP endpoints, Prisma ORM, PostgreSQL
- **Web Application** (`apps/webapp`): React + Vite SPA with role-based UI rendering
- **Shared Package** (`packages/shared`): RBAC, tax calculators, contracts, configuration, cryptographic utilities
- **Connectors** (`packages/connectors`): 17 integration adapters across 6 categories — Accounting Software (Xero, MYOB, QuickBooks, Reckon), Bank Feeds (ANZ, CBA, Westpac, NAB, Basiq), Payroll (KeyPay, Employment Hero), POS (Square, Lightspeed), ATO (STP, BAS), Payment Gateway (PayTo)
- **Plugins** (`packages/plugins`): Tax schedule plugins (AU 2021-2025)

## 4. Security Posture

| Control | Implementation |
|---------|---------------|
| Authentication | JWT Bearer tokens (15-minute access, 7-day refresh with SHA-256 hash storage) |
| Authorisation | Role-Based Access Control with 6 roles and 40+ capabilities |
| Tenant Isolation | AsyncLocalStorage + Prisma middleware on 41 models; cross-tenant requests rejected |
| Data Integrity | Immutable ledger entries, immutable audit log, cryptographic period snapshots |
| Production Hardening | Header auth disabled in prod, JWT_SECRET assertion, privilege audit logging |
| Concurrency | Optimistic locking on all period state mutations with version-based conflict detection |

## 5. Compliance Alignment

| Standard | Status |
|----------|--------|
| ATO NAT 1004 (PAYGW coefficients) | Implemented and tested across 5 financial years |
| GST Act 1999 (1/11th calculation) | Implemented |
| SG Act 1992 (Superannuation Guarantee) | Implemented at 11.5% (FY2025) |
| FBT Assessment Act 1986 | Implemented with Type 1 (2.0802) and Type 2 (1.8868) gross-up |
| Medicare Levy Act 1986 | Full/half/exempt with shade-in and surcharge tiers |
| Privacy Act 1988 / APPs | Tenant isolation, encryption at rest, audit logging |

## 6. Test Coverage

| Suite | Tests | Status |
|-------|-------|--------|
| API Gateway | 921 | All Pass |
| Shared | 517 | All Pass |
| Plugins | 444 | All Pass |
| Webapp | 125 | All Pass |
| Connectors | 112 | All Pass |
| **Total** | **2,211+** | **0 Failures** |

## 7. Deployment

Target deployment: AWS ECS Fargate with RDS PostgreSQL, behind Application Load Balancer with TLS termination. Infrastructure defined as code via Terraform. CI/CD pipeline includes lint, unit tests, E2E tests, integration tests, and commitlint enforcement.

## 8. Risk Assessment

All 13 production-hardening risks identified during the v1.10.0 audit have been closed. Three residual low-severity risks remain documented in the risk assessment (database-level RLS, JWT rotation automation, agent access enforcement layer). None are release-blocking.
