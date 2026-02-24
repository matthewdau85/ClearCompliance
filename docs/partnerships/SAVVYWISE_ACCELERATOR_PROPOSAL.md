# ClearCompliance x SavvyWise — 6-Week Accelerator Engagement

**Document ID:** ACCEL-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Confidential — Strategic
**Prepared by:** ClearCompliance Pty Ltd
**For:** SavvyWise Pty Ltd (ABN 52 689 383 391)

---

## 1. What We Have Built

ClearCompliance is not a single-purpose tool. It is a compliance operating system for Australian businesses — a platform that spans the full lifecycle from data ingestion through tax calculation, reconciliation, BAS lodgment, payment automation, and cryptographic evidence generation. What follows is a summary of what already exists and works.

### 1.1 Platform Scale

| Dimension | Metric |
|-----------|--------|
| API endpoints | ~220 across 35 route modules (Fastify, all under `/v1/`) |
| Database models | 43 Prisma models with full relational integrity |
| Automated tests | 2,211 passing across 146 test files, 0 failures |
| Source files | 460+ across 5 workspaces |
| Current version | v1.37.0 — 100% spec alignment |

### 1.2 Core Architecture

**Multi-tenant by design.** Every request passes through a deterministic middleware pipeline: request ID assignment, rate limiting, JWT authentication, AsyncLocalStorage tenant context injection, and idempotency validation. Prisma middleware enforces tenant isolation on 41 models at the ORM layer — no service can accidentally read or write across organisations. 41 services encapsulate all business logic with constructor-injected Prisma clients.

**Immutable financial ledger.** LedgerEntry and AuditLog models are protected by Prisma middleware that blocks all update, delete, and upsert operations. Corrections follow standard accounting practice: new entries, never mutations. Every ledger entry participates in a SHA-256 hash chain, and evidence packs are signed with Ed25519 keys. A standalone CLI verifier can validate any evidence pack offline.

**Defence in depth.** Six security layers: HTTPS + CORS, JWT auth with MFA (TOTP, WebAuthn/passkeys, recovery codes), 48 RBAC actions across 6 roles (OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, AUDITOR), Prisma-level tenant isolation, ORM-enforced immutability, and dual audit logs (business + security events).

### 1.3 Tax Calculation Engine

Eight federal tax types, each backed by deterministic, testable calculation logic:

| Tax Type | Calculation Method |
|----------|-------------------|
| PAYGW | ATO-published NAT 1004 coefficient tables (Scale 1 + Scale 2, HELP/SFSS loading) |
| GST | 1/11 of GST-inclusive amounts, with exemptions and threshold monitoring |
| Super | Percentage of OTE (11.5% for 2024-25), with maximum contribution base capping |
| FBT | Type 1 / Type 2 gross-up at 47% rate |
| PAYG Instalments | Instalment rate applied to business income |
| Fuel Tax Credits | ATO fuel tax credits schedule |
| WET | 29% of wholesale wine value |
| LCT | 33% above luxury car tax threshold |

Five tax year plugins (AU 2021-2025) with versioned coefficient tables. Plugin loader resolves by financial year. All calculations are deterministic with golden fixture verification. Additional calculators include GIC/SGC interest, Medicare Levy configuration, and payment summary generation.

### 1.4 BAS Lifecycle

A five-step workflow manages the complete BAS process:

1. **Ingest** — Connectors pull transaction data from external systems; ingest sweep service processes queue.
2. **Review** — Allocations engine distributes tax obligations across accounts; AI anomaly detection flags statistical outliers.
3. **Reconcile** — Source-to-ledger reconciliation with variance thresholds; period cannot lock until reconciliation passes.
4. **Prepare** — Auto-calculate BAS amounts from locked period ledger entries (30+ BAS fields). Manual adjustment of 14 fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B, 6A/6B, 7C). Draft status allows iterative refinement.
5. **Lodge** — Transition to LODGED, create BAS_PAYMENT ledger entries, emit BAS_LODGED domain event to trigger payment pipeline.

Period locking is reconciliation-gated with optimistic concurrency. The webapp includes an IrreversibleActionModal for destructive operations.

### 1.5 SBR Integration

Standard Business Reporting submission infrastructure is implemented:

- **Payload builder**: Serialises BasReturn fields into SBR-compliant structure (XML/JSON), including GST (G1-G11, 1A/1B), PAYGW (W1-W5), PAYG Instalments (T1-T9), FBT (F1-F3), Fuel Tax Credits (7D), and calculated labels (5A/5B, 6A/6B, 8A, Label 9).
- **STP Phase 2**: Queue STP payroll, finalisation, and update events with per-employee breakdown.
- **Submission queue**: Idempotency via SHA-256 key generation (`org:type:sourceEntityId`). Status lifecycle: QUEUED, SUBMITTING, SUBMITTED, ACCEPTED, REJECTED, DEAD_LETTER.
- **Retry with exponential backoff**: 5min / 15min / 60min / 240min schedule, 4 retries before dead-lettering.
- **Dead-letter queue**: Manual inspection and requeue capability.
- **Outage handling**: "Accepted but delayed" status with catch-up processing when ATO comes back online.
- **M2M credential management**: Store DSP software ID, private key (PEM), public key fingerprint, token endpoint. Credential validation and access token generation for sandbox/production.
- 13 API endpoints across queue, submission, dead-letter, retry, delayed processing, and credential management.

**Current state:** Sandbox simulation. The endpoint wiring, state machine, retry logic, and payload structure are production-ready. What remains is the real HTTP call to `sbr.ato.gov.au` with signed XML and ATO DSP certification.

### 1.6 Refund Verification

A 6-state machine tracks ATO refund verification under TAA 1953 s 8AAZLGA:

```
REFUND_EXPECTED → REFUND_NOTIFIED → INFO_REQUESTED → UNDER_REVIEW → RELEASED
                                                                    → OFFSET
```

- **SLA timers**: Day 14 (standard processing), Day 30 (extended review notification), Day 60 (formal objection window). Automated daily SLA alert checks with flag persistence.
- **Evidence checklists**: Default 6-item checklist (BAS copy, bank statements, source documents, tax invoices, payroll records, activity statement history). Per-verification checklist state.
- **Secure messaging templates**: Information response, formal objection (Part IVC TAA 1953), and follow-up templates with placeholder interpolation for amounts, dates, ABN, and organisation details.

### 1.7 Payment Automation

**Outbound payments** are event-driven. When a BAS is lodged, the domain event bus emits `BAS_LODGED`, which triggers the outbound payment pipeline:

1. Idempotency check (SHA-256)
2. Trust balance verification (available = ledger balance - active holds)
3. Trust hold placement (72-hour expiry)
4. ATO payment route resolution: PayTo (active agreement) → BPAY (org has CRN) → NPP → EFT fallback
5. Velocity check
6. Gateway submission (settlement or retry)

Retry: exponential backoff (5min / 20min / 80min), max 3 retries. Daily reconciliation polling. Hold release on settlement, expiry, or cancellation. The PaymentGateway interface (hexagonal port) supports mock and real providers.

**PayTo** agreement lifecycle: create, activate, suspend, revoke. Payment submission with settlement tracking. Trust account management with fund tracking and hold/release lifecycle.

### 1.8 Connectors

18 connectors across 5 categories:

| Category | Connectors | Auth |
|----------|-----------|------|
| Accounting | Xero (real OAuth2 + pagination), QuickBooks, MYOB, Reckon | OAuth2 / API Key |
| Bank Feeds | CBA, NAB, Westpac, ANZ, Basiq | API Key |
| Payroll | KeyPay, Employment Hero | API Key |
| ATO | ATO Portal (STP, BAS) | Machine Credential / X.509 |
| Payments | PayTo, Mock Payment Gateway | API Key / Machine Credential |

Xero is the only fully-implemented connector (OAuth2 flow, token refresh, paginated transaction fetch, balanced contra journal push, chart of accounts import). All others have validated connector shells with correct interface contracts and mock data.

### 1.9 AI Features

Five AI capabilities, all with rule-based fallback when `ANTHROPIC_API_KEY` is not configured:

1. **Anomaly detection**: Z-score analysis on PAYGW rates and GST amounts. Requires 6+ periods for statistical significance (z > 2).
2. **BAS forecasting**: Linear regression on historical locked period amounts with confidence intervals.
3. **Natural language search**: Claude API extracts intent, converts to structured Prisma query. Keyword fallback.
4. **Smart categorisation**: Transaction classification with rule-based fallback.
5. **Compliance chatbot**: Organisation context gathering (accounts, periods, obligations, recent BAS), conversation history persistence, Claude API with system prompt.

### 1.10 Enterprise Features

- **SSO/SAML/OIDC**: Per-organisation configuration (Xero, SAML, OIDC providers). SAML SP metadata generation, signed request support, JWKS endpoint validation. JIT (just-in-time) provisioning with configurable default role. SSO-only mode, attribute mapping, group-to-role mapping. 5 API endpoints.
- **SLA Dashboard**: Aggregated and per-item SLA metrics across 4 service types — BAS lodgment timelines, payment obligation deadlines, connector sync health, and refund verification turnaround. Business day calculation, compliant/at-risk/breached bucketing.
- **ATO Monitor**: URL health checks for ATO systems with SHA-256 content change detection.
- **ClearLearn**: 5 built-in courses (PAYGW, GST, Super, Evidence Packs, FBT), lesson progress tracking, quiz scoring, certificate generation.
- **Agent multi-org access**: Agent-client switching with role grants per client organisation. Tenant context switch via `X-Acting-Organisation-Id` header.
- **Team management**: Invite members, role assignment, clickable member cards. Account lockout (5-attempt limit, 15min cooldown), session revocation on password change.
- **Exports**: Ledger CSV, Audit Log CSV, BAS HTML print (ATO-style), evidence pack listing with verification status.

### 1.11 Delivery Platforms

- **Web**: React 18 + Vite + TailwindCSS + Recharts. 33 pages, dual-mode API client (JWT/demo). 5-step startup wizard, guided tour, regulator portal, organisation switcher.
- **Desktop**: Electron with embedded PostgreSQL 16. NSIS (Windows), DMG (macOS), AppImage (Linux). Auto-migrations, system tray, toast notifications, quiet hours.
- **Mobile**: Capacitor 6 for iOS/Android. Bottom tab bar navigation, safe area handling, desktop-only banners on complex pages.

### 1.12 Testing and CI

2,211 automated tests (931 api-gateway, 476 shared, 439 plugins, 246 webapp, 112 connectors). Vitest for all test execution. Service tests with mocked Prisma, route tests with Fastify `inject()`, component tests with React Testing Library. GitHub Actions CI: lint, unit tests, E2E (Playwright), integration tests, commitlint.

---

## 2. What Is Production-Ready vs What Needs the Accelerator

### Already Production-Grade

These components are architecturally complete, tested, and ready for real workloads:

- Multi-tenant isolation with AsyncLocalStorage + Prisma middleware
- JWT auth with MFA (TOTP, WebAuthn, recovery codes) and refresh token rotation
- Immutable ledger with SHA-256 hash chain and Ed25519-signed evidence packs
- Deterministic tax calculation engine (8 tax types, 5 financial years)
- BAS lifecycle (Ingest → Review → Reconcile → Prepare → Lodge) with 30+ field support
- Period locking with reconciliation gating and optimistic concurrency
- RBAC (6 roles, 48 actions) with capability-based authorisation
- Domain event system with error isolation
- Outbound payment state machine with idempotency and trust hold management
- SBR submission queue with exponential backoff, dead-letter, and outage handling
- Refund verification state machine with SLA timers and evidence checklists
- SSO/SAML/OIDC configuration with JIT provisioning
- SLA dashboard across 4 service types
- AI features with graceful degradation
- 2,211 automated tests, 0 failures

### Where the Accelerator Focuses

These areas have the architecture and logic in place but need the final integration, certification, or hardening step to go live:

| Area | What Exists | What Remains |
|------|------------|-------------|
| **SBR lodgment** | Payload builder, queue, retry, DLQ, M2M credentials | Real ATO SBR endpoint integration, DSP certification, signed XML generation |
| **Connector activation** | 18 connectors with correct interface contracts, Xero fully real | Activate remaining 17 mock connectors with real API integrations |
| **ATO payment routing** | PayTo/BPAY/NPP/EFT routing logic, gateway interface | Real payment gateway provider integration |
| **Security certification** | Defence-in-depth architecture, OWASP headers, rate limiting | Penetration testing, SOC 2 readiness audit, APP 8 formal review |
| **Go-to-market** | Complete platform, desktop + mobile apps, demo mode | Pricing, onboarding flows, marketing site, customer support infrastructure |

---

## 3. The 6-Week Accelerator

### What We Are Asking For

We are seeking a structured engagement where SavvyWise's expertise in ATO integrations, tax compliance workflows, and go-to-market strategy within the Australian accounting profession accelerates ClearCompliance from "architecturally complete" to "market-ready." The platform is not early-stage. The calculus is not "can this be built?" — it has been built. The question is: what does the last mile to production look like, and where can a domain expert compress the timeline?

### Week 1-2: Platform Audit and SBR Certification Path

**Objective:** Independent validation of the platform's compliance architecture and a clear path to ATO DSP certification.

| Activity | Detail |
|----------|--------|
| Architecture review | Walk through the 35 route modules, 41 services, Prisma middleware stack (immutability → soft delete → tenant isolation), and domain event system. Identify any compliance gaps not caught by the 2,211-test suite. |
| Tax calculation audit | Verify the 8 tax type implementations against current ATO schedules. Validate NAT 1004 coefficient tables (PAYGW), GST exemption handling, Super capping logic, FBT gross-up factors. |
| SBR payload review | Assess the SBR payload builder output (BAS lodgment + STP Phase 2) against ATO SBR schema requirements. Identify field mapping gaps, XML serialisation requirements, and digital signature needs. |
| DSP certification roadmap | Document the step-by-step path from sandbox simulation to ATO DSP registration. Identify required testing environments, conformance test suites, and ATO contact points. |
| Evidence pack review | Validate the Ed25519 signing + SHA-256 hash chain + ZIP bundle + manifest approach against ATO evidence requirements and common audit expectations. |

**Deliverable:** Written audit report with compliance gaps (if any), DSP certification roadmap with timeline, and prioritised remediation list.

### Week 3-4: Connector Activation and Payment Integration

**Objective:** Move the highest-value connectors from mock to real, and establish the payment gateway integration path.

| Activity | Detail |
|----------|--------|
| Connector prioritisation | Based on SavvyWise's market intelligence (which accounting software, banks, and payroll systems their 500+ firms actually use), rank the 17 mock connectors by activation priority. |
| Connector activation plan | For top 3-5 connectors: document API access requirements, OAuth app registration process, sandbox credentials, and data mapping from external schema to APGMS accounts. |
| Payment gateway assessment | Evaluate real payment gateway providers (Zepto, Monoova, Assembly) against the existing PaymentGateway hexagonal interface. Assess PayTo/BPAY/NPP/EFT support, settlement SLAs, and fee structures. |
| Refund verification workflow review | Walk through the 6-state machine, SLA timers, evidence checklists, and messaging templates. Validate against actual ATO refund processes and s 8AAZLGA requirements. |

**Deliverable:** Prioritised connector activation plan with effort estimates, payment gateway recommendation with integration spec, refund workflow validation report.

### Week 5: Security Readiness and Enterprise Hardening

**Objective:** Prepare the platform for enterprise customers and regulated environments.

| Activity | Detail |
|----------|--------|
| Security architecture review | Assess the 6-layer defence model: HTTPS/CORS, JWT+MFA, RBAC (48 actions), tenant isolation (41 models), immutability guard, dual audit logs. Identify gaps for SOC 2 Type II readiness. |
| SSO integration testing | Validate the SAML/OIDC configuration against real identity providers (Azure AD, Okta, Google Workspace). Test JIT provisioning, attribute mapping, group-role mapping, and SSO-only mode. |
| Data residency review | Assess APP 8 compliance for data flows: Prisma → PostgreSQL (AU-hosted), AI features → Anthropic (US), connector OAuth → external providers. Document data residency posture. |
| Penetration test scoping | Define scope for an independent pen test covering: API endpoints, auth flows, tenant isolation boundaries, connector credential storage (AES-256-GCM), evidence signing key management. |

**Deliverable:** Security gap analysis, SSO integration test results, pen test scope document, APP 8 data flow map.

### Week 6: Go-to-Market Strategy

**Objective:** Define the path from "complete platform" to "paying customers."

| Activity | Detail |
|----------|--------|
| Market positioning | Position ClearCompliance against the existing landscape (Xero, MYOB, standalone BAS tools). Identify the differentiation: cryptographic evidence, 8 tax types, payment automation, AI features, desktop/mobile delivery. |
| Pricing model | Develop per-org SaaS pricing tiers based on feature usage (base compliance, AI features, PayTo payments, ClearLearn, agent multi-org). Benchmark against SavvyWise's knowledge of accounting firm willingness to pay. |
| Channel strategy | Evaluate distribution channels: direct to accountants, SavvyWise referral partnership (per existing proposal PART-001), accounting industry events, Xero/MYOB marketplace listings. |
| Pilot programme design | Define a 10-firm pilot programme: selection criteria, onboarding process, success metrics, feedback cadence, pricing (free tier vs discounted). |
| SavvyWise integration scoping | Based on the full platform context, refine the integration architecture from PART-001 (API-to-API for contextual research, webhooks for legislative change alerting). Estimate effort with full knowledge of the existing 35 route modules and AI infrastructure. |

**Deliverable:** Go-to-market plan, pricing model, pilot programme design, refined SavvyWise integration spec.

---

## 4. Success Metrics

### Accelerator Exit Criteria

| KPI | Target | Measurement |
|-----|--------|-------------|
| Compliance gaps identified | All documented with severity rating | Audit report |
| DSP certification path | Step-by-step plan with timeline | Written roadmap |
| Connector activation priority | Top 5 ranked with effort estimates | Prioritisation document |
| Payment gateway selected | Provider chosen with integration spec | Recommendation report |
| Security gaps for SOC 2 | All documented with remediation plan | Gap analysis |
| SSO validated | At least 1 real IdP tested end-to-end | Test results |
| Pricing model | 3 tiers defined with unit economics | Pricing document |
| Pilot programme | Ready to launch with 10-firm target list | Programme design |
| SavvyWise integration | Refined spec with effort estimate | Integration document |

### Platform Health Metrics (Baseline)

These are not accelerator deliverables — they are the starting point SavvyWise will be working with:

| Metric | Current Value |
|--------|--------------|
| Test suite | 2,211 tests, 0 failures, 146 files |
| Spec alignment | 100% (all gaps closed as of v1.37.0) |
| API endpoints | ~220 across 35 route modules |
| Database models | 43 with tenant isolation on 41 |
| RBAC actions | 48 across 6 roles |
| Tax types | 8 federal + Medicare Levy configuration |
| Connectors | 18 (1 real, 17 mock with validated contracts) |
| Delivery platforms | Web, Desktop (Win/Mac/Linux), Mobile (iOS/Android) |
| SBR submission types | 4 (BAS_LODGMENT, STP_PAYROLL, STP_FINALISATION, STP_UPDATE) |

---

## 5. Where We Value SavvyWise's Help

We are not asking SavvyWise to evaluate a prototype. The platform has 460+ source files, 43 database models, a 6-layer security architecture, and 2,211 passing tests. What we need is domain expertise applied to a system that is architecturally complete but not yet market-tested.

Specifically:

1. **ATO integration expertise.** The SBR payload builder outputs the right fields. The queue, retry, and dead-letter infrastructure exists. What we need is someone who has been through ATO DSP certification and can tell us where sandbox reality diverges from production requirements — before we discover it ourselves.

2. **Market intelligence.** We have 18 connectors. SavvyWise has 500+ accounting firms. Which connectors matter most? Which ones can wait? This is not a technical question — it is a market question, and SavvyWise's installed base is the answer.

3. **Security validation.** We have built defence in depth (JWT + MFA, RBAC, tenant isolation, immutable ledger, dual audit logs, evidence signing). What we need is an independent eye that can say "this is SOC 2-ready" or "these three things need to change first."

4. **Pricing reality check.** We have a platform that spans compliance, payments, AI, education, and multi-org agent access. What does an Australian accounting firm actually pay for compliance tooling? SavvyWise operates in this market. We do not — yet.

5. **Integration co-design.** The existing partnership proposal (PART-001) was written without SavvyWise having seen the full platform. With 35 route modules, a domain event bus, an AI chatbot with organisation context, and SSO infrastructure already in place, the integration surface area is broader than initially scoped. The accelerator would let us co-design the integration with full technical context.

---

## 6. Engagement Terms

| Term | Detail |
|------|--------|
| Duration | 6 weeks |
| Structure | Weekly half-day working sessions + async review |
| Access | Full codebase read access, staging environment, documentation |
| Confidentiality | Mutual NDA (existing or new) |
| IP | All ClearCompliance IP remains with ClearCompliance. Accelerator deliverables (reports, recommendations) are jointly owned. |
| Compensation | To be discussed — options include fixed fee, equity grant, or deferred fee tied to pilot programme launch |
| Relationship to PART-001 | The accelerator is independent of but complementary to the partnership proposal. Accelerator findings will inform the integration scope and timeline in PART-001. |

---

## 7. Why Now

ClearCompliance is at the inflection point between "built" and "shipped." The architecture is complete. The test suite is green. The feature set spans compliance, payments, AI, education, and multi-platform delivery. What separates us from market is not engineering capacity — it is domain validation, ATO certification, and go-to-market strategy.

SavvyWise is 7 months post-incorporation with 500+ firm registrations and deep ATO domain knowledge. The window for establishing this relationship is narrow: before SavvyWise's Series A reprices partnerships, and before competitors notice a compliance platform with 8 tax types, cryptographic evidence, and payment automation sitting at v1.37.0 with no customers.

Six weeks. Full platform access. Clear deliverables. No ambiguity about what exists.

---

**Document status:** Ready for external distribution.
**Next action:** Send to SavvyWise with PART-001 as companion document.
**Related documents:** PART-001 (Partnership Proposal), ARCH-SO-001 (System Overview), TECHNICAL_WALKTHROUGH.md
