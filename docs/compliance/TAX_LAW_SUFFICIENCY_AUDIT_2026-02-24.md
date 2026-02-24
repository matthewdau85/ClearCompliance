# Tax Law Sufficiency & Regulatory Compliance Audit

**Document ID:** TLSA-001
**Version:** 1.0
**Date:** 24 February 2026
**System:** ClearCompliance APGMS v1.37.0
**Classification:** Internal — Compliance Audit
**Auditor:** Automated code analysis + specialist cross-reference

---

## Executive Summary

| Domain | Rating | Summary |
|--------|--------|---------|
| **PAYGW (Div 12/16)** | AMBER | Core coefficient formula correct; gaps in Div 14 non-cash, s 12-15 FX, priority rules |
| **GST (GST Act 1999)** | AMBER | Standard 10% rate + BAS field mapping complete; no mixed supply apportionment, margin scheme, or reverse charge |
| **Super Guarantee** | AMBER | 12% rate + quarterly max cap correct; no SGC penalty calc, no $450/month threshold (removed 1 Jul 2022 — correct), no Div 293 |
| **FBT (FBTAA 1986)** | AMBER | 47% rate + Type 1/2 gross-up correct; no benefit categories, exemptions, or employee contributions |
| **PAYG Instalments (Div 45)** | AMBER | Rate + amount methods with GDP uplift correct; no variation requests, no annual reconciliation |
| **BAS Workflow** | AMBER | Full 40+ field calculation, auto-payment, evidence packs; no SBR integration, no refund retention handling |
| **Record Retention** | AMBER | Append-only ledger + immutable audit log; no explicit 5-year policy enforcement or archival |
| **Privacy (APPs)** | GREEN | Tenant isolation (49 models), AES-256-GCM, MFA, hash-chained audit; consent gate added for AI |
| **TASA 2009/TPB** | RED | AGENT role exists but no TPB registration, no formal tax agent services disclaimer in product |
| **Payments** | AMBER | PayTo/BPAY/NPP/EFT routing functional; no maker-checker, trust account is logical only, AFSL/AML-CTF unresolved |
| **Update Pipeline** | AMBER | ATO monitor + plugin version system; no measured SLAs, no automated PR pipeline |

**Overall Verdict: AMBER — Not ready for unqualified commercial deployment.**

The platform implements correct tax calculation logic for all 8 federal tax types and has strong security primitives. However, critical gaps exist in: (1) SBR/ATO integration; (2) BAS refund retention handling; (3) TASA/TPB compliance posture; (4) payments licensing clarity; (5) update pipeline governance with measured SLAs.

---

## Part A — Sufficiency and Gaps

### A1. PAYGW Withholding (TAA 1953 Sch 1 Div 12, 14, 16)

#### A1.1 Withholding Calculation (Div 12-1)

**Implementation:** `packages/shared/src/tax/paygwCalculator.ts`

The ATO NAT 1004 coefficient formula (y = ax − b) is correctly implemented:

1. **Gross-to-weekly conversion** — handles WEEKLY, FORTNIGHTLY, MONTHLY, QUARTERLY pay periods with correct divisors (÷2 fortnightly, ×3÷13 monthly)
2. **Scale selection** — Scale 1 (no tax-free threshold) and Scale 2 (TFT claimed) with correct coefficient tables
3. **STSL component** — Schedule 8 rates for HELP/SFSS/TSL debts, including new 2025-26 marginal coefficient formula (y = ax − b) alongside legacy flat-rate method
4. **Rounding** — rounds to nearest dollar (50c up), caps at gross amount
5. **Deterministic** — identical inputs produce identical outputs (no side effects)

**Coefficient data verified for 5 tax years** (au-2021 through au-2025) with SHA-256 checksums per plugin manifest.

**BAS Integration:** W1 (gross wages), W2 (PAYGW withheld), W3 (ABN withholding), W4 (total PAYGW = W2 + W3), W5 (voluntary withholding) — all correctly mapped in `basService.ts`.

#### A1.2 Withholding Triggers and Exceptions (s 12-1, s 12-5)

| Requirement | Status | Finding |
|-------------|--------|---------|
| Salary/wages withholding trigger | **Implemented** | PAYROLL_GROSS entry type triggers PAYGW calculation |
| Contractor withholding (no ABN) | **Implemented** | ABN_WITHHOLDING entry type + W3 BAS field |
| Voluntary withholding agreements | **Implemented** | VOLUNTARY_WITHHOLDING entry type + W5 BAS field |
| Priority rules (s 12-5) | **Not implemented** | No logic to resolve conflicting withholding obligations |
| Withholding exceptions (s 12-1(4)) | **Not implemented** | No exemption categories (educational, charitable) |

**Gap G-01 (Minor):** s 12-5 priority rules not coded. When multiple withholding provisions apply, the calculator assumes pre-resolved gross amounts. Low risk for standard payroll but could produce incorrect withholding for complex employment arrangements.

#### A1.3 Non-Cash Benefits (Div 14)

**Finding: NOT IMPLEMENTED.**

The calculator processes gross dollar amounts only. TAA 1953 Sch 1 Div 14 requires withholding on non-cash benefits (accommodation, use of property, etc.) unless the benefit is subject to FBT.

**Gap G-02 (Major):** No Div 14 valuation rules. Employers providing non-cash benefits that are NOT fringe benefits (rare but legally possible) cannot use the system to calculate correct withholding.

**Remediation:** Add `NonCashBenefitValuation` calculator with market value determination per s 14-5, or document as out-of-scope with clear user guidance.

#### A1.4 Currency Conversion (s 12-15)

**Finding: NOT IMPLEMENTED.**

All calculations assume AUD. TAA 1953 Sch 1 s 12-15 requires conversion of foreign-currency payments to AUD at the RBA exchange rate on the payment day.

**Gap G-03 (Minor):** No FX conversion. Low risk for domestic BAS agents but relevant for businesses with overseas payments.

#### A1.5 Payer Obligations and Penalties (Div 16)

| Obligation | Status | Finding |
|------------|--------|---------|
| Withhold and remit (s 16-5) | **Implemented** | BAS workflow: calculate → lodge → pay |
| Pay-day withholding (s 16-15) | **Partial** | System records withholding at payroll entry time, but no enforcement of pay-day timing |
| Payment summary obligations (s 16-155) | **Not implemented** | No payment summary generation (PAYG payment summary / income statement) |
| GIC on late payment (s 16-95) | **Not implemented** | No General Interest Charge calculation |
| Administrative penalties (s 16-25) | **Not implemented** | No penalty estimation; obligation status shows OVERDUE but no $ impact |

**Gap G-04 (Major):** No GIC calculator. Users cannot see the financial impact of late withholding remittance. The BAS workflow page shows "GIC interest accruing" text but doesn't calculate an amount.

**Gap G-05 (Minor):** No payment summary / income statement generation. This is typically handled by payroll systems (KeyPay, Employment Hero) rather than BAS preparation software. Document as out-of-scope.

#### A1.6 Credits and Refunds (Div 18)

| Requirement | Status | Finding |
|-------------|--------|---------|
| Credit for withheld amounts (s 18-15) | **Implicit** | PAYGW_WITHHELD entries credited to BAS; no explicit Div 18 credit claim logic |
| Variation of withholding (s 18-100) | **Not implemented** | No ATO variation application workflow |

---

### A2. GST (A New Tax System (GST) Act 1999)

#### A2.1 Registration and Taxable Supplies

**Implementation:** `packages/shared/src/tax/gstCalculator.ts`, plugin config in `au-2025/index.ts`

| Requirement | Status | Finding |
|-------------|--------|---------|
| 10% standard rate | **Correct** | `gstConfig.standardRate = 0.1` |
| Registration threshold ($75K turnover) | **Configured** | `registrationThreshold = 7,500,000` (cents) — note: this is $75,000, not $7.5M. The threshold is $75,000 for general, $150,000 for NFPs. **VERIFY:** The au-2025 plugin shows `registrationThreshold: 750000000` (cents) = $7.5M which is the VOLUNTARY registration threshold for NFPs. Standard threshold should be $7,500,000 cents ($75,000). |
| GST-free categories | **Configured** | HEALTH_SERVICES, EDUCATION, CHILDCARE, FRESH_FOOD, WATER_SEWERAGE, EXPORTS |
| Input-taxed categories | **Configured** | FINANCIAL_SERVICES, RESIDENTIAL_RENT |
| GST-inclusive and exclusive modes | **Correct** | Dual-mode calculator with correct formulas |

**Gap G-06 (Minor):** GST registration threshold needs verification against the au-2025 plugin data. If configured as $7.5M this is incorrect for mandatory registration (should be $75K for general businesses, $150K for NFPs).

#### A2.2 BAS Reporting (GST Fields)

Full G-code mapping implemented in `basService.ts`:

| Field | Source | Status |
|-------|--------|--------|
| G1 (Total sales) | `GST_COLLECTED × 11` | **Correct** |
| G2-G4 (Exports, GST-free, input-taxed sales) | Manual overrides | **Correct** |
| G5-G9 (Derived: G2+G3+G4, G1-G5, adjustments, exports with GST) | Calculated + manual | **Correct** |
| G10-G11 (Capital purchases, non-capital) | Manual + `GST_PAID × 11` | **Correct** |
| G12-G20 (Derived purchase fields) | Calculated + manual | **Correct** |
| Label 1A (GST on sales) | `SUM(GST_COLLECTED)` | **Correct** |
| Label 1B (GST on purchases) | `SUM(GST_PAID)` | **Correct** |

14 manual override fields supported for GST classification: G2-G4, G7, G9-G10, G13-G15, G18, 5A/5B, 6A/6B.

#### A2.3 Refund Handling (TAA s 8AAZLGA)

**Finding: NOT IMPLEMENTED.**

When `gstPayableCents` is negative (GST credits exceed GST collected), the system stores the negative value and creates a credit ledger entry at lodgment time. However:

- **No retention modelling:** ATO can retain refunds for verification under TAA s 8AAZLGA. The system does not model this.
- **No refund status tracking:** No states for Notified → Info Requested → Under Review → Released/Offset.
- **No SLA timers:** ATO guidance (BASAAG 30 Aug 2012) specifies notification within 14 days; 60-day objection window. None implemented.
- **No evidence checklist:** No prompts for tax invoices > threshold, contracts, funding docs.

**Gap G-07 (Critical):** Missing refund retention handling. For BAS agents managing GST credits, this is a core workflow gap. The ATO's "retention for verification" process (documented in BASAAG minutes 30 Aug 2012) is a frequent real-world scenario that the product must handle.

**Remediation:** Implement `RefundVerification` state machine with states, SLA timers, evidence checklists, and secure messaging templates. See Vertical Slice Spec (VERTICAL_SLICE_SPEC.md).

#### A2.4 Missing GST Features

| Feature | Status | Risk |
|---------|--------|------|
| Mixed supply apportionment | **Not implemented** | Medium — relevant for businesses with both taxable and input-taxed supplies |
| Margin scheme (second-hand goods) | **Not implemented** | Low — niche |
| Reverse charge (imported services) | **Not implemented** | Medium — growing with SaaS imports |
| Simplified GST accounting (SIMGST) | **Not implemented** | Low — optional ATO scheme |
| GST instalment method | **Not implemented** | Low — alternative to BAS-based |

---

### A3. PAYG Instalments (TAA 1953 Sch 1 Div 45 / ITAA 1997)

**Implementation:** `packages/shared/src/tax/paygiCalculator.ts`

| Requirement | Status | Finding |
|-------------|--------|---------|
| Rate method (T2 × T1 × GDP) | **Correct** | `instalmentRate × instalmentIncome × gdpUpliftFactor` |
| Amount method (T7/T9) | **Correct** | Fixed amount, no calculation needed |
| Varied rate (T4) | **Correct** | No GDP uplift applied per ATO rules |
| GDP uplift factor 2025-26 | **Correct** | 4% (`1.04`) |
| BAS field mapping (T1, T2, T4, T7, T9) | **Partial** | T9 sourced from PAYG_INSTALMENT ledger entries; T1/T2 marked TODO |
| Instalment due dates | **Correct** | 28th of month after quarter end |

**Gap G-08 (Major):** T1 (instalment income) and T2 (instalment rate) are not sourced from ATO notices or integration data. Currently manual/blank.

**Gap G-09 (Minor):** No instalment variation request workflow (Form NAT 3085). No mid-year variation logic.

---

### A4. Superannuation Guarantee (SG Act 1992)

**Implementation:** `packages/shared/src/tax/superCalculator.ts`

| Requirement | Status | Finding |
|-------------|--------|---------|
| SG rate 2025-26 (12%) | **Correct** | `guaranteeRate = 0.12` |
| Quarterly max contribution base ($62,270 for 2025-26) | **Configured** | `quarterlyMaxContributionBase = 6,250,000` (cents = $62,500) — **VERIFY**: ATO figure for 2025-26 is $62,270, not $62,500 |
| Pay period pro-ration | **Correct** | Weekly ×3/13, fortnightly ×6/13, monthly ÷3 |
| OTE basis | **Implicit** | Assumes input is OTE; no separation from total earnings |
| $450/month threshold | **Correctly removed** | Abolished from 1 July 2022 |

**Gap G-10 (Minor):** Quarterly max contribution base may need verification ($62,270 vs $62,500 for 2025-26).

**Gap G-11 (Minor):** No SGC (Superannuation Guarantee Charge) calculator for late contributions. This is typically an ATO-calculated penalty, not a BAS preparation concern.

**Gap G-12 (Minor):** No Division 293 additional tax for high-income earners (>$250K). Typically administered by ATO directly.

---

### A5. FBT (FBTAA 1986)

**Implementation:** `packages/shared/src/tax/fbtCalculator.ts`

| Requirement | Status | Finding |
|-------------|--------|---------|
| FBT rate 47% | **Correct** | `fbtRate = 0.47` |
| Type 1 gross-up (2.0802) | **Correct** | For benefits where GST ITC claimable |
| Type 2 gross-up (1.8868) | **Correct** | For benefits where GST ITC not claimable |
| BAS field F1 | **Correct** | FBT_INSTALMENT ledger entries summed |

**Gap G-13 (Minor):** No benefit category classification (car, accommodation, meal entertainment, etc.). All benefits treated as a single taxable value. This limits the calculator to FBT instalment amounts only; full FBT return preparation is out of scope.

---

### A6. Record Keeping (ITAA 1936 s 262A / TAA Sch 1 Div 16)

| Requirement | Status | Finding |
|-------------|--------|---------|
| 5-year record retention | **Partial** | Records are retained indefinitely (append-only ledger) but no explicit 5-year minimum enforcement or archival |
| Records in English | **Met** | All data stored in English |
| Records in writing | **Met** | All entries in PostgreSQL with full text descriptions |
| Accessible on request | **Partial** | Evidence packs + audit log export; no self-service data export API for all entity types |
| Hash-chain integrity | **Implemented** | `AuditLog.previousHash → currentHash` (SHA-256) |
| Evidence pack signing | **Implemented** | Ed25519 digital signatures on evidence packs |
| Period locking | **Implemented** | OPEN → LOCKED → ARCHIVED with immutability middleware |

**Gap G-14 (Major):** No explicit 5-year retention policy enforcement. While records are never deleted (append-only), there is no:
- Documented retention schedule mapping to s 262A requirements
- Archival-to-cold-storage mechanism for performance
- Retention period countdown visible to users
- Compliance assertion that records WILL be retained for the required period

**Gap G-15 (Minor):** No self-service comprehensive data export. Evidence packs cover period data; audit logs exportable as CSV. But no general "export all my data" endpoint for APP 12 (access to personal information).

---

### A7. BAS Workflow Alignment with ATO Practices

#### A7.1 Current BAS Workflow

```
Ingest Data → Review/Allocate → Reconcile → Lock Period → Prepare BAS (DRAFT)
    → Lodge (LODGED) → Auto-Pay (PAID) → Evidence Pack
```

This aligns well with the ATO's digital-first lodgment approach (BASAAG 26 Mar 2015).

#### A7.2 SBR Integration

**Finding: NOT IMPLEMENTED.**

No Standard Business Reporting (SBR) M2M integration exists. BAS is prepared internally and lodgment is confirmed manually via ATO reference number entry (`POST /bas/:id/confirm-ato`).

**Gap G-16 (Critical):** No SBR integration. This is the primary ATO digital lodgment channel for DSPs. Without SBR:
- Users must manually lodge via myGov/ATO Business Portal
- No automated receipt capture
- No queue/retry/dead-letter for submission failures
- No outage resilience (GovReports outage scenario, BASAAG 26 Mar 2015)

**Remediation:** Implement SBR M2M pipeline with:
1. myGovID/M2M credentials and token management
2. Payload validation against ATO schemas
3. Queue with idempotency keys and exponential backoff
4. Receipt ID capture → EvidencePack
5. Outage handling: "accepted but delayed" state with user messaging
6. Status mapping to ATO language (Received, Processing, Assessed, etc.)

#### A7.3 Electronic Lodgment Concessions

The system calculates standard due dates (28th for quarterly, 21st for monthly). ATO grants electronic lodgment concessions (typically +4 weeks for agent lodgment via SBR). This is handled by the `isAgentLodged` parameter in `dueDateCalculator.ts` but only for FBT (May 21 → June 25). BAS electronic lodgment concession dates are not implemented.

**Gap G-17 (Minor):** BAS electronic lodgment concession dates not calculated. Agent-lodged BAS typically gets extended due dates not reflected in the system.

---

### A8. Role-Based Access and Tenancy Isolation

#### A8.1 Tenant Isolation

**Strong implementation:**
- 49 models scoped by `organisationId` via Prisma middleware (`tenantIsolation.ts`)
- AsyncLocalStorage-based request context (default-deny)
- Cross-tenant write attempts throw hard errors (not silent filters)
- Read queries auto-filter by tenant context

**Gap G-18 (Minor):** No database-level Row Level Security (RLS) as defense-in-depth. Current isolation is application-layer only via Prisma middleware. A Prisma bypass or raw query could leak data.

**Remediation:** Add PostgreSQL RLS policies as a second layer. This is a SavvyWise recommendation.

#### A8.2 RBAC

5 roles with 48+ capability checks at every route handler:

| Role | Key Capabilities | Restrictions |
|------|-----------------|--------------|
| OWNER | All 48+ actions | None |
| ADMIN | All except period reopen/delete, regulator tokens, org settings | Cannot issue regulator tokens |
| MEMBER | Read + create ledger/accounts | Cannot lock periods, lodge BAS |
| AGENT | Client management + BAS preparation/lodgment | Cannot create periods, manage connectors |
| REGULATOR_READONLY | Read-only evidence, audit, periods | Cannot modify anything |

Privilege-sensitive actions logged with actor, role, org context, request ID.

---

## Part B — Update Process Speed

### B1. Current Update Capabilities

| Capability | Status | Evidence |
|-----------|--------|---------|
| Plugin version system | **Implemented** | 5 plugins (au-2021 to au-2025) with date-based selection |
| Effective date switching | **Implemented** | `pluginLoader.getEffective(jurisdiction, date)` |
| Integrity checksums | **Implemented** | SHA-256 per data set (PAYGW tables, GST config, etc.) |
| ATO regulatory monitoring | **Implemented** | Daily hash-change detection on 5 ATO URLs |
| Regression tests | **Strong** | 2,213 tests including per-plugin coefficient verification |
| Feature flags | **Not implemented** | No mid-year feature flag activation per org |
| Automated PR pipeline | **Not implemented** | Monitor detects changes but doesn't create PRs |
| SLA tracking | **Not implemented** | No measured time-to-deploy metrics |

### B2. Assessment

The plugin architecture is well-designed for annual tax year changes. However:

**Gap G-19 (Major):** No policy-change pipeline with measured SLAs. The ATO monitor detects changes but requires manual intervention. No triage, no automated PR creation, no staged rollout, no canary org testing.

**Gap G-20 (Major):** No mid-year feature flag system. Rate changes effective mid-year (e.g., SG rate increase on 1 July) are handled by publishing a new plugin, but mid-period changes (e.g., COVID-era temporary measures) have no mechanism.

### B3. Target SLAs (Recommendation)

Based on ATO expectations (BASAAG 26 Mar 2015 — SBR transition, Activity Statements Online):

| Change Type | Triage SLA | Deploy SLA | Method |
|-------------|-----------|------------|--------|
| **Annual rate tables** (PAYGW coefficients, SG %) | 2 business days | 10 business days before effective date | New plugin version |
| **Threshold updates** (GST registration, LCT thresholds) | 2 business days | 5 business days | Plugin data update |
| **Urgent/emergency** (mid-year legislative change) | Same day | 48 hours | Hotfix + feature flag |
| **ATO process changes** (SBR schema, portal changes) | 5 business days | 15 business days | Code update |
| **Minor corrections** (rounding, edge case) | 5 business days | Next scheduled release | Patch |

### B4. Governance Recommendation

1. **Policy steward per tax type** — Assign ownership for PAYGW, GST, FBT, Super
2. **Regulatory Changes Register** — Map ATO announcements → code commits → test results → release notes
3. **Risk-tiered change windows** — Critical (rate tables): immediate deploy; Material: next release; Minor: quarterly
4. **Drift detectors** — Compare calculator outputs against ATO example calculations periodically
5. **Quarterly tabletop drills** — Simulate emergency rule change, SBR outage, refund-hold surge

---

## Part C — Payments and Ancillary Regimes

### C1. Payment Routing Architecture

**Implementation:** `atoPaymentRoutingService.ts`, `outboundPaymentService.ts`

The system implements a 4-tier payment routing priority:

1. **PayTo** — If org has active PayToAgreement (ACTIVE status)
2. **BPAY** — If org has `atoBpayCRN` configured (biller code default: 75556)
3. **NPP Direct Credit** — If org has `atoNppPayeeId` configured
4. **EFT** — Always available (ATO BSB 092-009, account 316645)

Event-driven trigger: `BAS_LODGED` domain event → `OutboundPaymentService.initiatePayment()`

Payment lifecycle: `PENDING_BALANCE_CHECK → HELD → SUBMITTED → SETTLED / FAILED`

### C2. AFSL / Non-Cash Payment Facility Analysis

**Risk Assessment:**

| Factor | Finding | AFSL Trigger? |
|--------|---------|---------------|
| Does the system hold client funds? | **Logical trust accounts only** — database abstraction, NOT segregated bank accounts | Depends on implementation |
| Does the system arrange payments? | **Yes** — initiates PayTo/BPAY/NPP/EFT on behalf of clients | Potentially |
| Is there a maker-checker? | **No** — single-actor payment initiation | Increases risk |
| Does the system provide a "non-cash payment facility"? | **Possibly** — if trust holds are considered custody | Legal opinion needed |

**Gap G-21 (Critical — External):** AFSL legal opinion required. If the system is deemed to "arrange" financial products or operate a "non-cash payment facility" under Corporations Act 2001 s 763D, an AFSL or authorised representative status is needed.

**Mitigation via regulated partners:** If all actual fund movement is performed by a licensed ADI (bank) or licensed payment provider, and ClearCompliance is software-only with no custody, AFSL may not be required. This is the **recommended approach**.

### C3. AML/CTF — AUSTRAC Designated Remittance Service

**Risk Assessment:**

The Anti-Money Laundering and Counter-Terrorism Financing Act 2006 applies to "designated services" including remittance. If ClearCompliance is deemed to provide a remittance service (moving value from client to ATO), AUSTRAC registration and reporting obligations apply.

| Factor | Finding | AML/CTF Trigger? |
|--------|---------|-----------------|
| Does the system transfer value? | **Via gateway abstractions** — MockPaymentGateway in dev, real provider later | Depends on production gateway |
| Customer identification | **Email + org details** — no KYC/CDD procedures | Gap if remittance service |
| Transaction monitoring | **AI anomaly detection** — z-score analysis | Partial, not AML-specific |
| Suspicious matter reporting | **Not implemented** | Gap if remittance service |

**Gap G-22 (Critical — External):** AML/CTF assessment needed. If using regulated payment partners who handle the designated service, AUSTRAC registration may not be required for ClearCompliance itself. Contracts must explicitly allocate AML/CTF responsibilities.

### C4. Trust Account / Client Money Requirements

**Current implementation:** Trust accounts are a **database abstraction** only:
- `Account.isDesignatedTaxAccount = true` marks accounts as "trust"
- `TrustHold` model tracks 72-hour holds against these logical accounts
- `trustSubLedgerService.ts` calculates available balance = sum(entries) - sum(active holds)
- **No segregated bank account** — all balances are ledger entries in the same database

**Gap G-23 (Critical):** If the system holds or controls actual client funds, state/territory trust account legislation applies (e.g., Legal Profession Uniform Law for lawyers, Property and Stock Agents Act for agents). For BAS agents, there is no statutory trust account requirement, but holding client money without a trust account is commercially risky.

**Recommended posture:**
1. **Do not hold client funds** — ClearCompliance initiates payment instructions only; actual fund custody remains with the client's bank
2. **Document in T&Cs** that ClearCompliance does not hold, control, or have custody of client funds
3. **Trust account feature** is a planning/tracking tool only — not a real bank account

### C5. Maker-Checker Gap

**Gap G-24 (Major):** No dual-approval for payment initiation. A single actor with PAYTO_MANAGE capability can trigger payments. For payments governance:
- Implement approval workflow: Preparer → Approver → Execute
- Require different users for preparation and approval
- Log segregation-of-duty compliance

---

## Part D — Outputs

### D1. Detailed Gap Log

| ID | Gap | Severity | Legislative Reference | Remediation |
|----|-----|----------|----------------------|-------------|
| G-01 | s 12-5 priority rules not implemented | Minor | TAA 1953 Sch 1 s 12-5 | Add priority resolver or document as pre-resolved input |
| G-02 | Div 14 non-cash benefit valuation not implemented | Major | TAA 1953 Sch 1 Div 14 | Add NonCashBenefitValuation calculator or document out-of-scope |
| G-03 | s 12-15 currency conversion not implemented | Minor | TAA 1953 Sch 1 s 12-15 | Add RBA exchange rate lookup or document as AUD-only |
| G-04 | No GIC calculator for late withholding | Major | TAA 1953 Sch 1 s 16-95 | Implement GIC calculation with current ATO GIC rate |
| G-05 | No payment summary generation | Minor | TAA 1953 Sch 1 s 16-155 | Document as out-of-scope (payroll system responsibility) |
| G-06 | GST registration threshold needs verification | Minor | GST Act 1999 s 23-15 | Verify au-2025 plugin threshold value |
| G-07 | **No BAS refund retention handling** | **Critical** | TAA s 8AAZLGA | Implement RefundVerification state machine with SLA timers |
| G-08 | PAYG instalment T1/T2 not sourced | Major | TAA 1953 Sch 1 Div 45 | Source from ATO notice data or manual entry |
| G-09 | No instalment variation workflow | Minor | TAA 1953 Sch 1 s 45-205 | Add variation request form |
| G-10 | Super quarterly max cap needs verification | Minor | SG Act 1992 s 15 | Verify $62,270 vs $62,500 for 2025-26 |
| G-11 | No SGC penalty calculator | Minor | SG Act 1992 Pt 7 | Document as ATO-administered |
| G-12 | No Division 293 tax | Minor | ITAA 1997 Div 293 | Document as ATO-administered |
| G-13 | No FBT benefit categories | Minor | FBTAA 1986 Pt III | Document as FBT instalment only, not full FBT return |
| G-14 | **No explicit 5-year retention enforcement** | **Major** | ITAA 1936 s 262A | Implement retention policy with archival schedule |
| G-15 | No comprehensive data export | Minor | Privacy Act 1988 APP 12 | Add general data export endpoint |
| G-16 | **No SBR integration** | **Critical** | ATO DSP requirements | Implement SBR M2M pipeline |
| G-17 | No BAS electronic lodgment concession dates | Minor | ATO Lodgment Program | Add agent concession date calculation |
| G-18 | No database-level RLS | Minor | Defence-in-depth | Add PostgreSQL RLS policies |
| G-19 | **No policy-change pipeline with SLAs** | **Major** | ATO operational expectation | Implement policy-change pipeline per blueprint |
| G-20 | No mid-year feature flags | Major | Legislative change management | Add org-level feature flag system |
| G-21 | **AFSL legal opinion needed** | **Critical** | Corporations Act 2001 s 763D | Obtain legal opinion on payment facility status |
| G-22 | **AML/CTF assessment needed** | **Critical** | AML/CTF Act 2006 | Assess AUSTRAC obligations; document partner allocation |
| G-23 | Trust account is logical only | Critical | Various state/territory legislation | Document as tracking-only; no custody of client funds |
| G-24 | No maker-checker for payments | Major | Payments governance best practice | Implement dual-approval workflow |

### D2. Risks and Controls Matrix

| Risk | Category | Likelihood | Impact | Current Control | Residual Risk | Action |
|------|----------|-----------|--------|----------------|---------------|--------|
| Incorrect PAYGW calculation | Tax | Low | High | NAT 1004 formula verified, 439 plugin tests | **Low** | Maintain test coverage |
| Late law update | Tax | Medium | High | ATO monitor (daily), plugin version system | **Medium** | Implement SLA pipeline (G-19) |
| BAS refund retained by ATO | Tax | High | Medium | None | **High** | Implement refund retention flow (G-07) |
| SBR lodgment failure | Operations | N/A (not built) | High | Manual lodgment fallback | **High** | Build SBR integration (G-16) |
| Cross-tenant data leak | Privacy | Low | Critical | Prisma middleware (49 models) | **Low** | Add RLS (G-18), pen-test |
| Payment without approval | Payments | Medium | High | RBAC (PAYTO_MANAGE) | **Medium** | Add maker-checker (G-24) |
| AFSL breach | Legal | Medium | Critical | None (no legal opinion) | **High** | Obtain AFSL opinion (G-21) |
| AML/CTF breach | Legal | Medium | Critical | None (no assessment) | **High** | Obtain AUSTRAC assessment (G-22) |
| TASA breach (unregistered tax agent services) | Legal | Medium | High | AGENT role exists; no TPB registration | **High** | Obtain TPB opinion |
| Record loss/corruption | Compliance | Low | High | Append-only ledger, Ed25519 evidence, hash chain | **Low** | Document retention policy (G-14) |
| Connector failure (Xero/KeyPay) | Operations | Medium | Medium | OAuth refresh, sync logs | **Medium** | Add contract tests, circuit breakers |
| Evidence pack integrity dispute | Legal | Low | High | SHA-256 + Ed25519 signatures | **Low** | Consider external timestamping |
| GIC accrual unknown to user | Tax | Medium | Medium | "Overdue" status displayed; no $ amount | **Medium** | Implement GIC calculator (G-04) |

### D3. Update-Process Verdict

**Current state: Functional but unmeasured.**

The ATO monitor + plugin version system provides the *mechanism* for updates, but lacks:
- Formal ownership (no policy steward per tax type)
- Measured SLAs (no time-to-deploy tracking)
- Automated pipeline (no PR creation on change detection)
- Staged rollout (no canary orgs, no feature flags)
- Drill program (no tabletop exercises)

**Target SLAs:**
- Annual rate table updates: ≤ 10 business days before effective date
- Threshold/configuration updates: ≤ 5 business days
- Emergency/urgent changes: ≤ 48 hours
- ATO process changes (SBR, portal): ≤ 15 business days

**Verdict: AMBER** — Architecture supports rapid updates, but governance and measurement are absent.

---

## Legal Risks Checklist (Concise)

> **General information only. Get tailored legal advice.**

1. **Scope and engagement** — Define in T&Cs whether software-only or tax agent services; if the latter, ensure TPB registration
2. **Not-advice disclaimers** — All outputs marked "does not constitute tax, financial, or legal advice" (AI disclaimer exists; extend to BAS outputs)
3. **Professional indemnity insurance** — Sized to client exposure and data volume
4. **Liability caps** — Include in T&Cs; carve-out for wilful misconduct; proportionate liability
5. **AFSL opinion** — Obtain before any payment orchestration in production (G-21)
6. **AUSTRAC assessment** — Document partner allocation of AML/CTF responsibilities (G-22)
7. **TPB opinion** — Clarify whether AGENT role constitutes providing tax agent services (G-21)
8. **Privacy compliance** — APP-compliant privacy policy; NDB playbook tested quarterly
9. **Consumer law** — Remove unsubstantiated claims (done: "ATO-certified" → "ATO-published"); verify all marketing
10. **Record retention** — Document and enforce 5-year minimum per s 262A

---

## Appendix: SavvyWise Specialist Feedback Integration

The following SavvyWise recommendations have been mapped to gaps in this audit:

| SavvyWise Recommendation | Audit Gap | Status |
|--------------------------|-----------|--------|
| SBR M2M pipeline | G-16 | Identified as Critical |
| Payments maker-checker | G-24 | Identified as Major |
| Trust account operating procedures | G-23 | Identified as Critical |
| Per-tenant KMS keys + rotation | G-18 (extended) | Minor (application-layer encryption adequate for now) |
| Desktop/mobile sync hardening | Not in scope of this audit | Acknowledged |
| Regulator/agent export packs | Partially covered by Evidence Pack system | Minor enhancements needed |
| User messaging on due dates/deferrals | G-07, G-17 | Covered by refund retention + concession dates |

---

**Approved by:** [Pending — requires CTO and Compliance Officer signatures]
**Next Review:** May 2026 (quarterly)
