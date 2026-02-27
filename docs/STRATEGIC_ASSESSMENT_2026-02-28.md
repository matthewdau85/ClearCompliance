# ClearCompliance: Senior Staff Engineer Assessment

**Date:** 28 February 2026
**Assessor:** Claude Opus 4.6 (Senior Staff Engineer + Product Architect + Systems Auditor)
**Codebase:** v1.42.0 | 508 commits | 31 days | Solo developer

---

## 1) Inferred Goal

**ClearCompliance is a multi-tenant SaaS platform that automates the preparation, tracking, and evidence generation of Australian employer tax obligations (PAYGW, GST, Super) for BAS agents who serve SMEs — replacing manual spreadsheets and disconnected tools with a single compliance workflow that produces audit-ready evidence packs.**

---

## 2) Evidence Map

### A. Code Signals

| Signal | Evidence | Files |
|--------|----------|-------|
| Domain model is tax compliance, not accounting | `LedgerEntryType` has 19 tax-specific values (PAYGW_WITHHELD, GST_COLLECTED, SUPER_CONTRIBUTED, FBT_INSTALMENT, etc.) | `infra/prisma/schema.prisma` |
| BAS lifecycle is the core workflow | `BasReturn` with status DRAFT → LODGED → PAID; `BasWorkflowPage` is a 5-step guided process | `schema.prisma`, `BasWorkflowPage.tsx` |
| ATO-sourced tax calculations | NAT 1004 coefficient tables (`y = ax - b`), 5 tax year plugins (au-2021 through au-2025), 9 tax types each | `packages/plugins/src/au-2025/index.ts` |
| Evidence = regulatory audit readiness | SHA-256 hash-chained audit logs, evidence pack signing keys mandatory in production, `RegulatorToken` for ATO access | `server.ts:64-70`, `evidence/verifier.ts` |
| B2B2C model (agents → SME clients) | `AGENT` role, `AgentClientAccess` model, `/clients` route (AGENT-only), multi-client routing | `schema.prisma`, `App.tsx:434-441` |
| Connector architecture for data ingestion | Xero, MYOB, QuickBooks, Reckon, KeyPay, Employment Hero, Basiq, PayTo | `packages/connectors/src/` |

### B. Customer Archetype

**Primary:** Registered BAS agents (small practices, 1-5 people, managing 50-200 SME clients)
**Secondary:** SME owner-operators who prepare their own BAS (progressive disclosure sidebar hides complexity)

### C. Value Proposition

"BAS preparation in minutes, audit-ready always." Connect accounting software → auto-ingest → verify on dashboard → prepare BAS → lodge (externally) → evidence pack generated automatically.

### D. Constraints Encoded in Architecture

1. **Auditability** — Hash-chained audit logs, immutable ledger, evidence pack signing
2. **Determinism** — `canonicalJson()`, `sha256()`, static coefficient tables per tax year
3. **Multi-tenancy** — 34 tenant-scoped models via Prisma middleware
4. **Safety** — "Not tax advice" disclaimers everywhere; BAS lifecycle requires explicit steps
5. **Regulatory compliance** — APP 8 cross-border consent for AI; TFN handling policy

### E. Anti-Goals (NOT a priority right now)

1. **Real-time accounting** — Single-entry, tax-focused ledger (not double-entry)
2. **ATO lodgment** — "Does NOT submit BAS to the ATO" (explicit in code)
3. **International markets** — AU-only: NAT 1004, ATO, BAS, PAYGW
4. **Payment processing** — PayTo uses `MockPaymentGateway`
5. **Consumer simplicity** — 30+ nav items, professional-grade tooling

---

## 3) Competing Hypotheses

| Hypothesis | Confidence | Key Evidence |
|-----------|-----------|--------------|
| **BAS Agent Practice Management Platform** | 75% | AGENT role, AgentClientAccess, multi-client routing, practitioner-oriented sidebar ("Do Now / Manage / Review"), B2B2C pricing docs |
| **SME Tax Compliance Self-Service** | 20% | Progressive disclosure, startup wizard, ClearLearn education module, mobile app, demo mode |
| **Compliance Infrastructure API** | 5% | OpenAPI spec, connector registry, evidence verifier CLI, heavy middleware stack |

---

## 4) Maturity Scorecard

| Dimension | Score | Justification |
|-----------|-------|---------------|
| **Prototype/Demo Readiness** | 4.5/5 | DemoApiClient covers all 50 pages. `demo-up.sh`, stress tests, edge case tests. Demo in <3 minutes with `VITE_DEMO_MODE=true`. |
| **Product Coherence** | 3.5/5 | Login → wizard → dashboard → BAS → evidence is clear. PayTo/Trust feel bolted-on. ClearLearn is separate. Some pages only exist in DemoApiClient. |
| **Domain Correctness Risk** | 3/5 | NAT 1004 coefficients present. 5 year plugins, 9 tax types. BUT: no complete BAS verified against manual calculation. Conformance tests only added recently. **Highest risk dimension.** |
| **Security Posture** | 4/5 | JWT + refresh, RBAC (6 roles, 49 actions), tenant isolation, tiered rate limiting, AES-256-GCM, evidence signing. Missing: pen test, KMS migration, DAST. |
| **Data Integrity** | 4/5 | Hash-chained audit, immutable ledger, period snapshots, idempotency, optimistic locking. Missing: BullMQ (in-memory scheduler), circuit breaker, backup verification. |
| **Observability** | 2.5/5 | Pino logging, health endpoints (4 variants), Sentry. Missing: OTel traces, Prometheus, CloudWatch, Grafana. |
| **Test Maturity** | 4/5 | ~2,834 tests, 7 CI workflows, Playwright E2E, integration tests, soak tests. Webapp tests weaker (286/28 files). |
| **DX/Onboarding** | 3.5/5 | `.env.example`, Docker Compose, `pnpm dev`, demo mode, QUICKSTART.md. No second contributor has ever onboarded. |

**Average: 3.6/5**

---

## 5) Gap Analysis

### P0: Critical Missing Capabilities

| Gap | Evidence | Impact |
|-----|----------|--------|
| **No real connector has processed live data** | All connectors have API wrappers but DemoApiClient bypasses them. No integration test hits real Xero/MYOB sandbox. | Core value proposition untested |
| **No BAS verified against manual calculation** | Conformance tests (`fc21e98`) test individual `y=ax-b` lookups, not complete BAS from ledger entries | One wrong number = lost trust forever |
| **No real user has ever logged in** | No SMTP/SES config. Seed creates `admin@demo.clearcompliance.local` only | Cannot validate onboarding or get feedback |
| **In-memory scheduler** | `SchedulerService` uses `setInterval`. No Redis/BullMQ. | Scheduled jobs lost on pod restart. Missed deadlines. |

### P1: Important Missing

| Gap | Evidence | Impact |
|-----|----------|--------|
| No email/notification delivery | No SMTP, SES, or SendGrid in deps | Can't send BAS deadline reminders |
| Xero OAuth2 not production-tested | `xero.ts` exists but no partner credentials | First pilot needs Xero |
| No client-approval workflow | No `PENDING_APPROVAL` BAS status | Agents need client sign-off |
| No PDF/working paper export | `pdfkit` in deps but no generation service | Agents need paper trail |

### P2: Nice-to-haves

- Observability (OTel, Grafana)
- Practice dashboard for multi-client agents
- Data export (CSV/JSON)

---

## 6) Roadmap

### Next 72 Hours

| # | Task | Outcome | Why First |
|---|------|---------|-----------|
| 1 | End-to-end BAS accuracy test | Test that creates 20+ ledger entries and asserts exact W1-W5, 1A, 1B, Label 9 values | Domain correctness is existential risk |
| 2 | Bump version + fix stale docs | All refs say v1.42.0 | **DONE** (commit `6db5759`) |
| 3 | Accessibility CSS fixes | `prefers-reduced-motion` + contrast fix | **DONE** (commit `6db5759`) |
| 4 | BAS delete → IrreversibleActionModal | Proper destructive action UX | **DONE** (commit `6db5759`) |
| 5 | Remove dev secrets from docker-compose | No hardcoded credentials | Security P0 |

### Next 2 Weeks

| # | Task | Outcome |
|---|------|---------|
| 6 | Xero sandbox integration test | Full connect → fetch → create ledger entries against real Xero sandbox API |
| 7 | Replace in-memory scheduler with BullMQ | Jobs survive pod restarts |
| 8 | Add email delivery (SES) | BAS deadline reminders |
| 9 | BAS agent pilot script | 10-minute end-to-end demo an agent can follow |
| 10 | Client BAS approval workflow | Agent prepares → client approves → ready to lodge |
| 11 | Engage pen tester | RFP sent to 3 firms |
| 12 | Engage lawyer for TASA/AFSL opinions | Brief sent to financial services firm |

### Next 6 Weeks

| # | Task | Outcome |
|---|------|---------|
| 13 | First Xero production integration | Xero partner app approval |
| 14 | 3 pilot partners onboarded | Real Xero data flowing |
| 15 | BAS accuracy: 10 real returns verified | Side-by-side with manual calculations |
| 16 | PI + Cyber insurance bound | Required for B2B sales |
| 17 | ATO DSP registration submitted | Regulatory requirement |
| 18 | Staging environment deployed | Terraform exists, needs activation |
| 19 | Production deployment with observability | CloudWatch, OTel |
| 20 | First paying customer ($0 → $1) | Product-market fit signal |

---

## 7) Triage Plan

### Top 3 Moves to Make First

1. **Prove BAS accuracy with 10 real-world scenarios** — Everything is irrelevant if the numbers are wrong. See `docs/BAS_ACCURACY_TEST_GUIDE.md`.

2. **Get real Xero data flowing** — Your value proposition is "connect your accounting software and we do the rest." Until Xero works for real, you are a demo.

3. **Engage the lawyer** — TASA 2009 determines whether BAS agents can use this tool. AFSL determines whether trust account features need licensing. Binary legal gates. See `docs/LEGAL_OPINIONS_REQUIRED.md`.

### Top 3 Things to NOT Do Yet

1. **Do NOT build more UI features** — 50 pages, 0 users. Build nothing until 3 BAS agents tell you what they need.

2. **Do NOT pursue SOC 2** — $20-40K, 3-6 months, zero users. Premature.

3. **Do NOT spend time on desktop/mobile apps** — BAS agents use web browsers. Freeze these.

### North-Star Demo (3 minutes)

> "I'll connect your Xero, and in 60 seconds you'll see your Q4 2025 BAS, ready to lodge. Let's compare the numbers."

**What's missing:** Xero sandbox + verified BAS accuracy + side-by-side comparison.

---

## 8) AWS Deployment Readiness

| Component | Ready? | Notes |
|-----------|--------|-------|
| GitHub Actions CI/CD | Yes | OIDC auth, ECR push, ECS deploy, S3 sync, CloudFront invalidation, smoke tests |
| Docker images | Yes | Multi-stage, non-root, healthchecks, Prisma embedded |
| Terraform (VPC, RDS, ECS, ALB, CDN, Redis) | Yes | All modules complete, production-hardened, ap-southeast-2 |
| Secrets management | Yes | AWS Secrets Manager, KMS encryption, injected via ECS |
| Webapp → AWS API connection | Yes | `VITE_API_URL` build arg, defaults to `/api` (CloudFront proxy) |
| Desktop app → AWS API | **No** | Currently embeds local PG + API. Needs reconfiguration to point at AWS. |

**Verdict:** The infrastructure is 95% ready for AWS deployment. Outstanding: enable Terraform backend (currently commented), provision ACM certificates, and run `terraform apply` for the first time.

**For the "installer that loads AWS content":** The simplest approach is to rebuild the Electron app as a thin shell that loads `https://app.clearcompliance.com.au` in a BrowserWindow — removing the embedded PostgreSQL and local API entirely. This is a ~2 hour change to `desktop-app/main.js`. However, a web-only launch (no installer) is recommended first.
