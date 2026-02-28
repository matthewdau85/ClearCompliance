# Placeholder Text & Accuracy Review Audit

> Version 1.37.0 | 2026-02-19

This document catalogues all placeholder text, demo data, hardcoded values, and content in the prototype webapp that needs professional review before going live.

---

## Priority Legend

| Priority | Meaning |
|---|---|
| P0 | **Must fix before launch** — legally risky, factually wrong, or user-facing placeholder |
| P1 | **Should fix before launch** — accuracy review needed, may confuse users |
| P2 | **Fix when convenient** — demo-only content, internal-facing, or low risk |

---

## 1. Legal Text (P0 — Solicitor Review Required)

### 1.1 Legal Disclaimer Page (`src/pages/legal/LegalPage.tsx`)

The entire page is explicitly labelled as a placeholder. Three sections contain `[PLACEHOLDER]` markers:

| Line | Text | Action Required |
|---|---|---|
| 28 | `ClearCompliance Pty Ltd (ABN XX XXX XXX XXX)` | Replace with real ABN |
| 80 | `[PLACEHOLDER — This section should be replaced with a full Privacy Policy...]` | Draft Privacy Policy (Privacy Act 1988, APPs) |
| 89 | `[PLACEHOLDER — This section should be replaced with comprehensive Terms of Use...]` | Draft Terms of Use / Terms of Service |
| 97 | `[PLACEHOLDER — Insert your business contact details]` | Insert real business contact |
| 99 | `ABN: XX XXX XXX XXX` | Replace with real ABN |

The Disclaimer, Your Responsibility, Data Sources, Limitation of Liability, and No Liability sections contain substantive legal text that appears reasonable but **must be reviewed by a solicitor** to ensure compliance with Australian Consumer Law and the Tax Agent Services Act 2009.

### 1.2 Compact Legal Disclaimer (`src/components/shared/LegalDisclaimer.tsx`)

Appears on every tax-sensitive page (BAS, Tax Calculator, Obligations, Allocations, Evidence, Ledger) and in the global footer. Key statements to verify:

| Line | Statement | Review |
|---|---|---|
| 29 | "ClearCompliance is not a registered tax agent" | Accurate — but confirm wording with solicitor |
| 60 | "not a substitute for advice from the ATO or a registered tax agent" | Accurate — standard disclaimer |
| 72-73 | "does not lodge documents with the ATO on your behalf unless you have explicitly configured..." | Verify this remains true (SBR not yet built) |
| 74 | "No liability is accepted for errors, omissions, or losses" | Solicitor should confirm this meets ACL requirements |

### 1.3 Demo Mode Banner (`src/components/shared/DemoBanner.tsx`)

| Line | Text | Action |
|---|---|---|
| 26 | "This is a prototype for demonstration purposes only. Do not use with real financial data." | Remove or change wording before production — production users WILL use real financial data |

---

## 2. Demo Organisation Data (P1 — Replace or Confirm Fictional)

### 2.1 Fake Company Names & ABNs (`src/api/demoData.ts`, `src/api/demoClient.ts`)

These are fictional companies used in demo mode. Verify none accidentally match real businesses:

| Entity | ABN | File | Note |
|---|---|---|---|
| Greenfield Consulting Pty Ltd | 51 824 753 556 | demoData.ts:2937, demoClient.ts:111 | Primary demo org |
| Northside Plumbing Services | 23 456 789 012 | demoData.ts:2881 | Agent client |
| Coastal Cafe & Catering | 98 765 432 109 | demoData.ts:2903 | Agent client |
| Summit Engineering Group | 67 890 123 456 / ACN 890 123 456 | demoData.ts:2925 | Agent client |
| ClearCompliance Demo Pty Ltd | (none) | AuthContext.tsx:131 | Default auth context name |
| Acme Corp | (none) | IntegrationsPage.tsx:693 | Sample transaction description |
| PKF Melbourne | (none) | demoData.ts:2743 | External auditor token name |

**Action**: Run all ABNs through the [ABN Lookup](https://abr.business.gov.au/) to confirm they're not real. Consider using obviously-fake ABNs (e.g. 00 000 000 000).

### 2.2 Fake People (`src/api/demoData.ts:3130+`)

| Name | Email | Role |
|---|---|---|
| Sarah Chen | admin@greenfield.com.au | OWNER |
| James Park | james@greenfield.com.au | ADMIN |
| Lisa Nguyen | lisa@greenfield.com.au | MEMBER |
| David Morrison | david@greenfield.com.au | AGENT |
| ATO Audit Officer | ato-auditor@ato.gov.au | REGULATOR_READONLY |

**Action**: The `ato-auditor@ato.gov.au` email uses a real government domain — change to something clearly fake (e.g. `auditor@demo.ato.example`). Verify `greenfield.com.au` is not a real domain. Verify names are generic enough not to identify real people.

### 2.3 Fake Financial Amounts

All demo financial data is hardcoded in `demoData.ts`. Key amounts used throughout:

- Gross wages: $125,000/quarter
- PAYGW withheld: $38,750 (~31% effective rate)
- GST collected: $4,545 / GST credits: $1,818
- Super guarantee: $14,375-$15,640
- Trust account balance: various

**Action**: These are reasonable Australian business figures but review for internal consistency. The chatbot (demoClient.ts:1434-1466) quotes these same amounts — ensure they match.

### 2.4 Fake SHA-256 Hashes (`demoData.ts:1968-2058`)

| Line | Hash | Note |
|---|---|---|
| 1968 | `sha256:2cf24dba5fb0a30e...` | Demo audit log current hash |
| 1984 | Same hash as previous hash | Demo hash chain link |
| 2045 | `sha256:c0535e4be2b79ffd...` | Second audit chain hash |

**Action**: These are real SHA-256 hashes (of the strings "hello" and "hash2" respectively). Fine for demo but they don't actually verify against the demo audit payloads. Not user-facing — P2.

---

## 3. ATO URLs (P1 — Verify All Links Still Resolve)

19 unique ATO URLs are used across LegalDisclaimer.tsx, AccountDetailModal.tsx, PeriodsPage.tsx, ObligationsPage.tsx, BasPage.tsx, and demoClient.ts. The ATO frequently restructures its website.

| URL | Used In | Context |
|---|---|---|
| `ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas` | LegalDisclaimer, BasPage | BAS guide |
| `ato.gov.au/businesses-and-organisations/hiring-and-paying-your-workers/payg-withholding` | LegalDisclaimer, AccountDetailModal | PAYGW guide |
| `ato.gov.au/businesses-and-organisations/super-for-employers` | LegalDisclaimer | Super employers |
| `ato.gov.au/tax-and-super-professionals/for-tax-professionals/your-practice/digital-service-providers` | LegalDisclaimer | DSP info |
| `ato.gov.au/tax-rates-and-codes/tax-table-for-daily-and-casual-workers` | LegalDisclaimer | Tax tables |
| `ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program` | LegalDisclaimer | Lodgment program |
| `ato.gov.au/individuals-and-families/paying-the-ato` | LegalDisclaimer (x3) | Payment options |
| `ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business` | LegalDisclaimer, PeriodsPage | Record keeping |
| `ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/overview-of-record-keeping-rules-for-business` | LegalDisclaimer | Record keeping rules |
| `ato.gov.au/calculators-and-tools/gst-bas-worksheet` | LegalDisclaimer | GST reconciliation |
| `ato.gov.au/businesses-and-organisations/super-for-employers/paying-super-contributions/how-much-super-to-pay` | LegalDisclaimer | Super rate |
| `ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst` | LegalDisclaimer, demoClient | GST registration |
| `ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay` | LegalDisclaimer | How to pay |
| `ato.gov.au/rates/general-interest-charge-(gic)-rates/` | ObligationsPage, demoClient | GIC rates |
| `ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties` | PeriodsPage, demoClient | Penalties |
| `ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties/penalties/failure-to-lodge-on-time-penalty` | demoClient | FTL penalty |
| `ato.gov.au/individuals-and-families/paying-the-ato/help-with-paying/payment-plans` | ObligationsPage, demoClient | Payment plans |
| `ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge` | demoClient | SGC |
| `ato.gov.au/businesses-and-organisations/starting-registering-or-business/starting-your-own-business/business-structures-key-tax-obligations` | AccountDetailModal | Business structures |

**Action**: Before launch, test every URL for HTTP 200. The ATO migrated URL structures in 2023-24 — some paths may have changed.

---

## 4. Tax Rates & Thresholds in UI Text (P1 — Verify Against Current FY)

These rates are hardcoded in UI text (not in the plugin rate tables, which are separately maintained):

| Rate/Threshold | Where | Claim | Verify |
|---|---|---|---|
| GST rate 10% | LegalDisclaimer.tsx:205, demoClient.ts:1437 | "current GST rate is 10%" | Correct (unchanged since 2000) |
| GST registration $75K / $150K NFP | LegalDisclaimer.tsx:205, demoData.ts:2304 | "$75,000 or more ($150,000 for non-profits)" | Correct as of FY 2025-26 |
| Super rate 11.5% | demoClient.ts:1443 | "Current rate: 11.5% (FY 2025-26)" | Correct for FY 2025-26; becomes 12% from 1 Jul 2025 |
| Tax-free threshold $18,200 | HelpPanel.tsx:424 | "the first $18,200 of annual income" | Correct as of FY 2025-26 |
| FBT rate 47% | demoClient.ts:1455 | "Current FBT rate: 47%" | Correct as of FY 2025-26 |
| FBT gross-up Type 1: 2.0802 | demoClient.ts:1455 | "Type 1: 2.0802, Type 2: 1.8868" | Correct as of FY 2025-26 |
| SGC admin fee $20/employee/quarter | LegalDisclaimer.tsx:161, demoData.ts:816 | "$20 per-employee administration fee" | Correct |
| Record keeping 5 years | LegalDisclaimer.tsx:170 | "keep records for 5 years" | Correct |

**Action**: The super rate note in demoClient says "11.5% (FY 2025-26)" but the LegalDisclaimer dynamically uses `getAtoPageContext()` with a default of 12%. Ensure consistency. All FY 2026-27 rate changes (if any) need to be reflected before the new FY.

---

## 5. Billing/Pricing Data (P1 — Set Real Prices Before Launch)

Demo billing plans in `demoClient.ts:1890-1967`:

| Plan | Monthly | Annual | Max Users | Max Clients |
|---|---|---|---|---|
| Starter | $49/mo | $490/yr | 5 | 10 |
| Professional | $99/mo | $990/yr | 25 | 100 |
| Enterprise | $249/mo | $2,490/yr | Unlimited | Unlimited |

Current demo subscription: Professional plan, ACTIVE, 4 users, 1 client.

**Action**: These are placeholder prices. Set real pricing before launch. The "Download invoice (coming soon)" button on BillingPage.tsx:618 is disabled — implement or remove.

---

## 6. AI Chatbot Demo Responses (P1 — Accuracy Review)

The demo chatbot (`demoClient.ts:1428-1467`) returns hardcoded responses for keyword-matched queries. These contain specific tax guidance:

| Topic | Key Claims | Review |
|---|---|---|
| GST | "10% broad-based consumption tax", BAS labels G1/1A/1B | Accurate |
| PAYGW | "NAT 1004 Schedule 1 coefficient tables", BAS labels W1/W2 | Accurate |
| Super | "11.5% (FY 2025-26)", quarterly due dates (28th of following month) | Correct for FY25-26, update for FY26-27 |
| BAS due dates | Q1: 28 Oct, Q2: 28 Feb, Q3: 28 Apr, Q4: 28 Aug | Correct |
| FBT | "47%", gross-up rates, "1 April to 31 March", lodge by 21 May | Correct |
| Anomaly detection | "Z-score > 2.0", "at least 3 locked periods" | Correct (matches code) |
| Evidence/audit | "SHA-256 hash chains" | Correct |
| Fallback | Quotes specific dollar amounts from demo data | Consistent with demoData.ts |

**Action**: The chatbot fallback response (line 1466) says "In production, this assistant has full access to your real-time organisation data and is powered by Claude AI for detailed, contextual answers." This should be removed or reworded — in production, the real Claude API chatbot handles responses instead.

---

## 7. ClearLearn Education Content (P2 — Subject Matter Review)

20 courses with truncated lesson content in `demoData.ts:2220-2500`:

| Course | Lessons | Content State |
|---|---|---|
| PAYGW Fundamentals | 4 lessons | Content truncated with `...` — placeholder summaries only |
| GST Compliance | 4 lessons | Content truncated with `...` — placeholder summaries only |
| Super Guarantee Essentials | 3 lessons | Content truncated with `...` — placeholder summaries only |
| Evidence Pack Management | 3 lessons | Content truncated with `...` — placeholder summaries only |
| FBT Overview | 3 lessons | Content truncated with `...` — placeholder summaries only |

Quiz questions present (2 per PAYGW, 1 per GST, 1 per Super):

| Quiz | Question | Correct Answer | Verify |
|---|---|---|---|
| PAYGW | "Which ATO schedule contains PAYGW withholding coefficients?" | NAT 1004 Schedule 1 | Correct |
| PAYGW | "Which BAS label reports total PAYGW amounts withheld?" | W4 | **Incorrect** — W2 is amounts withheld; W4 is total of W1+W2+W3. Review. |
| GST | "What does BAS label G1 represent?" | (answer not shown in truncated data) | Verify |
| Super | (question not shown) | | Verify |

**Action**: All lesson `content` fields end with `...` — these are placeholder summaries, not full educational content. Full course content needs to be written. Quiz answers need accuracy verification (the W4 answer appears wrong).

---

## 8. Help Panel Content (P1 — Accuracy Review)

Extensive contextual help in `HelpPanel.tsx` covering every page. Key definitions to verify:

| Page | Definition | Text | Review |
|---|---|---|---|
| Dashboard | AI Insights | "powered by statistical analysis and Claude AI" | Accurate |
| Periods | Auto-Sweep | "locking a period triggers automatic tax allocation" | Accurate |
| BAS | Ready to Lodge | "all fields reconcile to source entries and the period is LOCKED" | Accurate |
| Accounts | Account Types | "OPERATING, TAX_OBLIGATION, REVENUE, EXPENSE, ASSET, or LIABILITY" | Matches schema |
| Tax Calculator | TFT | "the first $18,200 of annual income is tax-free" | Correct FY25-26 |

**Action**: Full review needed. Content appears accurate but should be checked against actual app behaviour.

---

## 9. ATO Banner Educational Text (P1 — Accuracy Review)

Page-specific ATO educational banners in `LegalDisclaimer.tsx:130-229`:

| Page | Key Claims | Accuracy |
|---|---|---|
| Tax Calculator | "NAT 1004 for PAYGW, current GST rate of X%, Super Guarantee rate of Y%" | Dynamic from context — correct |
| BAS | "penalty of one penalty unit for each 28-day period" | Correct (Taxation Administration Act) |
| BAS | "GIC compounds daily" | Correct |
| Obligations | "SGC: shortfall + 10% nominal interest + $20 admin fee per employee per quarter" | Correct |
| Obligations | "SGC is not tax deductible" | Correct |
| Allocations | Same SGC text as Obligations | Correct |
| Evidence | "keep records for 5 years" | Correct |
| GST | "$75,000 or more ($150,000 for non-profits)" | Correct |
| PayTo | "Check your ATO account via the ATO Business Portal or myGov" | Correct |

**Action**: All claims appear accurate. Re-verify at FY boundary.

---

## 10. Sample/Hardcoded Transactions (P2 — Demo Only)

Fake transactions shown in the integrations preview (`IntegrationsPage.tsx:690-709`):

| Date | Description | Amount | Category |
|---|---|---|---|
| 2026-02-14 | Payroll - Acme Corp Weekly | -$8,540.00 | PAYROLL_GROSS |
| 2026-02-13 | Client Payment - Invoice #1042 | $3,300.00 | GST_COLLECTED |
| 2026-02-12 | Office Supplies - Officeworks | -$165.00 | GST_PAID |

**Action**: These are clearly demo data. "Acme Corp" and "Officeworks" are recognisable as demo/real company names. Low risk but could be genericised.

---

## 11. Email Addresses & Domains (P2)

| Email/Domain | Where | Risk |
|---|---|---|
| `admin@demo.clearcompliance.au` | demoClient.ts:176 | Safe — uses `.au` which you'd own |
| `admin@demo.clearcompliance.local` | AuthContext.tsx:124 | Safe — `.local` is reserved |
| `admin@greenfield.com.au` | demoClient.ts:261, demoData.ts:3133 | **Check if domain exists** |
| `ato-auditor@ato.gov.au` | demoData.ts:3173 | **Uses real govt domain** — change |
| `test@test.com`, `test@example.com` | Test files only | Safe — test-only |
| `test@clearcompliance.com` | test-utils.tsx:10 | Safe — test-only |
| `admin@test.com` | Test files only | Safe — test-only |
| `you@company.com` | Login/Signup placeholders | Safe — clearly example |

---

## 12. Incomplete Features (P1)

| Feature | Location | State |
|---|---|---|
| Invoice download | BillingPage.tsx:618 | Button disabled, title="Download invoice (coming soon)" |
| Transaction history | AccountDetailModal.tsx:182 | Comment: `{/* Transaction History Placeholder */}` — no content rendered |
| SBR/STP lodgment | Not built | Referenced in disclaimers and competitive docs as "Planned" |

---

## 13. TODO/FIXME Comments (P2)

| File | Line | Comment |
|---|---|---|
| EvidencePage.test.tsx | 109 | `// TODO: Read-only enforcement is implemented but test context has issues` |
| IntegrationsPage.test.tsx | 131 | `// TODO: This test passes when run manually but context provider may have issues in vitest` |

---

## 14. Regulator Token Demo Data (P2)

| Token | Name | Note |
|---|---|---|
| demo_regtoken_001 | "ATO Audit 2025" | Realistic name — fine |
| demo_regtoken_002 | "External Auditor - PKF Melbourne" | Uses a real accounting firm name (PKF). Consider genericising. |

---

## Summary Action List

| # | Action | Priority | Owner |
|---|---|---|---|
| 1 | Get solicitor to review Legal Disclaimer page (privacy policy, terms, liability) | P0 | Legal |
| 2 | Replace `ABN XX XXX XXX XXX` with real ABN on LegalPage.tsx | P0 | Business |
| 3 | Replace `[PLACEHOLDER]` sections (Privacy, Terms, Contact) | P0 | Legal |
| 4 | Change `ato-auditor@ato.gov.au` to fake email | P0 | Dev |
| 5 | Verify all 19 ATO URLs still resolve | P1 | Dev |
| 6 | Verify all demo ABNs don't match real businesses | P1 | Dev |
| 7 | Verify `greenfield.com.au` domain isn't registered | P1 | Dev |
| 8 | Set real billing prices (or remove billing page) | P1 | Business |
| 9 | Implement or remove "Download invoice (coming soon)" | P1 | Dev |
| 10 | Fix PAYGW quiz answer (W4 → W2 for "amounts withheld") | P1 | Dev |
| 11 | Update super rate references for FY 2026-27 when rates announced | P1 | Dev |
| 12 | Review DemoBanner text for production (remove "prototype" wording) | P1 | Dev |
| 13 | Remove chatbot "In production..." disclaimer from fallback response | P1 | Dev |
| 14 | Write full ClearLearn lesson content (currently truncated) | P2 | Content |
| 15 | Implement AccountDetailModal transaction history (currently placeholder comment) | P2 | Dev |
| 16 | Change "PKF Melbourne" to generic auditor name | P2 | Dev |
| 17 | Resolve TODO comments in test files | P2 | Dev |
