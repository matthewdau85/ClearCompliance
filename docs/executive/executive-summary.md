# Executive Summary

## ClearCompliance Platform

**Version:** 1.10.0
**Classification:** Commercial-in-Confidence
**Date:** 2026-02-13
**Author:** ClearCompliance Engineering

---

## 1. Purpose

ClearCompliance is an Australian tax compliance management platform designed for accounting firms, bookkeepers, and businesses that manage PAYGW, GST, Superannuation Guarantee, FBT, and BAS obligations. The platform provides automated calculation, period-based compliance tracking, immutable ledger management, evidence pack generation, and regulatory audit support.

## 2. Platform Scope

| Capability | Description |
|------------|-------------|
| **Tax Calculation** | ATO-certified PAYGW (NAT 1004 Schedule 1), GST (1/11th method), Super Guarantee (11.5% FY2025), FBT (47% rate, Type 1/2 gross-up), Medicare Levy (2%/1%/exempt with shade-in and surcharge), PAYG Instalments |
| **Period Management** | Quarterly and monthly compliance periods with full lifecycle (OPEN -> LOCKED -> ARCHIVED), optimistic concurrency control, cryptographic snapshots |
| **Ledger** | Immutable append-only ledger with 8 entry types, automatic balance reconciliation, cross-entry validation |
| **BAS** | Business Activity Statement preparation, lodgement workflow, auto-payment scheduling |
| **Reconciliation** | Automated reconciliation of PAYGW, GST, and Super obligations against ledger entries |
| **Evidence Packs** | Cryptographically-signed evidence packs for regulator review with canonical JSON and SHA-256 hashing |
| **Multi-Tenancy** | Full tenant isolation with AsyncLocalStorage-based context propagation and Prisma middleware enforcement |
| **Agent/Client** | Multi-organisation agent model allowing accounting firms to manage multiple client organisations with scoped access levels (FULL, READ_ONLY, LIMITED) |
| **Education** | ClearLearn module with 5 built-in compliance courses, progress tracking, and certification |
| **AI Features** | Anomaly detection (Z-score), BAS forecasting (linear regression), natural language search, smart categorisation, compliance chatbot |

## 3. Architecture Summary

ClearCompliance is a TypeScript monorepo comprising:

- **API Gateway** (`apps/api-gateway`): Fastify-based REST API with 111 HTTP endpoints, Prisma ORM, PostgreSQL
- **Web Application** (`apps/webapp`): React + Vite SPA with role-based UI rendering
- **Shared Package** (`packages/shared`): RBAC, tax calculators, contracts, configuration, cryptographic utilities
- **Connectors** (`packages/connectors`): Integration adapters for QuickBooks, Xero, MYOB, Reckon, banking APIs, payroll systems
- **Plugins** (`packages/plugins`): Tax schedule plugins (AU 2021-2024)

## 4. Security Posture

| Control | Implementation |
|---------|---------------|
| Authentication | JWT Bearer tokens (15-minute access, 7-day refresh with SHA-256 hash storage) |
| Authorisation | Role-Based Access Control with 6 roles and 40+ capabilities |
| Tenant Isolation | AsyncLocalStorage + Prisma middleware on 24 models; cross-tenant requests rejected |
| Data Integrity | Immutable ledger entries, immutable audit log, cryptographic period snapshots |
| Production Hardening | Header-based auth disabled in production, JWT_SECRET startup assertion, privilege audit logging |
| Concurrency | Optimistic locking on all period state mutations with version-based conflict detection |

## 5. Compliance Alignment

| Standard | Status |
|----------|--------|
| ATO NAT 1004 (PAYGW coefficients) | Implemented and tested across 4 financial years |
| GST Act 1999 (1/11th calculation) | Implemented |
| SG Act 1992 (Superannuation Guarantee) | Implemented at 11.5% (FY2025) |
| FBT Assessment Act 1986 | Implemented with Type 1 (2.0802) and Type 2 (1.8868) gross-up |
| Medicare Levy Act 1986 | Full/half/exempt with shade-in and surcharge tiers |
| Privacy Act 1988 / APPs | Tenant isolation, encryption at rest, audit logging |

## 6. Test Coverage

| Suite | Tests | Status |
|-------|-------|--------|
| API Gateway | 675 | All Pass |
| Shared | 322 | All Pass |
| Webapp | 107 | All Pass |
| Connectors | 56 | All Pass |
| Plugins | 381 | All Pass |
| **Total** | **1,541** | **0 Failures** |

## 7. Deployment

Target deployment: AWS ECS Fargate with RDS PostgreSQL, behind Application Load Balancer with TLS termination. Infrastructure defined as code via Terraform. CI/CD pipeline includes lint, unit tests, E2E tests, integration tests, and commitlint enforcement.

## 8. Risk Assessment

All 13 production-hardening risks identified during the v1.10.0 audit have been closed. Three residual low-severity risks remain documented in the risk assessment (database-level RLS, JWT rotation automation, agent access enforcement layer). None are release-blocking.
