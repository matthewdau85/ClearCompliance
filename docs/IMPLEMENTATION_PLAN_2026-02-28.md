# Master Implementation Plan — 28 February 2026

> **Sources:** UX Comprehensive Audit (42 items), Consolidated Assessor Recommendations (12 assessments, 23 personas), Production Readiness Assessment, Persona Cross-Reference
>
> **Scope:** All actionable items from all assessments, deduplicated and prioritised. External engagements (legal, insurance, pen test, SOC2) are listed but marked as out-of-scope for engineering.
>
> **Platform:** v1.43.0 | 2,853 tests | 244 endpoints | 165 test files

---

## Tier 0: Critical Code Fixes (Do Before Any Users)

These are P0 issues from the UX audit and assessor recommendations that represent compliance, accessibility, or data risk.

| # | Item | Source | Effort | Files |
|---|------|--------|--------|-------|
| 0.1 | **Focus trapping in IrreversibleActionModal** — missing `useFocusTrap` + Escape handler | UX P0 #1 | 2h | `IrreversibleActionModal.tsx` |
| 0.2 | **Focus trapping in ConfirmAtoModal** — same issue | UX P0 #2 | 1h | `ConfirmAtoModal.tsx` |
| 0.3 | **Add `prefers-reduced-motion` CSS** — no motion reduction anywhere | UX P0 #3 | 1h | `index.css` |
| 0.4 | **Fix muted-foreground contrast ratio** — fails AA (4.5:1) for normal text | UX P0 #4 | 1h | `index.css` (HSL tokens) |
| 0.5 | **AI human review gates** — mandatory before AI categorisation affects BAS | Assessor #7 | 4h | `AiPage.tsx`, `LedgerPage.tsx` |
| 0.6 | **AI disclaimers + confidence scores** — "This is not tax advice" on all AI output | Assessor #8 | 2h | `AiPage.tsx`, `LedgerPage.tsx`, `DashboardPage.tsx` |
| 0.7 | **BAS delete → IrreversibleActionModal** — currently uses basic dialog for high-consequence action | UX P1 #9 | 1h | `BasPage.tsx` |

**Total Tier 0: ~12 hours**

---

## Tier 1: High-Impact UX Improvements (First Sprint)

| # | Item | Source | Effort | Files |
|---|------|--------|--------|-------|
| 1.1 | **Unsaved-changes warning on forms** — `useBlocker()` / `beforeunload` on BAS adjustments, settings, ledger entry | UX P1 #5 | 4h | `BasPage.tsx`, `SettingsPage.tsx`, `LedgerPage.tsx` |
| 1.2 | **BAS field-level validation** — min/max, required indicators, `onBlur` validation on adjustment fields | UX P1 #6 | 4h | `BasPage.tsx` |
| 1.3 | **Dashboard visual hierarchy** — collapsible sections with localStorage preference persistence | UX P1 #7 | 4h | `DashboardPage.tsx` |
| 1.4 | **Warning badge contrast fix** — darken yellow-800 or lighten yellow-100 for AA compliance | UX P1 #10 | 0.5h | `Badge.tsx` or `index.css` |
| 1.5 | **Toast ARIA live region** — add `role="status" aria-live="polite"` to ToastContainer | UX P1 #11 | 0.5h | `Toast.tsx` |
| 1.6 | **Sidebar focus-visible ring** — add `focus-visible:ring-2` to navigation links | UX P1 #12 | 0.5h | `Sidebar.tsx` |
| 1.7 | **Mobile: BAS Workflow in tab bar** — add "Workflow" to Comply tab | UX P1 #13 | 1h | `MobileTabBar.tsx` |
| 1.8 | **Remove DesktopOnlyBanner from BAS page** — already mobile-functional | UX P1 #14 | 0.5h | `BasPage.tsx` |
| 1.9 | **Remove DesktopOnlyBanner from Period Detail** | UX P1 #32 (P2) | 0.5h | `PeriodDetailPage.tsx` |
| 1.10 | **Context Bar period change — filter in-place** instead of navigating away | UX P1 #15 | 2h | `ContextBar.tsx` |

**Total Tier 1: ~18 hours**

---

## Tier 2: Component Cleanup & Consistency (Second Sprint)

| # | Item | Source | Effort | Files |
|---|------|--------|--------|-------|
| 2.1 | **Extract shared COLORS constant** — deduplicate from 4 chart files | UX P2 #16 | 1h | Shared module + 4 pages |
| 2.2 | **Extract shared ChartTooltip** — deduplicate + memoize | UX P2 #42, #16 | 2h | Shared component + 4 pages |
| 2.3 | **Standardise modal patterns** — consolidate to IrreversibleActionModal + DetailPanel only | UX P2 #17 | 4h | Multiple pages |
| 2.4 | **Settings page tab layout** — replace single-scroll wall with 5 tab groups | UX P2 #18 | 4h | `SettingsPage.tsx` |
| 2.5 | **CVA-based Input/Select/Textarea** — replace native HTML form inputs | UX P2 #20 | 6h | New shared components + all forms |
| 2.6 | **Apply skeleton loading states** — use existing DashboardSkeleton/TablePageSkeleton on all pages | UX P2 #21 | 3h | Multiple pages |
| 2.7 | **BAS jump-to-section navigation** — sticky sidebar or tab navigation for 30+ fields | UX P2 #22 | 4h | `BasPage.tsx` |
| 2.8 | **Error notification centre** — replace auto-dismiss-only toasts with persistent error history | UX P2 #24 | 4h | New `NotificationCentre.tsx` |
| 2.9 | **Code splitting with React.lazy()** — route-level splitting for all pages | UX P2 #27 | 3h | `App.tsx` / router |
| 2.10 | **Alert entity links** — "View Period" / "View Ledger" contextual links on alert cards | UX P2 #30 | 2h | `AlertsPage.tsx` |
| 2.11 | **Alert filters in URL params** — reflect filter state in URL search params | UX P2 #31 | 1h | `AlertsPage.tsx` |

**Total Tier 2: ~34 hours**

---

## Tier 3: Product Features — By Assessor Leverage Score

### 3A: Features That Unlock Sales (implement before pilots)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 3.1 | **Debt visibility dashboard** — current ATO liability, trust coverage, shortfall, trend chart, countdown timers | Assessor #P1 | 2-3 weeks |
| 3.2 | **Automated trust provisioning** — prompt on BAS prep ("$15K GST due — transfer to trust?"), auto-hold on lodge | Assessor #P2 | 1-2 weeks |
| 3.3 | **Simple mode / role-based sidebar** — SME sees 5 items: Dashboard → BAS → Lodge → Pay → Done | Assessor #P3 | 1 week |
| 3.4 | **Push notifications for BAS deadlines** — 30/14/7/1 day before due date | Assessor #P5 | 3-5 days |
| 3.5 | **Client authorisation workflow** — client approves BAS before lodgement | Assessor #P10 | 1-2 weeks |

### 3B: Features That Support Growth (implement after first pilots)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 3.6 | **Practice dashboard** — multi-client risk-ranked view (red/amber/green), compliance calendar | Assessor #P4 | 2-3 weeks |
| 3.7 | **Multi-client dashboard for agents** — all client BAS statuses in one view, sorted by due date | Assessor #P11, UX #29 | 1 week |
| 3.8 | **Client communication templates** — email summary of BAS to client in plain English | Assessor #P12 | 3-5 days |
| 3.9 | **Working paper exports** — PDF/Excel for ATO 5-year retention | Assessor #P13 | 3-5 days |
| 3.10 | **Data export** — full ledger + obligation history in CSV/JSON | Assessor #P14 | 3-5 days |
| 3.11 | **Free public PAYGW/GST calculator** — no-signup SEO traffic magnet | Assessor #P9 | 1 week |

---

## Tier 4: Infrastructure & Operations

| # | Item | Source | Effort | Status |
|---|------|--------|--------|--------|
| 4.1 | **Automated DB backup + verified recovery** | Assessor Infra #1, Prod Review P0 | 1 week | Terraform exists |
| 4.2 | **Replace in-memory scheduler with BullMQ** — jobs survive pod restarts | Assessor Infra #2, Prod Review P0 | 1 week | Not started |
| 4.3 | **Remove dev secrets from docker-compose.yml** | Assessor Infra #3, Prod Review P0 | 1 day | Not started |
| 4.4 | **Staging environment** | Assessor Infra #4 | 1 week | Terraform exists |
| 4.5 | **Production observability** — structured logs, metrics, alerting (CloudWatch) | Assessor Infra #5 | 1 week | Pino configured |
| 4.6 | **Load test at 500+ concurrent users** | Assessor Infra #6 | 1 week | k6 scripts exist |
| 4.7 | **PostgreSQL RLS verification + integration tests** | Assessor Infra #7 | 2 days | Prisma middleware exists |
| 4.8 | **Circuit breaker for connectors** — fail-fast on Xero/MYOB/ATO failures | Assessor Infra #8 | 3 days | Not started |
| 4.9 | **PgBouncer connection pooler** | Assessor Infra #9 | 2 days | Not started |
| 4.10 | **Customer-facing status page** | Assessor Infra #11 | 1 day | Not started |

---

## Tier 5: Security Hardening

| # | Item | Source | Effort | Status |
|---|------|--------|--------|--------|
| 5.1 | **Key rotation automation** — JWT, ENCRYPTION_KEY, CONNECTOR_SECRET_KEY with zero-downtime dual-key window | Assessor Sec #2 | 3 days | Runbook exists |
| 5.2 | **Per-user rate limiting** — currently IP-based only | Assessor Sec #4 | 2-3 days | IP-based exists |
| 5.3 | **DAST scanning in CI/CD** — OWASP ZAP | Assessor Sec #5 | 2 days | 6-scanner CI exists |
| 5.4 | **Charts keyboard accessibility** — tabIndex + accessible table alternative | UX P2 #25 | 3h | Chart components |
| 5.5 | **Colourblind-safe chart palette** — pattern fills + safe colours | UX P2 #26 | 2h | Chart components |

---

## Tier 6: Visual Design Polish (P3 — When Time Permits)

| # | Item | Source | Effort |
|---|------|--------|--------|
| 6.1 | Brand colour identity — define 1-2 accent colours from logo | UX P2 #19 | 2h |
| 6.2 | Typography hierarchy — add `text-base font-medium` tier | UX P3 #33 | 1h |
| 6.3 | Chart brand styling — custom colour ramp, muted gridlines | UX P3 #34 | 2h |
| 6.4 | Unified EmptyState component — consistent design across all pages | UX P3 #35 | 3h |
| 6.5 | Micro-interactions on state changes — CSS keyframe animations | UX P3 #36 | 4h |
| 6.6 | Keyboard shortcuts beyond Cmd+K — common action shortcuts | UX P3 #37 | 4h |
| 6.7 | Customisable dashboard — widget visibility toggle with localStorage | UX P3 #38 | 4h |
| 6.8 | "What's New" changelog — accessible from Help page | UX P3 #39 | 2h |
| 6.9 | BAS in-field tooltips — info-circle icons with tooltip content | UX P3 #40 | 3h |
| 6.10 | Tour replay from Help page — triggerable outside demo mode | UX P3 #41 | 1h |

---

## External Engagements (Not Code — Vendor/Legal)

These items are already covered by engagement briefs in the docs:

| # | Item | Brief Location | Cost | Timeline |
|---|------|---------------|------|----------|
| E1 | **Legal opinions** (TASA, AFSL, AML/CTF, Banking Act) | `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md` | $15-30K | 2-4 weeks |
| E2 | **Penetration test** | `docs/governance/PENTEST_RFP.md` | $15-30K | 2-3 weeks |
| E3 | **WCAG 2.1 AA audit** | `docs/governance/WCAG_AUDIT_ENGAGEMENT_BRIEF.md` | $5-10K | 2-3 weeks |
| E4 | **PIA external review** | `docs/compliance/PIA_EXTERNAL_REVIEW_BRIEF.md` | $3-5K | 1-2 weeks |
| E5 | **SOC 2 Type I** | `docs/compliance/SOC2_READINESS_ASSESSMENT.md` | $20-40K | 3-6 months |
| E6 | **ATO DSP registration** | `docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md` | Free | 4-12 weeks |
| E7 | **PI + Cyber insurance** | N/A (broker engagement) | $5-15K/yr | 1-2 weeks |
| E8 | **Real Xero integration** | Requires Xero partner programme | Dev time | 2-4 weeks |
| E9 | **BAS agent pilot partners** (3 partners, 50+ clients) | Business development | Time | 8-12 weeks |
| E10 | **First hire** (customer-facing with accounting domain knowledge) | Recruitment | $120-150K/yr | Ongoing |

---

## Marketing Copy Corrections (From Assessor Consensus)

| Current Claim | Change To | Risk |
|---------------|----------|------|
| "Prevents tax debt" | "Helps you stay ahead of tax obligations" | ACL s18 misleading conduct |
| TAM: "$34B" or "$500M" | SAM: "$150-170M" | Investor credibility |
| "Compliance-grade architecture" | Remove until SOC 2/ISO 27001 certified | Self-assessed ≠ valid |
| "Like Plaid/Stripe for tax" | Remove entirely | "Dangerously aspirational" |
| Lead with architecture | Lead with outcomes: "BAS in minutes", "audit-ready always" | Users buy outcomes |
| Target SMEs directly | Target BAS agents who serve SMEs | B2B2C, not B2C |
| "2,853 tests" as selling point | Don't mention to customers | Same-person QA concern |
| Evidence packs as headline | Deprioritise in marketing | "Commercially irrelevant to primary buyer" |

---

## What to Deprioritise / Stop

| Item | Why | Action |
|------|-----|--------|
| Desktop app new features | Maintenance burden, accountants use web | Freeze after current build |
| ClearLearn new courses | Not a buying decision driver | Freeze current 20 courses |
| AI features beyond chatbot | Need historical data; valuable at month 6+ | Freeze; revisit with real users |
| CSF/Birchal campaign | Don't raise until 1 customer + 1 connector | Defer |
| Patent filing | $5-11K before product-market fit is premature | Defer |
| More engineering polish | "Priority inversion case study" | Stop after Tier 0-1 |

---

## Implementation Order

### Phase 1: Pre-Launch Critical (1-2 weeks)
- **Tier 0** (all 7 items) — accessibility/compliance P0s + AI safety gates
- **Tier 1** (all 10 items) — high-impact UX improvements
- **Marketing copy corrections** — update docs/marketing files
- **Infra 4.3** — remove dev secrets from docker-compose

### Phase 2: First Sprint Features (2-3 weeks)
- **Tier 3A** items 3.1-3.5 — features that unlock sales
- **Tier 4** items 4.1-4.2 — backup + job queue (production prerequisites)

### Phase 3: Quality & Scale (2-3 weeks)
- **Tier 2** (all 11 items) — component cleanup, code splitting, consistency
- **Tier 4** items 4.4-4.10 — staging, observability, load testing
- **Tier 5** (all 5 items) — security hardening

### Phase 4: Growth Features (ongoing)
- **Tier 3B** items 3.6-3.11 — practice dashboard, exports, calculator
- **Tier 6** — visual design polish (as time permits)

### Parallel Track: External (weeks 1-12)
- Submit ATO DSP application (week 1)
- Engage lawyer (week 1)
- Engage insurance broker (week 2)
- Begin real Xero integration (weeks 1-4)
- Recruit BAS agent pilot partners (weeks 3-8)

---

## Success Criteria

**At Day 60:** BAS numbers from ClearCompliance match a BAS agent's manual calculation to the cent.

**At Day 90:** 3 BAS agent pilot partners running parallel BAS preparation.

**Investor re-engagement threshold:** Working Xero integration + BAS accuracy proof + 30 active users + $1K MRR + PI insurance + ToS signed.

---

## Hard External Deadlines

| Deadline | Item | Consequence |
|----------|------|-------------|
| **1 July 2026** | Payday Super implementation | Mandatory for employers; must be ready before paying customers with employees |
| **September 2027** | Xero granular scopes migration | Xero deprecating broad scopes; connector breaks without migration |
