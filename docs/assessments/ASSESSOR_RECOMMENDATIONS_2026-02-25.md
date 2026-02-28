# Consolidated Assessor Recommendations — 25 February 2026

> **Platform Version:** v1.43.0 | **Sources:** 12 assessment panels, 22 specialist personas, 9 strategic analyses
>
> All recommendations below are deduplicated across assessors and ranked by consensus strength. Each item notes which assessors independently flagged it.

---

## Unanimous — All Assessors Agree

### 1. Stop Building Features. Start Selling.

**Consensus:** 11/11 assessments

Every single assessor — from the hostile red team to the VC panel to the specialist review — says the same thing. The engineering is done. The product has zero users. Every day adding features instead of acquiring users reduces the probability of success.

> "The founder needs to stop building and start selling. Today. Not after the next feature." — Hostile Stress Test
>
> "Every day spent adding another feature to a product with zero users is a day wasted." — Investor Evaluation

### 2. Ship Working Xero Integration

**Consensus:** 9/11 assessments | **Effort:** 2-4 weeks | **Panel leverage score:** 70/100

Replace mock with real OAuth + real API calls. This is the #1 technical task because without it, the platform cannot ingest real data. The core value proposition (automated compliance) does not function without it.

Specific requirements:
- OAuth token management with refresh and rotation
- BAS-relevant transactions (GST codes, amounts, dates)
- Payroll summaries (PAYGW totals, super obligations)
- Bank account balances
- 429 rate-limit retry with exponential backoff
- Webhook support for real-time transaction updates
- Error surfacing to user within 5 minutes of sync failure

Acceptance criteria: Full BAS data pull matches Xero's own BAS report within $1.

### 3. Sign BAS Agent Pilot Partners

**Consensus:** 9/11 assessments | **Panel leverage score:** 72/100 (highest)

Use the "Parallel Run" model: BAS agent runs ClearCompliance alongside their manual process for one quarter, compares outputs line by line. Zero risk to the agent.

- If numbers match: instant trust + anchor testimonial
- If numbers don't match: bugs found before they affect real clients

Target: 3 BAS agent partners with 50+ combined clients within 12 months.

### 4. Apply for ATO DSP Registration

**Consensus:** 9/11 assessments | **Effort:** 1-2 days to submit; 4-12 week ATO processing

The longest lead item. Must start immediately. Without DSP registration, BAS lodgement is legally impossible. The SBR2 implementation exists but cannot be used without DSP approval.

Steps: Create myID credential, RAM linkage, register at softwaredevelopers.ato.gov.au, complete OSF Questionnaire, pass SBR2 conformance testing in ATO EVTE.

### 5. Obtain Professional Indemnity + Cyber Liability Insurance

**Consensus:** 8/11 assessments | **Cost:** $5-15K/year

Non-negotiable before any commercial activity. PI minimum $2-5M coverage. Required by accounting firms, enterprise clients, CSF intermediaries, and common sense — one calculation bug without insurance = personal financial exposure for the founder.

---

## Near-Unanimous — 6+ Assessors

### 6. Engage a Lawyer ($15-30K)

**Flagged by:** Tax Law Partner, ASIC Regulator, Hostile Test, Strategic Synthesis, Executive Assessment, Legal Risk Analysis, Investor Evaluation, Review Board

Required legal opinions:
- **TASA 2009** — Does the platform constitute a "tax agent service"? Penalty: up to $52,500 per offence for a body corporate
- **AFSL** — Does BAS forecasting constitute "financial product advice"?
- **AML/CTF** — Non-reporting entity confirmation for trust account + payment features
- **Terms of Service** — Limitation of liability clause (currently unsigned template)
- **Privacy Policy** — APP compliance, cross-border AI disclosure

### 7. Commission Independent Penetration Test ($15-30K)

**Flagged by:** Penetration Tester persona, CISO, Production Readiness Review (P0), Gap Closure, Investor Evaluation, Review Board

Expanded scope required:
- TFN AES-256-GCM: key management, IV reuse, padding oracle
- SBR2 XML: injection, XXE, SSRF via crafted BAS data
- M2M JWT RS256: key theft, algorithm confusion, token replay
- SSO/SAML/OIDC: signature wrapping, XML exclusion, state manipulation
- IDOR across 244 endpoints: tenant-scoped validation verification
- AI chatbot: prompt injection, cross-tenant data extraction
- Electron local PostgreSQL: local privilege escalation

### 8. Complete Privacy Impact Assessment

**Flagged by:** Privacy Officer persona, ASIC Regulator, Production Readiness Review, Gap Closure, Investor Evaluation, Executive Assessment

Updated scope (beyond original PIA):
- STP Phase 2 employee data
- SSO/SAML identity data flows through external IdPs
- AI cross-border data flows (Claude API → US)
- Per-connector PIA (17 connectors, each involves personal information)
- Mobile/desktop local storage obligations

### 9. Define RTO/RPO and Write BCP

**Flagged by:** DR Specialist, DevOps/SRE, Production Readiness Review (P0), Gap Closure, Review Board, Certification Status

No disaster recovery plan exists. Critical concerns:
- TFN encryption key loss = permanent data loss for all encrypted TFNs
- M2M JWT private key loss = ATO authentication failure
- No defined failover architecture
- No degraded-mode operation design
- In-flight BAS lodgements during outage = consequential

Effort: 3-5 days for documentation; 1 week for backup implementation.

### 10. Hire 1 Person (Bus Factor)

**Flagged by:** All commercial assessors, Production Readiness Review (P0), Investor Evaluation, Review Board, Strategic Synthesis, Hostile Test

Every external evaluation independently flags bus factor = 1 as unacceptable for a compliance platform. First hire should be **customer-facing with accounting domain knowledge**, not another developer.

Minimum viable team (Review Board):
- Founder/CTO: 1.0 FTE
- Full-Stack Dev: 1.0 FTE
- Customer Support/Success: 0.5 FTE
- Accounting/Domain Expert: 0.3 FTE
- Legal/Compliance: 0.2 FTE

---

## Product/Feature Recommendations — By Leverage

| Priority | Recommendation | Assessor(s) | Effort |
|----------|---------------|-------------|--------|
| 1 | **Debt visibility dashboard** — current ATO liability, trust coverage, shortfall, trend chart, countdown timers. "The aha moment that converts prospects to users." | Executive Assessment, Gap Closure, Critical Blockers, Hostile Test | 2-3 weeks |
| 2 | **Automated trust provisioning** — prompt on BAS prep ("$15K GST due 28 Oct — transfer to trust?"), auto-hold on lodge | Gap Closure, Critical Blockers | 1-2 weeks |
| 3 | **Simple mode / role-based sidebar** — SME sees 5 items not 50 pages; "Dashboard → BAS → Lodge → Pay → Done" | Panel Review (score 54), Investor, BAS Agent persona, SME Owner persona | 1 week |
| 4 | **Practice dashboard** — multi-client risk-ranked view (red/amber/green), per-client summary cards, compliance calendar, bulk operations | Critical Blockers, BAS Agent persona, IT Director persona | 2-3 weeks |
| 5 | **Push notifications for BAS deadlines** (30/14/7/1 day) | Panel Review (score 72), Specialist Platform | 3-5 days |
| 6 | **Public pricing page + Stripe billing** — 5 tiers, self-service signup, 14-day trial | Critical Blockers, Production Readiness Review (P0) | 2 weeks |
| 7 | **AI human review gates** — mandatory before AI categorisation affects BAS | Tax Law Partner, Insurance Underwriter, AI Ethics, BAS Agent persona | 3-5 days |
| 8 | **AI disclaimers + confidence scores** — "This is not tax advice"; low-confidence routes to human review | AI Ethics, Tax Law Partner, ASIC Regulator, Insurance Underwriter | 2-3 days |
| 9 | **Free public PAYGW/GST calculator** — no signup required, SEO traffic magnet | Panel Review (score 60) | 1 week |
| 10 | **Client authorisation workflow** — client approves BAS before lodgement | Hostile Test (BAS agent), BAS Agent persona | 1-2 weeks |
| 11 | **Multi-client dashboard** — all 65+ client BAS statuses in one view sorted by due date | BAS Agent persona | 1 week |
| 12 | **Client communication templates** — email summary of BAS to client in plain English | Hostile Test (BAS agent) | 3-5 days |
| 13 | **Working paper exports** — PDF/Excel for 5-year ATO retention requirement | Hostile Test (BAS agent) | 3-5 days |
| 14 | **Data export** — full ledger + obligation history in CSV/JSON on all tiers | IT Director persona, Competition Analyst | 3-5 days |

---

## Infrastructure/Ops Recommendations

| Priority | Recommendation | Assessor(s) | Effort |
|----------|---------------|-------------|--------|
| 1 | **Automated DB backup + verified recovery** | Production Readiness Review (P0), DR Specialist, DevOps/SRE | 1 week |
| 2 | **Replace in-memory scheduler with BullMQ** — payment automation, data sync, alerts survive pod restarts | Production Readiness Review (P0), Gap Closure | 1 week |
| 3 | **Remove dev secrets from docker-compose.yml** | Production Readiness Review (P0) | 1 day |
| 4 | **Staging environment** | Specialist Platform, DevOps/SRE, Gap Closure | 1 week |
| 5 | **Production observability** — structured logs, metrics, alerting | DevOps/SRE, Specialist Platform, Gap Closure | 1 week |
| 6 | **Load test at 500+ concurrent users** — especially SBR2 XML under concurrent lodgement | Performance Engineer, Production Readiness Review (P1) | 1 week |
| 7 | **PostgreSQL RLS verification** — confirm RLS policies are active, add integration tests | CISO, Production Readiness Review (P1) | 2 days |
| 8 | **Circuit breaker for connectors** — fail-fast on Xero/MYOB/ATO failures | Gap Closure (P1) | 3 days |
| 9 | **PgBouncer connection pooler** | Production Readiness Review (P1) | 2 days |
| 10 | **Incident response plan with escalation** | Production Readiness Review (P0), Gap Closure | 3 days |
| 11 | **Customer-facing status page** | Gap Closure (P1) | 1 day |
| 12 | **Secrets management** — vault integration instead of env vars | DevOps/SRE, Gap Closure (P1) | 3-5 days |

---

## Security Recommendations

| Priority | Recommendation | Assessor(s) | Effort |
|----------|---------------|-------------|--------|
| 1 | **Independent penetration test** (see item 7 above) | Multiple | 2-4 weeks |
| 2 | **Key rotation automation** — JWT secret, ENCRYPTION_KEY, CONNECTOR_SECRET_KEY with zero-downtime dual-key window | Gap Closure (P1), Certification Status | 3 days |
| 3 | **Per-tenant encryption keys** — current single key for all tenants | CISO, Security/Privacy Assessment | Phase 2 |
| 4 | **Per-user rate limiting** — current is IP-based only | Production-Readiness | 2-3 days |
| 5 | **DAST scanning in CI/CD** — OWASP ZAP | Gap Closure (P2) | 2 days |

---

## Marketing/Positioning Corrections

Every commercial assessor agrees on these language changes:

| Current Claim | Change To | Why |
|---------------|----------|-----|
| "Prevents tax debt" | "Helps you stay ahead of tax obligations" | ACL s18 misleading conduct risk |
| TAM: "$34B" or "$500M" | SAM: "$150-170M" | Credibility with investors |
| "Compliance-grade architecture" | Remove until SOC 2/ISO 27001 certified | Self-assessed = not valid |
| "Like Plaid/Stripe for tax" | Remove entirely | "Dangerously aspirational" — compare to LodgeiT, Rounded, Tax Tally |
| Lead with architecture | Lead with outcomes: "BAS in minutes", "audit-ready always" | Users buy outcomes, not architecture |
| Target SMEs directly | Target BAS agents who serve SMEs | B2B2C, not B2C |
| "2,853 tests" as selling point | Don't mention to customers | "Tests written by same person who wrote the code — quality assurance theatre" |
| Evidence packs as headline feature | Deprioritise in marketing | "Cryptographically elegant and commercially irrelevant to the primary buyer" |

---

## What to Deprioritise/Stop

Multiple assessors say to **freeze or stop** these:

| Item | Why | Assessor(s) |
|------|-----|-------------|
| **Desktop app** | "Strategic mistake"; maintenance burden not justified by user base; accountants use web apps | Panel, Hostile Test, Production Readiness |
| **ClearLearn** | Nice-to-have, not a buying decision driver | Production Readiness |
| **AI features beyond chatbot** | Anomaly detection needs historical data; valuable at month 6+, not day 1 | Production Readiness |
| **CSF/Birchal campaign** | Don't raise money until 1 real customer + 1 real connector | Production Readiness, Investor |
| **Patent filing** | $5-11K before product-market fit is premature | Production Readiness |
| **More engineering polish** | "Priority inversion case study" | All assessors |

---

## Certification/Compliance Roadmap

| Milestone | Target | Dependencies | Cost |
|-----------|--------|-------------|------|
| ATO DSP registration | Submit now; approved ~May 2026 | myID, RAM, OSF Questionnaire | Free |
| SBR2 conformance testing | After DSP approval | ATO EVTE access | Free |
| Penetration test | Before launch | Vendor selection | $15-30K |
| Privacy Impact Assessment | Before launch | Legal review | $5-15K |
| SOC 2 Type I | 6-12 months post-launch | Pen test + controls | $25-50K |
| ISO 27001 gap assessment | After SOC 2 Type I | Internal audit | $10-20K |
| SOC 2 Type II | 12-18 months post-launch | 6-month observation | Included |
| WCAG 2.1 AA formal audit | Before government/NFP clients | Accessibility auditor | $3-8K |

---

## External Engagements Required

| # | Who | What | When | Cost |
|---|-----|------|------|------|
| 1 | Australian regulatory lawyer | TASA opinion, AFSL, AML/CTF, ToS review | Now | $15-30K |
| 2 | ATO Digital Partnership Office | DSP registration, OSF compliance | Now | Free |
| 3 | Insurance broker | PI ($2-5M) + cyber liability | Now | $5-15K/year |
| 4 | Independent pen tester (CREST) | Full-scope security assessment | Before launch | $15-30K |
| 5 | Privacy consultant (APP specialist) | PIA, TFN Rule compliance, NDB readiness | Before launch | $5-15K |
| 6 | Registered BAS agent | BAS field accuracy, workflow correctness | Before launch | $2-5K |
| 7 | CPA/CA | Tax rate audit (5 plugins x 8 types = 40 rate tables) | Before launch | $5-10K |
| 8 | Accessibility auditor | WCAG 2.1 AA, keyboard, screen readers | Before government clients | $3-8K |
| 9 | SOC 2 compliance firm + auditor | Type I then Type II | 6-12 months post-launch | $30-60K |
| 10 | AUSTRAC (self-assessment) | AML/CTF for trust + payment features | Within 6 months | $5-10K (legal) |
| | | | **Total pre-launch:** | **$52-115K** |

---

## The 60-Day Plan

From the Strategic Synthesis, endorsed by most assessors:

### Parallel Track A — Commercial (weeks 1-8)

| Week | Action | Outcome |
|------|--------|---------|
| 1 | Submit ATO DSP application | Clock starts on 4-12 week process |
| 1 | Engage lawyer (TASA, AFSL, ToS) | Legal workstream begins |
| 2 | Engage insurance broker | PI + cyber quotes |
| 1-2 | Complete real Xero OAuth with one real account | Data flows in |
| 3-4 | Import real transactions, run BAS prep workflow | BAS calculated from real data |
| 5-6 | BAS agent prepares same BAS manually | Side-by-side comparison |
| 7-8 | Fix discrepancies, document results | Anchor testimonial or bugs found |

### Parallel Track B — Infrastructure (weeks 1-4)

| Week | Action | Outcome |
|------|--------|---------|
| 1 | Remove dev secrets from docker-compose | Security hygiene |
| 1-2 | Implement automated DB backup + recovery | Data protection |
| 2-3 | Define RTO/RPO, write BCP | DR plan exists |
| 3-4 | Replace in-memory scheduler with BullMQ | Jobs survive restarts |

### Success Criteria at Day 60

Binary: BAS numbers from ClearCompliance match the BAS agent's manual calculation to the cent.

- **If they match:** Anchor testimonial, Birchal campaign centrepiece, BAS agent pitch material, basis for 5-10 pilot partners.
- **If they don't match:** Bugs found before they affect real clients — still a success, just with more work to do.

---

## Investor Re-Engagement Conditions (18 items)

The VC panel will reconsider when:

| # | Condition | Category |
|---|-----------|----------|
| 1 | Working Xero integration with real API | Product |
| 2 | BAS from real data matches manual calc to the cent | Product |
| 3 | Simple mode dashboard (non-accountant usable) | Product |
| 4 | Production AWS deployment (not demo mode) | Product |
| 5 | 30+ active users with completed BAS | Traction |
| 6 | 1 BAS agent partnership with 10+ active clients | Traction |
| 7 | NPS > 40 from first 30 users | Traction |
| 8 | $1,000+ MRR from paying customers | Traction |
| 9 | "Tax debt prevented" metric published | Metrics |
| 10 | Monthly churn < 5% (over 3+ months) | Metrics |
| 11 | Activation rate > 60% | Metrics |
| 12 | Independent security assessment | Architecture |
| 13 | Bus factor > 1 | Architecture |
| 14 | Documented incident response plan | Architecture |
| 15 | PI insurance ($2M+) | Compliance |
| 16 | ToS with limitation of liability (lawyer-reviewed) | Compliance |
| 17 | Privacy impact assessment completed | Compliance |
| 18 | ATO DSP framework reviewed with timeline | Compliance |

**Valuation band if conditions met:** $1.5M-$2.5M pre-money (pre-seed).

---

## Hard External Deadlines

| Deadline | Item | Consequence |
|----------|------|-------------|
| **1 July 2026** | Payday Super implementation | Mandatory for all employers; must be ready before any paying customer with employees |
| **September 2027** | Xero granular scopes migration | Xero deprecating broad scopes; connector will break without migration |

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-25 | Initial consolidation from 12 assessment panels, 23 personas, 9 analyses |
