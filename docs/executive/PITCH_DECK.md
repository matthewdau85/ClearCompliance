# Pitch Deck — ClearCompliance

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** New document

**Document ID:** PD-001
**Version:** 1.0
**Classification:** Commercial-in-Confidence
**Owner:** Founder / CEO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## Usage Notes

This document is a markdown representation of the ClearCompliance investor pitch deck. It is designed to be converted to presentation format (PowerPoint, Google Slides, or Keynote) for investor meetings. Each section below corresponds to one slide.

**Confidentiality:** This document is Commercial-in-Confidence. Do not distribute outside of investor meetings, advisory discussions, or CSF platform preparation without founder approval.

---

## Slide 1: Title

### ClearCompliance

**Australian Tax Compliance, Simplified.**

Deterministic tax calculations. Audit-grade evidence. Automated BAS.

*ClearCompliance Pty Ltd*
*[INPUT REQUIRED: tagline refinement if needed]*

---

## Slide 2: The Problem

### Australian Businesses Are Drowning in Tax Compliance

**The numbers tell the story:**

- **$34 billion** in outstanding Australian tax debt (ATO Annual Report)
- **$6.2 billion** in ATO penalty revenue annually [INPUT REQUIRED: verify/update this figure from latest ATO Annual Report — FY2024-25 figures may differ]
- **73%** of small businesses cite tax compliance as their top administrative burden [INPUT REQUIRED: verify/update — source: likely ABS or CPA Australia survey]
- **2.4 million** actively trading businesses in Australia, each with PAYGW, GST, and Super obligations

**Why does this happen?**

- Manual BAS preparation is error-prone and time-consuming
- PAYGW withholding calculations are done in spreadsheets or heads
- Accountants spend hours reconciling obligations they cannot prove are correct
- Tax debt accumulates silently — businesses do not know what they owe until the BAS is due
- No existing software provides real-time tax position visibility with audit-grade evidence

**The result:** Businesses pay penalties for mistakes they did not know they were making. Accountants spend billable hours on compliance busywork instead of advisory. The ATO spends enforcement dollars chasing debt that should never have accrued.

---

## Slide 3: The Solution

### ClearCompliance: Compliance Infrastructure for Australian Businesses

**We prevent tax debt before it happens.**

| Capability | What It Does |
|-----------|-------------|
| **Deterministic Calculations** | PAYGW, GST, Super, FBT, and 5 more tax types calculated to the cent using ATO-published NAT 1004 schedules — not estimates, not AI guesses |
| **Real-Time Tax Position** | Know your exact obligations every day, not just at BAS time |
| **Automated BAS Preparation** | All BAS fields (G1-G20, W1-W5, T1-T9) populated automatically from your data, with manual override support |
| **Immutable Evidence Packs** | Cryptographically signed audit trails that prove compliance to the ATO — every calculation traceable |
| **Multi-Org Agent Model** | Accounting firms and BAS agents manage all their clients from one platform with full tenant isolation |
| **Compliance Scoring** | Real-time health score showing exactly where you stand |

**How it works:**

```
Your Data (Xero, MYOB, payroll) → ClearCompliance → Calculated Obligations → BAS → ATO
         ↑                              ↓
    17 Connectors              Evidence Packs + Audit Trail
```

---

## Slide 4: Market Opportunity

### Large, Underserved Market

**Total Addressable Market (TAM):**

| Segment | Count | Potential ARPU | Market Size |
|---------|-------|---------------|-------------|
| Active Australian businesses | ~2.4 million | $588/year (Professional tier) | ~$1.41 billion |
| Accounting firms | ~12,000 | $11,988/year (Enterprise tier) | ~$144 million |
| Registered BAS agents | ~17,000 | $3,480/year (Business tier) | ~$59 million |

**Serviceable Addressable Market (SAM):**
Businesses with employees (PAYGW obligation) and GST registration: approximately 800,000 businesses + 29,000 agents/firms = ~$540 million annually.

**Serviceable Obtainable Market (SOM):**
Year 3 target: 2,000 paying organisations across all tiers = ~$1.5 million ARR [INPUT REQUIRED: refine SOM estimate based on go-to-market plan and conversion assumptions].

**Market dynamics:**
- Increasing ATO digital enforcement (STP Phase 2, real-time reporting)
- Growing regulatory complexity (Cyber Security Act 2024, CDR expansion)
- COVID-era tax debt overhang driving compliance urgency
- Incumbent tools (Xero, MYOB) focused on accounting, not compliance

---

## Slide 5: Product

### The Platform

[INPUT REQUIRED: actual screenshots of the following views]

| View | Description |
|------|-------------|
| **Dashboard** | Real-time compliance health score, upcoming deadlines, outstanding obligations |
| **BAS Preparation** | Full BAS form with auto-calculated fields, manual overrides, adjustment tracking |
| **Ledger** | Immutable transaction ledger with 8 entry types, cross-entry validation |
| **Evidence Packs** | Cryptographically signed compliance bundles downloadable for ATO review |
| **Multi-Org View** | Agent/client management with scoped access (FULL/READ_ONLY/LIMITED) |
| **ClearLearn** | Built-in education: 5 compliance courses with progress tracking and certificates |

**Available on:** Web (React SPA) | Desktop (Windows, macOS, Linux via Electron) | Mobile (iOS, Android via Capacitor)

---

## Slide 6: Business Model

### SaaS Subscription + Expansion Revenue

| Tier | Monthly Price | Target Segment | Key Features |
|------|-------------|----------------|--------------|
| **Starter** | $0 | Solo traders, evaluation | 1 organisation, basic calculations, limited history |
| **Professional** | $49/org/month | SMEs with employees | Full BAS preparation, evidence packs, all tax types, ClearLearn |
| **Business** | $29/org/month (min 5 orgs) | BAS agents, small firms | Multi-org management, agent model, bulk operations |
| **Enterprise** | $999+/month | Large accounting firms | Unlimited orgs, API access, priority support, custom integrations |

**Annual pricing:** 20% discount (e.g. Professional: $470/year)

**Expansion revenue:**
- Additional organisations per account
- Additional users per organisation
- ClearLearn premium courses and certifications
- AI-powered features (anomaly detection, BAS forecasting, smart categorisation)
- API access for enterprise integrations

**Unit economics target:**
- Gross margin: >80% (infrastructure-light SaaS)
- Target LTV:CAC ratio: >3:1
- Net revenue retention: >110% (expansion revenue exceeds churn)

---

## Slide 7: Traction

### Where We Are Today

[INPUT REQUIRED: actual metrics — replace all placeholder values below]

| Metric | Value |
|--------|-------|
| Platform status | Functional prototype — all features working in demo mode |
| API endpoints | 167 HTTP endpoints, fully tested |
| Automated tests | 2,213+ tests (0 failures) |
| Tax types supported | 9 (PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Medicare Levy) |
| Connectors | 17 integration adapters (Xero, MYOB, QuickBooks, Reckon, Big 4 banks, PayTo, etc.) |
| Tax year plugins | 5 (AU 2021-2025) |
| Users | [INPUT REQUIRED: number of registered users, if any] |
| Revenue | [INPUT REQUIRED: current MRR/ARR, or "Pre-revenue"] |
| Pipeline | [INPUT REQUIRED: LOIs, waitlist signups, pilot discussions] |
| Key milestones | [INPUT REQUIRED: notable achievements, partnerships, media mentions] |

**What is built and working:**
- Complete tax calculation engine with deterministic PAYGW (NAT 1004 coefficient method)
- Full BAS preparation workflow with all standard fields and manual overrides
- Immutable ledger with cryptographic evidence pack generation
- Multi-tenant platform with complete tenant isolation (30+ models)
- Agent/client model for accounting firms
- JWT authentication with RBAC (6 roles, 48 capabilities)
- Desktop app (Electron) and mobile app (Capacitor)
- ClearLearn education module (5 courses)
- AI features: anomaly detection, BAS forecasting, NL search, compliance chatbot

---

## Slide 8: Technology

### Enterprise-Grade Architecture from Day One

**Platform overview:**

| Component | Technology | Detail |
|-----------|-----------|--------|
| API Gateway | Fastify + TypeScript | 167 REST endpoints, Prisma ORM, PostgreSQL |
| Web Application | React + Vite | Role-based UI rendering, responsive design |
| Shared Package | TypeScript | RBAC, tax calculators, contracts, crypto utilities |
| Connectors | TypeScript | 17 adapters: Xero, MYOB, QuickBooks, Reckon, Big 4 banks, KeyPay, Employment Hero, Square, Lightspeed, ATO (STP, BAS), PayTo |
| Plugins | TypeScript | 5 tax year plugins (AU 2021-2025), 8 tax types each |
| Desktop | Electron | Embedded PostgreSQL, offline-capable |
| Mobile | Capacitor | iOS + Android, tab-based navigation |
| Infrastructure | AWS (Terraform) | ECS Fargate, RDS, KMS, VPC, ap-southeast-2 |

**Security posture:**

- JWT Bearer auth (15-min access, 7-day refresh, SHA-256 hash storage)
- RBAC with 6 roles and 48 capabilities enforced at API level
- Full tenant isolation via AsyncLocalStorage + Prisma middleware (30+ models)
- Immutable ledger entries and audit logs (Prisma middleware enforcement)
- Cryptographic period snapshots (SHA-256 hash chains)
- 2,213+ automated tests across 5 test suites
- SOC 2 and ISO 27001 readiness documented

**Why this matters:** Compliance software that handles ATO obligations must be provably correct, auditable, and secure. Our architecture delivers this from the ground up — not bolted on later.

---

## Slide 9: Competitive Landscape

### Compliance-First Differentiation

| Capability | ClearCompliance | Xero Tax | MYOB | Reckon | LodgeiT |
|-----------|----------------|----------|------|--------|---------|
| Deterministic PAYGW calculation (NAT 1004) | Yes | Partial | Partial | Partial | No |
| Real-time tax position | Yes | No | No | No | No |
| Cryptographic evidence packs | Yes | No | No | No | No |
| Immutable audit trail | Yes | No | No | No | No |
| BAS auto-preparation (all fields) | Yes | Yes | Yes | Yes | Yes |
| Multi-org agent model | Yes | Yes | Yes | Yes | Yes |
| Compliance scoring | Yes | No | No | No | No |
| Built-in compliance education | Yes | No | No | No | No |
| AI anomaly detection | Yes | No | No | No | No |
| Desktop + mobile + web | Yes | Web only | Web + desktop | Desktop | Web only |

**Our moat:**
1. **Deterministic calculation engine** — provably correct to the cent, not estimates
2. **Cryptographic evidence** — audit-grade proof that no competitor provides
3. **Compliance-first architecture** — built for compliance from day one, not retrofitted
4. **9 tax types in a single engine** — broadest coverage in market
5. **Regulatory documentation** — 60+ governance and compliance documents ready for SOC 2/ISO 27001

---

## Slide 10: Go-to-Market Strategy

### Three Channels, Phased Rollout

**Channel 1: Direct to SME (Starter → Professional)**
- Freemium acquisition via Starter tier
- Content marketing: tax compliance guides, BAS preparation tutorials, ATO deadline reminders
- SEO targeting: "PAYGW calculator", "BAS preparation software", "GST compliance tool"
- Conversion: Starter → Professional when businesses need evidence packs and full BAS
- Target: 500 SME customers by end of Year 1

**Channel 2: BAS Agent and Accounting Firm (Business tier)**
- Direct outreach to BAS agents and small accounting firms
- Partner programme with referral incentives
- Conference presence: NTAA, IPA, CPA Australia events
- Product-led: free trial for agents to onboard their first 5 clients
- Target: 50 firms managing 250+ client organisations by end of Year 1

**Channel 3: Enterprise API Partners (Enterprise tier)**
- API integrations for large accounting firms and payroll providers
- White-label capabilities for embedded compliance
- Strategic partnerships with Xero, MYOB marketplace listings
- Target: 5 enterprise partners by end of Year 2

**Pricing anchors:**
- Starter ($0) → Professional ($49) is the primary conversion funnel
- Business ($29/org, min 5) is cheaper per org but higher total spend — designed for agents who manage many clients
- Enterprise ($999+) is relationship-sold with custom pricing

---

## Slide 11: Team

### [INPUT REQUIRED: Founder and Team Details]

**Founder:**
[INPUT REQUIRED: founder name, photo, background, relevant experience — technical founder who built the entire platform solo]

**Advisors:**
[INPUT REQUIRED: list any advisors with name, role, background, and relevance]

**Planned hires (first 12 months post-funding):**

| Role | Priority | Rationale |
|------|----------|-----------|
| Senior Full-Stack Engineer | P1 | Accelerate feature development; SBR implementation |
| Head of Sales / BD | P1 | Drive BAS agent and accounting firm acquisition |
| DevOps / SRE Engineer | P2 | Production deployment, monitoring, incident response |
| Customer Success Manager | P2 | Onboarding, retention, NPS |
| Compliance / Privacy Officer | P2 | SOC 2 audit support, ATO liaison, privacy programme |
| Marketing Manager | P3 | Content, SEO, conference presence |

---

## Slide 12: Roadmap

### Phased Path to Market

| Phase | Focus | Timeline | Key Deliverables |
|-------|-------|----------|-----------------|
| **Phase 1** (Current) | Platform foundation | Complete | 167 endpoints, 9 tax types, 17 connectors, 2,213 tests, desktop + mobile |
| **Phase 2** | Security certification | Q1-Q2 2026 | SOC 2 Type I or ISO 27001; penetration test; production deployment |
| **Phase 3** | ATO registration | Q2-Q3 2026 | ATO Software Developers programme; SBR implementation; conformance testing |
| **Phase 4** | First customers | Q3-Q4 2026 | Beta programme; first paying SME and BAS agent customers |
| **Phase 5** | Real connectors | Q4 2026 - Q1 2027 | Xero App Partner certification; MYOB marketplace; real bank feeds |
| **Phase 6** | Scale | 2027 | Enterprise partnerships; API programme; additional tax jurisdictions |

**What is already built (Phase 1):**
- Complete APGMS platform — not a prototype, a working product in demo mode
- 60+ governance and compliance documents
- SOC 2 and ISO 27001 readiness assessments completed
- ATO DSP OSF self-assessment completed
- CSF regulatory analysis completed

---

## Slide 13: Financial Projections

### [INPUT REQUIRED: All Financial Projections]

**Revenue projections (3-year):**

| Metric | Year 1 | Year 2 | Year 3 |
|--------|--------|--------|--------|
| Paying organisations | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| MRR (end of year) | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| ARR (end of year) | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |
| Gross margin | [INPUT REQUIRED] | [INPUT REQUIRED] | [INPUT REQUIRED] |

**Unit economics:**

| Metric | Target |
|--------|--------|
| Customer Acquisition Cost (CAC) | [INPUT REQUIRED] |
| Lifetime Value (LTV) | [INPUT REQUIRED] |
| LTV:CAC ratio | [INPUT REQUIRED] |
| Payback period | [INPUT REQUIRED] |
| Monthly churn rate | [INPUT REQUIRED] |
| Net revenue retention | [INPUT REQUIRED] |

**Key cost assumptions:**

| Category | Monthly Estimate |
|----------|-----------------|
| Cloud infrastructure (AWS) | [INPUT REQUIRED] |
| Personnel (salaries) | [INPUT REQUIRED] |
| Marketing and sales | [INPUT REQUIRED] |
| Legal and compliance | [INPUT REQUIRED] |
| Insurance | [INPUT REQUIRED] |
| Software and tools | [INPUT REQUIRED] |

Detailed financial model available in FM-001.

---

## Slide 14: The Ask

### [INPUT REQUIRED: Fundraise Details]

**Raising:** [INPUT REQUIRED: raise amount, e.g. "$500K–$1M"]

**Instrument:** [INPUT REQUIRED: equity, SAFE, convertible note, CSF offer]

**Valuation:** [INPUT REQUIRED: pre-money valuation or valuation cap]

**Use of funds:**

| Category | Allocation | Purpose |
|----------|-----------|---------|
| Engineering | [INPUT REQUIRED]% | Hire senior engineer; SBR implementation; real connector integrations |
| Sales and marketing | [INPUT REQUIRED]% | BAS agent outreach; content marketing; conference presence |
| Security and compliance | [INPUT REQUIRED]% | SOC 2 Type I audit; penetration testing; ATO registration costs |
| Operations | [INPUT REQUIRED]% | Cloud infrastructure; legal; insurance; tools |
| Working capital | [INPUT REQUIRED]% | 6-month runway buffer |

**CSF-specific (if applicable):**
- Platform: Birchal
- Minimum raise: [INPUT REQUIRED]
- Maximum raise: [INPUT REQUIRED]
- Offer type: [INPUT REQUIRED: ordinary shares, SAFE, etc.]
- Minimum investment: [INPUT REQUIRED]

**Runway:** Funds provide [INPUT REQUIRED: X months] of runway to reach [INPUT REQUIRED: milestone, e.g. "first 100 paying customers and ATO Product Register listing"].

---

## Slide 15: Contact

### Let's Talk

[INPUT REQUIRED: contact details]

| Field | Detail |
|-------|--------|
| Founder | [INPUT REQUIRED: name] |
| Email | [INPUT REQUIRED: email address] |
| Phone | [INPUT REQUIRED: phone number] |
| Website | [INPUT REQUIRED: website URL] |
| LinkedIn | [INPUT REQUIRED: LinkedIn profile URL] |
| Location | [INPUT REQUIRED: city, state] Australia |

**ClearCompliance Pty Ltd**
ABN: [INPUT REQUIRED: company ABN]
ACN: [INPUT REQUIRED: company ACN]

---

## Appendix A: Security and Compliance Roadmap

### SOC 2 / ISO 27001 Readiness

| Control Area | Status | Evidence |
|-------------|--------|----------|
| Information Security Policy | Complete | ISP-001 |
| Risk Management Framework | Complete | RMF-001 |
| Access Control Policy | Complete | ACP-001 |
| Incident Response Plan | Complete | IRP-001 |
| Data Breach Response Plan | Complete | DBRP-001 |
| Secure SDLC | Complete | SDLC-001 |
| Personnel Security | Complete | PSP-001 |
| Vendor Management | Complete | VMP-001 |
| Data Retention | Complete | DRP-001 |
| Privacy Impact Assessment | Complete | PIA-001 |
| Penetration Testing | Process defined; test pending | PTP-001 |
| SOC 2 TSC Mapping | Complete | docs/compliance/soc2-tsc-mapping.md |
| ISO 27001 Gap Assessment | Complete | docs/compliance/iso27001-gap-assessment.md |

**60+ governance and compliance documents** prepared and maintained in version control.

---

## Appendix B: Patent and IP Status

[INPUT REQUIRED: patent application status, if any — provisional patents, PCT, etc.]

| Item | Status | Notes |
|------|--------|-------|
| Patent applications | [INPUT REQUIRED] | |
| Trademark applications | [INPUT REQUIRED] | |
| Domain registrations | [INPUT REQUIRED] | |
| Source code ownership | All code authored by founder | IP assignment via employment/founder agreement |

---

## Appendix C: Detailed Competitive Analysis

### Feature-Level Comparison

| Feature | ClearCompliance | Xero | MYOB | Reckon | LodgeiT | FutureTax |
|---------|----------------|------|------|--------|---------|-----------|
| **Core focus** | Tax compliance | Accounting | Accounting | Accounting | Tax lodgment | Compliance workflow |
| **PAYGW calculation** | NAT 1004 coefficients | Basic | Basic | Basic | No | No |
| **GST calculation** | Deterministic 1/11th | Yes | Yes | Yes | No | No |
| **9 tax types** | Yes | 3-4 | 3-4 | 3-4 | N/A | N/A |
| **BAS preparation** | Full auto + manual override | Yes | Yes | Yes | Yes | Yes |
| **BAS lodgment** | Pending (SBR) | Yes | Yes | Yes | Yes | Yes |
| **Evidence packs** | SHA-256 signed | No | No | No | No | No |
| **Immutable ledger** | Prisma middleware enforced | No | No | No | No | No |
| **Compliance scoring** | Real-time | No | No | No | No | No |
| **Agent model** | Full multi-org | Yes | Yes | Yes | Yes | Yes |
| **AI features** | 5 (anomaly, forecast, search, categorise, chatbot) | Limited | Limited | No | No | No |
| **Education module** | 5 courses | No | Webinars | No | No | No |
| **Desktop app** | Electron (Win/Mac/Linux) | No | Desktop legacy | Desktop | No | No |
| **Mobile app** | Capacitor (iOS/Android) | Yes | Yes | No | No | No |
| **Open API** | REST, documented | Yes | Yes | Limited | No | No |
| **Pricing (entry)** | $0 (Starter) | $29/month | $25/month | $15/month | ~$50/month | Custom |

---

*ClearCompliance Pty Ltd — Pitch Deck PD-001 v1.0 — Commercial-in-Confidence*
