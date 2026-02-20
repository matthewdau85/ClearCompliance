# ClearCompliance — Pilot Programme Guide

> **Date:** 2026-02-21
> **Purpose:** Define the gap between current prototype and pilot-ready, and design the pilot programme structure

---

## Part 1: Gap Analysis — Prototype to Pilot-Ready

### What Exists Today (Prototype)

| Area | Status |
|------|--------|
| Tax engine (10 types, 5 FY plugins) | Complete |
| Immutable ledger + hash chains | Complete |
| Evidence packs (Ed25519 signed) | Complete |
| BAS preparation + lodgement + payment | Complete |
| Multi-tenant isolation (3-layer) | Complete |
| Auth (JWT + MFA + refresh tokens) | Complete |
| RBAC (6 roles, 48 actions) | Complete |
| 17 connector integrations | Complete (mock mode) |
| AI features (anomaly, forecast, chatbot) | Complete |
| Desktop + mobile apps | Complete |
| 2,248 tests, 0 failures | Complete |
| Demo mode with full walkthrough | Complete |

### What Needs to Happen Before Pilot

The gap is narrower than it appears. The system is functionally complete — the work is hardening, hosting, and real-world connector integration.

#### Must-Have (Blocks Pilot)

| Item | Effort | Description |
|------|--------|-------------|
| **AWS deployment** | 1-2 days | Terraform IaC already written. Deploy ECS Fargate + RDS PostgreSQL + S3. Wire up domain and TLS. |
| **Real Xero connector** | 3-5 days | Mock connector exists. Need OAuth 2.0 app registration with Xero, implement real `fetchTransactions()` and `pushEntry()` against Xero's API. Pagination and rate limiting already designed. |
| **Seed data removal** | 1 day | Strip demo seed data from production path. Ensure fresh signup creates a clean org with only the 3 default trust accounts. |
| **Email service** | 1 day | Password reset, signup confirmation, alert notifications. Use AWS SES or Resend. Transactional only — no marketing. |
| **Error monitoring** | 0.5 days | Sentry or similar. Wire up the Fastify error handler to report unhandled exceptions. |
| **Backup + recovery** | 0.5 days | RDS automated snapshots. Document recovery procedure. |
| **Terms of service + privacy policy** | 1-2 days | Required before collecting real financial data. Template from legal provider, customise for Australian privacy law. |

**Total must-have effort: ~10-14 days of focused work.**

#### Should-Have (Improves Pilot Quality)

| Item | Effort | Description |
|------|--------|-------------|
| **Real bank feed connector** (1 bank) | 3-5 days | Start with Basiq aggregator (covers Big 4). OAuth flow, transaction mapping. |
| **Global 401 session redirect** | 0.5 days | Expired session currently shows loading spinners. Add interceptor to redirect to login. |
| **Fix allocation optimistic rollback** | 0.5 days | `useExecuteAllocations` has no `onError` rollback. Follow `useAlerts.ts` pattern. |
| **Fix missing cache invalidations** | 1 day | `['bas']` in `usePostEntry`, `['nextActions']` in `useReconcilePeriod`, `['allocations']` in `useSyncIntegration`. |
| **Usage analytics** | 0.5 days | PostHog or Mixpanel. Track feature adoption, workflow completion rates. |
| **Onboarding email sequence** | 1 day | 3 emails: welcome, "connect your first integration", "lock your first period". |

**Total should-have effort: ~7-9 days.**

#### Nice-to-Have (Can Add During Pilot)

| Item | Effort | Description |
|------|--------|-------------|
| Period overlap DB constraint | 0.5 days | Add unique constraint to prevent concurrent overlapping periods |
| BAS adjustments optimistic locking | 1 day | Add version check to prevent concurrent PATCH lost updates |
| Wrap `updateBasAdjustments` in React Query | 0.5 days | Create proper mutation hook |
| `refetchOnWindowFocus: true` for critical queries | 0.5 days | Periods, reconciliation, BAS |
| Real KeyPay/Employment Hero connector | 3-5 days | Payroll import for automated PAYGW calculations |

---

### Timeline to Pilot-Ready

```
Week 1:  AWS deployment + Xero connector (real OAuth)
Week 2:  Xero connector completion + email service + error monitoring
Week 3:  Bank feed connector (Basiq) + frontend hardening fixes
Week 4:  Terms/privacy + backup + analytics + pilot recruitment starts

Total: 4 weeks to pilot-ready
```

---

## Part 2: Pilot Programme Design

### Pilot Objectives

1. **Validate product-market fit** — Do BAS agents actually use the system for real client work?
2. **Stress-test the architecture** — Multi-tenant isolation, concurrent usage, real financial data
3. **Measure time-to-value** — How long from signup to first locked period with evidence pack?
4. **Identify gaps** — What workflow steps cause friction, confusion, or abandonment?
5. **Generate testimonials** — Quotes and case studies for marketing and fundraising

### Pilot Structure

**Duration:** 90 days (one full BAS quarter: July-September or October-December)

**Cohort size:** 5-8 BAS agents or small accounting firms

**Tier:** Business plan (free during pilot, converts to $29/org/month after)

**Support level:** Weekly 30-minute check-in call + dedicated Slack/Teams channel + priority email

### Ideal Pilot Participant Profile

| Criteria | Why |
|----------|-----|
| Registered BAS agent or tax agent | Credibility + regulatory context |
| Managing 5-20 client entities | Enough volume to test multi-tenant, not so much it overwhelms |
| Currently using Xero or MYOB | Connector integration works immediately |
| Willing to run ClearCompliance in parallel (not replace existing tools) | Reduces risk for both sides |
| Available for weekly 30-min feedback calls | Generates insights and builds relationship |
| Located in Australia | Tax compliance is jurisdiction-specific |

### Pilot Phases

#### Phase 1: Onboarding (Week 1-2)

**Goal:** Every participant has connected at least one integration and imported data for one client.

| Day | Activity |
|-----|----------|
| Day 1 | Welcome call (30 min). Walk through signup, wizard, connect Xero. |
| Day 2-3 | Participant connects remaining integrations. Support available. |
| Day 5 | First check-in call. Review imported data. Fix any connector issues. |
| Day 7-10 | Participant sets up 3-5 client organisations. Runs first ingest sweep. |
| Day 14 | Second check-in. All participants should have data flowing for at least 3 clients. |

**Success metric:** 100% of participants have at least 3 orgs with imported data by Day 14.

**Dropout signal:** If a participant hasn't connected an integration by Day 7, proactive outreach required.

#### Phase 2: Core Workflow (Week 3-8)

**Goal:** Participants complete the full compliance cycle for at least one period per client.

| Week | Activity |
|------|----------|
| Week 3 | Run allocations for open periods. Review reconciliation results. |
| Week 4 | Lock first period. Generate first evidence pack. Review with participant. |
| Week 5-6 | Prepare BAS for locked periods. Use 14-field overrides if needed. |
| Week 7 | Lodge BAS (if ATO DSP registered) or prepare BAS data for manual ATO lodgement. |
| Week 8 | Mid-pilot review call (45 min). Gather detailed feedback on each workflow step. |

**Success metrics:**
- Average 3+ periods locked per participant
- Average 2+ evidence packs generated per participant
- Average 1+ BAS prepared per participant
- Time from signup to first locked period: target < 2 hours

**Key observation points:**
- Where do participants get stuck in the workflow?
- Do they understand the reconciliation gate? Do they use `?force=true`?
- Are the evidence packs useful to them or just a novelty?
- Do they use the AI features (anomaly detection, chatbot)?
- How do they handle the BAS adjustment workflow?

#### Phase 3: Depth + Edge Cases (Week 9-12)

**Goal:** Test advanced features, multi-user scenarios, and edge cases.

| Week | Activity |
|------|----------|
| Week 9 | Invite a second user per org (test RBAC — Admin or Member role). |
| Week 10 | Test period corrections (reopen locked period, post adjustment, re-lock). |
| Week 11 | Test bulk operations (batch ledger import, multi-period allocation). |
| Week 12 | Final review call (60 min). Structured feedback interview. NPS score. |

**Success metrics:**
- Multi-user adoption: at least 3 participants have invited a second user
- Correction workflow completed: at least 3 participants have reopened and re-locked a period
- NPS score: target 40+ (good for B2B SaaS)
- Willingness to pay: "Would you pay $29/org/month for this?" — target 60%+ yes

### Pilot Metrics Dashboard

Track these throughout the 90 days:

| Metric | Target | How to Measure |
|--------|--------|----------------|
| **Activation rate** | 100% | Orgs with at least 1 integration connected / total orgs |
| **Time to first lock** | < 2 hours | Timestamp(signup) to timestamp(first period lock) |
| **Periods locked per org** | 3+ | Count of LOCKED periods across all pilot orgs |
| **Evidence packs generated** | 2+ per participant | Count of evidence pack generation API calls |
| **BAS prepared** | 1+ per participant | Count of BAS returns with status != null |
| **Weekly active users** | 80%+ | Users with at least 1 API call per week |
| **Feature breadth** | 5+ features used | Distinct feature areas touched (ledger, reconciliation, BAS, evidence, allocations, AI, etc.) |
| **Support tickets** | < 3 per participant | Issues requiring manual intervention |
| **NPS** | 40+ | Survey at week 6 and week 12 |
| **Conversion intent** | 60%+ | "Would you pay?" survey at week 12 |

### Pilot Recruitment Strategy

#### Where to Find Participants

| Channel | Approach |
|---------|----------|
| **LinkedIn** | Direct outreach to BAS agents and bookkeepers. "We're building a compliance tool with signed evidence packs. Looking for 5 BAS agents to pilot for free." |
| **Accounting forums** | Australian Bookkeepers Network, BAS Agent Association forums. Offer value (free tool + support) in exchange for feedback. |
| **Xero partner directory** | Xero-certified bookkeepers are the ideal profile. Already using the integration. |
| **Accounting conferences** | Australian Accounting Awards, Xerocon (if timing aligns). Demo booth or speaking slot. |
| **Referrals** | After 2-3 participants are onboarded, ask for referrals. Accountants know accountants. |
| **Cold email** | Targeted outreach to BAS agents listed on the Tax Practitioners Board register (public data). |

#### Recruitment Message Template

> Subject: Free pilot — compliance tool with signed evidence packs
>
> Hi [Name],
>
> I'm building ClearCompliance, a compliance automation tool for BAS agents that produces cryptographically signed evidence packs for every tax period. Think of it as proof your PAYGW, GST, and BAS calculations are correct — verifiable by anyone, including the ATO.
>
> I'm looking for 5 BAS agents to pilot the tool for free over 90 days (one full BAS quarter). You'd get:
> - Free access to the Business tier (normally $29/org/month)
> - Weekly 30-minute support calls
> - Direct input into the product roadmap
>
> In return, I'd ask for honest feedback on the workflow and a short testimonial if you find it useful.
>
> Would you be open to a 15-minute call to see if it's a fit?

### Pilot Economics

| Item | Cost |
|------|------|
| AWS hosting (pilot period) | ~$600 ($200/month x 3 months) |
| Xero partner app registration | $0 (free for partners) |
| Basiq bank feed API | ~$300 (developer tier) |
| Error monitoring (Sentry) | $0 (free tier covers pilot volume) |
| Analytics (PostHog) | $0 (free tier) |
| Email service (Resend/SES) | ~$10 |
| Legal (terms + privacy template) | ~$500-1,000 |
| Support time (5-8 participants x 30min/week x 12 weeks) | ~30-48 hours |
| **Total cash cost** | **~$1,500-2,000** |
| **Total time cost** | **~4 weeks build + 30-48 hours support** |

### Post-Pilot Conversion

#### Conversion Offer (Day 75-90)

> "Your pilot access converts to a paid Business plan on [date]. As a pilot participant, you get:
> - 50% discount for the first 12 months ($14.50/org/month instead of $29)
> - Locked-in pricing for 2 years (no price increases)
> - 'Founding Customer' badge in the product
> - Priority feature requests"

#### If They Don't Convert

Exit interview (30 min). Structured questions:
1. What was the biggest barrier to continuing?
2. Which features did you use most / least?
3. What would need to change for you to pay for this?
4. Would you recommend it to a colleague? Why / why not?

Document every response. This is the most valuable data from the entire pilot.

---

## Part 3: Risk Mitigation

| Risk | Mitigation |
|------|------------|
| **Real financial data exposure** | 3-layer tenant isolation + encrypted credentials + TLS. SOC 2 controls documented. Pilot agreement includes data handling terms. |
| **Incorrect tax calculations** | All calculators validated against ATO-published tables via fixture tests. Pilot runs in parallel with existing tools — participants verify independently. |
| **Connector failures** | Mock fallback exists. Xero connector handles pagination, rate limits, and token refresh. Error monitoring catches failures within minutes. |
| **Participant dropout** | Over-recruit by 2 (target 7-10 for 5-8 completing). Weekly check-ins maintain engagement. Address friction within 24 hours. |
| **Legal liability** | Terms of service explicitly state "prototype, not financial advice, verify independently." Professional indemnity insurance recommended before pilot. |
| **ATO DSP not registered in time** | Pilot can proceed without lodgement capability — participants use ClearCompliance for preparation and evidence packs, then lodge via existing ATO portal manually. Value proposition still works. |
| **Single developer availability** | Automate deployment (CI/CD exists). Pre-build common fixes. Set expectations: "response within 24 hours, fix within 48 hours for blockers." |

---

## Summary

| Question | Answer |
|----------|--------|
| **How far from pilot-ready?** | ~4 weeks of focused work (AWS deploy, real Xero connector, email, monitoring, legal) |
| **Cash cost to reach pilot?** | ~$1,500-2,000 |
| **Ideal pilot size?** | 5-8 BAS agents |
| **Pilot duration?** | 90 days (one BAS quarter) |
| **Key success metric?** | 60%+ conversion intent at Day 90 |
| **Biggest risk?** | Participant dropout from onboarding friction |
| **Biggest opportunity?** | Evidence packs as the "aha moment" — no competitor offers this |
