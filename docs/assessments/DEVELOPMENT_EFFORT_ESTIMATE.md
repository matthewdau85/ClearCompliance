# Development Effort Estimate

> Version 1.33.0 | 2026-02-19

---

## Executive Summary

ClearCompliance is a full-stack Australian compliance platform spanning web, desktop, and mobile. This document estimates the human development effort that would be required to build this platform from scratch, assuming a team of highly qualified engineers with relevant domain expertise.

**Bottom line: ~5 senior engineers for ~8 months, or approximately 7,000 person-hours.**

---

## 1. Platform Scope

### Codebase Metrics

| Metric | Value |
|---|---|
| Total source files (non-test) | ~600 |
| Total test files | ~139 |
| Total tests | 2,119 (0 failures) |
| HTTP endpoints | 158 |
| Prisma schema models | 30+ tenant-isolated |
| Database migrations | 27 |
| Prisma schema | 1,294 lines |

### Lines of Code by Component

| Component | LOC | Description |
|---|---|---|
| API Gateway (`apps/api-gateway/src/`) | ~26,300 | Fastify REST API, 28 route files, services, middleware |
| Webapp (`apps/webapp/src/`) | ~38,100 | React + Vite SPA, 40+ pages, progressive disclosure |
| Shared Library (`packages/shared/src/`) | ~5,500 | Contracts, validators, shared types, utilities |
| Tax Plugins (`packages/plugins/src/`) | ~3,400 | 5 financial year rule sets (au-2021 through au-2025) |
| Connectors (`packages/connectors/src/`) | ~6,300 | 15 connectors (Xero, MYOB, QuickBooks, KeyPay, banks) |
| Desktop App (`desktop-app/`) | ~4,600 | Electron main process, preload, build scripts, process manager |
| Mobile App (`mobile-app/`) | ~5,600 | Capacitor config, build scripts, platform adapters |
| Infrastructure (`infra/`) | ~1,300 | Prisma schema, Terraform IaC |
| **Total** | **~91,100** | |

---

## 2. Feature Inventory

### Core Platform (Highest Complexity)

| Feature | Subsystems | Complexity |
|---|---|---|
| Cryptographic compliance engine | SHA-256 hash-chained audit logs, Ed25519 signed evidence packs, deterministic proofs, CLI verifier | Very High |
| ATO tax calculation engine | NAT 1004 Schedule 1 PAYGW coefficients, GST, Super, FBT, PAYGI, FTC, WET, LCT, Payroll Tax | Very High |
| Multi-year tax plugin architecture | 5 financial years, 9 tax types each, checksummed rate tables, hot-swappable | High |
| Immutable double-entry ledger | Append-only with Prisma middleware enforcement, 8 entry types, reconciliation gating | High |
| Authentication & RBAC | JWT + refresh tokens, bcrypt, 6 roles, MFA (TOTP + WebAuthn), tenant-scoped permissions | High |
| Multi-tenant isolation | AsyncLocalStorage context, Prisma middleware auto-injection, 30 tenant-scoped models | High |

### Business Logic (Medium-High Complexity)

| Feature | Description |
|---|---|
| BAS preparation & lodgement workflow | 14-field manual adjustments, draft/review/lodge states, guided step-by-step |
| Outbound payment automation | Event-driven (BAS_LODGED), trust holds, ATO routing (PayTo/BPAY/NPP/EFT), retry with backoff |
| Trust account sub-ledger | Funding, holds, releases, balance tracking, reconciliation |
| PayTo agreement management | CRUD lifecycle (PENDING/ACTIVE/SUSPENDED/REVOKED), payments, mock connector |
| Allocation engine | Tax type allocation from ledger to obligations, gap analysis |
| Reconciliation system | Configurable thresholds, period-level gating, variance reporting |
| AI anomaly detection | Z-score analysis on PAYGW rates and GST totals, minimum data gating |
| AI BAS forecasting | Linear regression on locked periods, confidence assessment |
| NL search (Claude API) | Structured filter generation, Prisma query execution, keyword fallback |
| Smart categorisation | Claude API + rule-based fallback, confidence scoring |
| Compliance chatbot | Org context gathering, 20-message conversation history, pattern fallback |
| ClearLearn education module | 5 courses, lessons, quizzes, progress tracking, Ed25519 signed certificates |
| Connector ecosystem | 15 connectors (5 types), auth-method-specific configuration, mock mode |
| Automated ingestion | Scheduled fetch from connectors, tax sweep to trust accounts |

### Infrastructure & Deployment (Medium Complexity)

| Feature | Description |
|---|---|
| Desktop app (Electron) | Embedded PostgreSQL, port fallback, splash screen, process manager, auto-update, ASAR patches |
| System tray & notifications | Close-to-tray, auto-start, Windows toast notifications, quiet hours |
| Mobile app (Capacitor) | HashRouter for file:// protocol, tab bar, safe areas, desktop-only banners |
| CI/CD pipeline | Lint, unit, E2E (webapp + API), integration, commitlint, Playwright |
| AWS deployment | ECS Fargate, RDS, Terraform IaC, environment separation |
| Process manager | PID tracking, orphan cleanup, watchdog, graceful shutdown (8-phase), --shutdown IPC |

### Webapp UX (Medium Complexity)

| Feature | Description |
|---|---|
| 40+ pages | Dashboard, ledger, BAS, periods, accounts, alerts, incidents, allocations, reconciliation, etc. |
| Progressive disclosure navigation | Beginner/Intermediate/Advanced sidebar, filtered by user journey |
| BAS workflow page | Step-by-step guided flow with phase tracking |
| Regulator portal | Token-based read-only access |
| Startup wizard | 6-step onboarding (welcome, connect, ingest, PayTo, education, ready) |
| Dark mode | Full theme support with system preference detection |
| Help panels | Contextual help on every page with ATO reference links |
| Responsive design | Desktop + mobile layouts, compact navbar, bottom tab bar |
| Billing system | Plans, invoices, payment methods |

---

## 3. Team Composition

### Minimum Viable Team: 5 People

| Role | Count | Responsibilities |
|---|---|---|
| **Senior Full-Stack Engineer** | 2 | API routes, services, React pages, testing, integration |
| **Senior Backend / Tax Domain Specialist** | 1 | Tax calculation engine, ATO rules, Prisma schema, cryptographic proofs, plugin architecture |
| **Frontend / UX Engineer** | 1 | React components, responsive design, accessibility, mobile adaptation, progressive disclosure |
| **DevOps / Platform Engineer** | 1 | Electron desktop app, Capacitor mobile, AWS Terraform, CI/CD, process management |

### Compressed Team: 3 People

Achievable with 3 very senior generalists (8+ years each), each covering multiple domains. Requires individuals comfortable with both frontend and backend, plus at least one person with Australian tax domain expertise. Timeline extends to 10-12 months.

### Solo Developer: 1 Person

A single highly skilled senior engineer with full-stack, desktop, mobile, DevOps, and compliance domain knowledge: 14-18 months working full-time. This is an exceptionally rare skill intersection.

---

## 4. Timeline Estimate (5-Person Team)

| Phase | Duration | Cumulative | Key Deliverables |
|---|---|---|---|
| **Architecture & Foundation** | 3-4 weeks | 4 weeks | Monorepo setup, Prisma schema, auth system, RBAC, tenant isolation, CI/CD |
| **Core Ledger & Tax Engine** | 6-8 weeks | 12 weeks | Immutable ledger, hash chains, 5 tax year plugins, 9 tax types, PAYGW coefficients |
| **BAS & Compliance** | 4-5 weeks | 17 weeks | BAS preparation, evidence packs (Ed25519), reconciliation, allocations, alerts |
| **AI/ML & Intelligence** | 4-5 weeks | 22 weeks | Anomaly detection, forecasting, NL search, categorisation, chatbot |
| **Payments & Trust** | 3-4 weeks | 26 weeks | PayTo, trust sub-ledger, outbound automation, ATO routing |
| **Desktop & Mobile** | 3-4 weeks | 30 weeks | Electron (embedded PG, process manager, tray), Capacitor mobile |
| **Hardening & Polish** | 3-4 weeks | 34 weeks | 2,119 tests, security audit, docs, performance, accessibility |

**Total: ~34 weeks (8 months)**

### Critical Path Items

1. **Tax calculation engine** — deepest domain complexity; must correctly implement ATO-published NAT 1004 Schedule 1 coefficients for 5 financial years. A single mistake here means incorrect PAYGW withholding for every employee.
2. **Cryptographic proof system** — SHA-256 hash chains and Ed25519 signatures require careful implementation. The immutability guarantee is the platform's core differentiator.
3. **Electron embedded PostgreSQL** — getting a reliable embedded database inside a Windows installer with proper process lifecycle management is a significant engineering challenge (ASAR patching, privilege detection, PG version guards, port fallback).

---

## 5. Effort Summary

| Metric | Estimate |
|---|---|
| **Team size** | 5 senior engineers |
| **Duration** | ~8 months |
| **Total person-hours** | ~7,000 |
| **Lines of code** | ~91,100 |
| **Tests written** | 2,119 |
| **Compressed (3 people)** | ~10-12 months / ~5,500 person-hours |
| **Solo developer** | ~14-18 months / ~2,500-3,000 person-hours |

### Cost Estimate (Australian Market Rates)

| Team Size | Duration | Annual Rate per Engineer | Total Cost |
|---|---|---|---|
| 5 engineers | 8 months | $180,000 - $220,000 | $600,000 - $730,000 |
| 3 engineers | 11 months | $200,000 - $240,000 | $550,000 - $660,000 |
| 1 engineer | 16 months | $200,000 - $240,000 | $270,000 - $320,000 |

Rates assume senior-level Australian engineers (8+ years experience) with relevant domain expertise. Contract/consulting rates would be 30-50% higher.

---

## 6. Specialist Skills Required

| Skill | Why | Rarity |
|---|---|---|
| Australian tax law (PAYGW, GST, FBT) | NAT 1004 coefficient tables, BAS lodgement rules, super guarantee rates | Rare in software engineers |
| Cryptographic engineering | SHA-256 hash chains, Ed25519 signing, deterministic proof generation | Moderate |
| Electron / embedded databases | Embedded PostgreSQL in Electron with ASAR patching, process management | Uncommon |
| Real-time payment systems | PayTo (NPP), BPAY, trust account management, hold/release patterns | Uncommon in SME space |
| Multi-tenant SaaS architecture | Prisma middleware-based isolation, AsyncLocalStorage, RBAC | Common at senior level |
| React / TypeScript full-stack | React 19, Vite, TanStack Query, Fastify, Prisma | Common |

The intersection of **Australian tax domain expertise** + **cryptographic engineering** + **full-stack SaaS** is the rarest combination. Most compliance platforms solve this by hiring accountants separately from engineers, but ClearCompliance's transparent calculation approach requires engineers who deeply understand the tax rules.

---

## 7. What Makes This Non-Trivial

1. **No existing open-source foundation** — There is no open-source Australian compliance engine to build on. Every tax table, coefficient, and rule was implemented from ATO source publications.

2. **Cryptographic guarantees are architecture-deep** — Hash chains and signing cannot be bolted on after the fact. They must be designed into the data model from day one.

3. **Desktop + web + mobile from a single codebase** — The same React app runs in a browser, inside Electron with embedded PostgreSQL, and inside Capacitor on Android/iOS. Each environment has different routing, API access, and capability constraints.

4. **Correctness is non-negotiable** — A bug in PAYGW withholding means employers submit incorrect amounts to the ATO. The platform must be right, and must prove it is right (hence cryptographic proofs).

5. **Regulatory surface area** — 9 tax types across 5 financial years means 45 distinct rule sets that must be independently correct, with rates that change annually.
