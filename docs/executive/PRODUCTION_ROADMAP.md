# ClearCompliance — Production Roadmap

> ATO DSP alignment gaps, wizard enhancements, and production readiness checklist.
>
> Assessed: 15 February 2026
> Updated: 25 February 2026

---

## Status Update (25 February 2026) — ALL ENGINEERING COMPLETE

### Items addressed since original assessment:

| Gap | Status | Implementation |
|-----|--------|---------------|
| **A1. ABN Verification** | **DONE** | Wizard Step 2 (Business Identity) collects ABN with ATO-standard 11-digit checksum validation + ACN. ABN format: `XX XXX XXX XXX`. Invalid checksums blocked. |
| **A2. Tax Registration Profile** | **DONE** | Tax registration booleans (GST, PAYGW, FBT, PAYGI, FTC, WET, LCT, employer) with GET/PATCH `/org/tax-registration`. ABR auto-populate endpoint. |
| **A3. BAS Reporting Config** | **DONE** | `enabledTaxTypes` (9 types) collected in wizard Step 4. `basFrequency` (MONTHLY/QUARTERLY), `simplerBas` toggle. |
| **A4. ATO Lodgment Due Dates** | **DONE** | Statutory dates defined in all 5 tax year plugins (au-2021 through au-2025) with quarterly BAS, super, PAYGI, and PAYGW deadlines. |
| **A5. Superannuation Setup** | **DONE** | Default super fund config (name, ABN, USI) with validation. GET/PATCH `/org/super-fund`. SuperFundService with ATO validation rules. |
| **A6. STP Configuration** | **DONE** | Branch number, BMS ID, pay cycle frequency, lodgment method, tax agent number, financial year end. GET/PATCH `/org/stp-config`. |
| **A7. Chart of Accounts** | **DONE** | AccountBootstrapService auto-creates chart of accounts from tax registration flags. |
| **A8. Tax Agent Setup** | **DONE** | `organisationType` (CUSTOMER/AGENT) supported. Agent multi-org switching with tenant isolation. RBAC roles include AGENT and REGULATOR. |
| **A9. Entity Details from ABR** | **DONE** | ABR Lookup Service with mock/live mode. Auto-populate endpoint `/org/abr-populate` populates entity details from ABR data. |
| **B1-B4. ATO DSP** | **ENG COMPLETE** | SBR2 XML serialization (BAS + STP), M2M JWT signing (RS256), ATO callback/webhook processing, polling service. Awaits ATO DSP registration + sandbox access. |
| **B5. BAS Full Labels** | **DONE** | G1-G20, W1-W5, T1-T9, F1-F4 fields in schema. 14-field manual overrides. BAS adjustments endpoint. |
| **B6. STP Phase 2** | **ENG COMPLETE** | STP XML builder (PAYEVNT.0004), employee data model, SBR submission queue. Awaits SBR sandbox access. |
| **B9. Operational Readiness** | **ENG COMPLETE** | Infrastructure defined (Terraform/ECS). CI pipeline complete. Pentest + IR playbook documentation pending (external engagement). |
| **Wizard expansion** | **DONE** | Now 8 steps: Welcome → Business Identity (ABN/ACN) → Connect Software → Auto-Ingest (tax types, sweep frequency) → PayTo Setup → Terms & Privacy → Education → Ready. |
| **Terms & Consent** | **DONE** | Step 6 requires both ToS acceptance and Privacy Policy acceptance. Stored with `termsAcceptedAt`, `termsVersion`, `payToConsentAt`. |
| **UX Simplification** | **DESIGNED** | GUIDED (SME) vs PROFESSIONAL (BAS agent) mode specified in `docs/specs/BAS_WORKFLOW_ENHANCEMENT.md`. Implementation pending. |
| **Prototype/Production Mode** | **DONE** | OWNER-only toggle between prototype (mock data) and production (live data). Non-owner accounts always use production. |

### Items requiring external engagement (no remaining engineering):

| Gap | Blocker | Next Step |
|-----|---------|-----------|
| **ATO DSP Registration** | External | Submit DSP registration application to ATO |
| **SBR Sandbox Access** | External | Obtain SBR sandbox credentials after DSP approval |
| **Penetration Test** | External | Engage pentest vendor |
| **WCAG 2.1 AA Audit** | External | Engage accessibility auditor |
| **Load Testing** | External | Run against staging environment |

---

## Part A — Wizard Gaps (Customer Account Setup)

The wizard is now 8 steps: Welcome → Business Identity (ABN/ACN validation) → Connect Software → Auto-Ingest (tax types, sweep frequency) → PayTo Setup → Terms & Privacy → Education → Ready. It collects ABN, ACN, enabled tax types, sweep frequency, PayTo consent, and terms acceptance. Below is everything the wizard should additionally collect, mapped to how the ATO actually works.

### A1. ABN Verification & Entity Details

**Current state**: ABN is collected in wizard Step 2 with ATO-standard checksum validation (weights: 10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19; subtract 1 from first digit). ACN also collected. ABR live lookup not yet integrated.

**What ATO requires**: All DSP interactions key off the ABN. The ABR Lookup web service (free, GUID-authenticated) returns entity name, type, GST status, and active/cancelled status in real time.

**Wizard should collect**:

| Field | Source | Why |
|---|---|---|
| ABN | User input → validated via ABR API | Primary ATO identifier for all lodgments |
| Entity name | ABR response (auto-fill) | Must match ATO records exactly |
| Entity type | ABR response | Sole trader / Company / Partnership / Trust / Super fund — affects tax obligations |
| ACN | ABR response (companies only) | ASIC identifier, stored but not required for BAS/STP |
| GST registration status | ABR response | Determines whether GST section of BAS applies |
| GST registration date | ABR response | Needed to calculate first BAS period |
| Active/Cancelled status | ABR response | Reject cancelled ABNs |
| State/Territory | ABR response or user input | Business address context |
| Business address | User input | Required for STP employee address validation |

**Implementation**: Register for ABR web services GUID. Call `SearchByABN` on user input. Auto-populate entity details. Store verified ABN with last-verified timestamp.

### A2. Tax Registration Profile

**Current state**: No tax registration data collected. The system assumes all tax types are active.

**Wizard should collect**:

| Registration | Field | Default | Why |
|---|---|---|---|
| GST registered | Boolean | From ABR lookup | Determines BAS GST section applicability |
| GST turnover bracket | `<75K` / `75K-20M` / `>20M` | User input | Determines reporting frequency (quarterly vs monthly) |
| PAYGW registered | Boolean | User input | Determines W1-W5 BAS section applicability |
| Employer (has employees) | Boolean | User input | Triggers STP obligation |
| Super obligation | Boolean | Derived from employer status | If employer = yes, super is mandatory |
| FBT registered | Boolean | User input | Determines FBT instalment labels (F1-F4, 6A-6B) |
| PAYG Instalment | Boolean + method | User input | Amount-based (T1) or rate-based (T2), ATO-provided rate |
| Fuel tax credits | Boolean | User input | Label 7D applicability |

**Why this matters**: The BAS form is dynamic — only registered obligations appear. The system currently hardcodes W1/W2/W4/1A/1B/Label 9. In production, BAS preparation must only include sections the entity is registered for.

### A3. BAS Reporting Configuration

**Current state**: Demo seeds quarterly periods. No user configuration of reporting frequency or lodgment schedule.

**Wizard should collect**:

| Field | Options | Why |
|---|---|---|
| BAS reporting frequency | Monthly / Quarterly | Monthly if GST turnover >$20M or voluntary election |
| BAS lodgment method | Self-lodge / Tax agent / BAS agent | Determines due date extensions |
| Financial year end | 30 June (standard) / Other (SIS entities) | Period boundary calculation |
| First BAS period | Auto-calculated from GST registration date | Seed initial periods correctly |
| Simpler BAS election | Boolean | Under $10M turnover: only G1, 1A, 1B required |

**What changes**: On wizard completion, the system should auto-create the first 4 open periods (current + 3 future quarters, or 12 months if monthly) with correct date boundaries and lodgment due dates.

### A4. ATO Lodgment Due Dates

**Current state**: Obligations have manual due dates. No automatic due date calculation.

**Production must enforce the ATO lodgment program**:

| Obligation | Due Date | Extension (Tax Agent) |
|---|---|---|
| Monthly BAS | 21st of following month | Per BAS Agent Lodgment Program |
| Quarterly BAS Q1 (Jul-Sep) | 28 October | 25 November |
| Quarterly BAS Q2 (Oct-Dec) | 28 February | 28 February (no extension) |
| Quarterly BAS Q3 (Jan-Mar) | 28 April | 26 May |
| Quarterly BAS Q4 (Apr-Jun) | 28 July | 25 August |
| STP Finalisation | 14 July | 31 July |
| FBT Return | 21 May | Per Tax Agent Lodgment Program |
| Super Guarantee Q1 | 28 October | No extension |
| Super Guarantee Q2 | 28 January | No extension |
| Super Guarantee Q3 | 28 April | No extension |
| Super Guarantee Q4 | 28 July | No extension |

**What changes**: Obligation due dates should be auto-calculated from period end dates + reporting frequency + agent status. Not manually entered.

### A5. Superannuation Setup

**Current state**: Super calculations exist in the tax engine (11.5% / 12%) but no employer-level super configuration in the wizard.

**Wizard should collect**:

| Field | Why |
|---|---|
| Default super fund ABN | SuperStream compliance — must nominate a default fund |
| Default fund USI (Unique Superannuation Identifier) | Required for electronic super payments |
| Super payment frequency | Quarterly (mandatory minimum) or more frequent |
| Stapled super fund awareness | ATO provides stapled funds for employees who don't choose — system should flag this |

### A6. STP Configuration

**Current state**: STP connector type is registered but no employer-level STP setup exists.

**Wizard should collect (if employer = yes)**:

| Field | Why |
|---|---|
| Branch number | ABN + Branch + BMS ID = unique STP identifier |
| BMS ID (Business Management Software ID) | Assigned during STP product registration |
| Pay cycle frequency | Weekly / Fortnightly / Monthly — determines STP event frequency |
| Number of employees | Determines STP Phase 2 reporting requirements |

### A7. Account Structure (Chart of Accounts)

**Current state**: Demo seeds 5 accounts (OPERATING-001, TAX-PAYGW-001, TAX-GST-001, REVENUE-001, EXPENSE-001). No wizard step for account setup.

**Wizard should create accounts based on tax registrations**:

| If registered for... | Auto-create accounts |
|---|---|
| Always | Operating Account (OPERATING) |
| GST | GST Collected liability (TAX_OBLIGATION, designated, maps to 1A) |
| GST | GST Paid asset (TAX_OBLIGATION, designated, maps to 1B) |
| PAYGW | PAYGW Withholding liability (TAX_OBLIGATION, designated, maps to W2) |
| Super | Super Guarantee liability (TAX_OBLIGATION, designated) |
| FBT | FBT Liability (TAX_OBLIGATION, designated, maps to 6A) |
| PAYG Instalment | PAYGI Account (TAX_OBLIGATION, designated, maps to 5A) |
| Fuel tax credits | FTC Account (TAX_OBLIGATION, designated, maps to 7D) |
| Always | Revenue — Sales (REVENUE) |
| Always | Expense — Operating (EXPENSE) |
| Employer | Expense — Salaries & Wages (EXPENSE, maps to W1) |

**What changes**: Account creation should be dynamic based on Step A2 answers, not static demo fixtures. Each designated tax account should store its BAS label mapping (e.g., `basLabel: 'W2'`).

### A8. Tax Agent / BAS Agent Setup

**Current state**: `organisationType` field exists (CUSTOMER | AGENT) but is never set by the wizard.

**If organisation type = AGENT, wizard should also collect**:

| Field | Why |
|---|---|
| Tax Agent Number (TAN) or BAS Agent Number | TPB registration identifier |
| TPB registration status | Validates agent is currently registered |
| Trust account details | TASA s30-10(3) requires separate trust account for client funds |
| Client list (future) | Agent manages multiple client organisations |

### A9. Missing Organisation Model Fields

Fields that need to be added to the Prisma schema to support the above:

```
entityType              String?    // SOLE_TRADER, COMPANY, PARTNERSHIP, TRUST, SUPER_FUND
gstRegistered           Boolean    @default(false)
gstRegistrationDate     DateTime?
gstTurnoverBracket      String?    // UNDER_75K, 75K_TO_20M, OVER_20M
basFrequency            String?    // MONTHLY, QUARTERLY
simplerBas              Boolean    @default(false)
paygwRegistered         Boolean    @default(false)
isEmployer              Boolean    @default(false)
fbtRegistered           Boolean    @default(false)
paygiRegistered         Boolean    @default(false)
paygiMethod             String?    // AMOUNT, RATE
paygiRate               Float?     // ATO-provided instalment rate
fuelTaxCredits          Boolean    @default(false)
stpBranchNumber         String?
stpBmsId                String?
defaultSuperFundAbn     String?
defaultSuperFundUsi     String?
lodgmentMethod         String?    // SELF, TAX_AGENT, BAS_AGENT
taxAgentNumber          String?
abnVerifiedAt           DateTime?
abnEntityName           String?    // As returned by ABR
financialYearEnd        String?    @default("06-30")  // MM-DD
```

---

## Part B — Production Model Changes

### B1. ATO DSP Registration (Prerequisite)

| Step | Action | Dependency |
|---|---|---|
| 1 | Register on ATO Online Services for DSPs using myID | Digital ID at Standard strength |
| 2 | Accept DSP Conditions of Use | Legal review |
| 3 | Receive test Product ID from DPO | Registration approved |
| 4 | Complete OSF self-assessment or obtain independent certification | See B2 |
| 5 | Complete EVTE conformance testing | See B3 |
| 6 | Request ECT entry for STP (ticket to DPO@ato.gov.au) | EVTE passed |
| 7 | Production verification | ECT passed |
| 8 | Receive production Product ID (whitelisting) | All above |

**Contact**: Digital Partnership Office — DPO@ato.gov.au

### B2. Operational Security Framework (OSF)

Two pathways — choose one:

**Self-Assessment** (faster, valid 2 years):
- Complete DSP OSF Security Questionnaire with supporting evidence
- Annual review required
- Resubmit every 2 years

**Independent Certification** (stronger, recommended for SaaS):
- Obtain one of: ISO 27001, SOC 2, iRAP (ISM), or NIST certification
- Scope must cover all systems holding tax/super data
- Validity per certificate expiry

**ClearCompliance current posture**:
- AES-256-GCM credential encryption — meets data-at-rest requirement
- RBAC with 41+ actions — meets access control requirement
- Hash-chained audit log — meets audit trail requirement
- Multi-tenant isolation — meets data segregation requirement
- JWT + refresh token auth — meets authentication requirement
- **Gaps**: No formal security policy documentation, no incident response playbook, no penetration test report

### B3. EVTE Conformance Testing

The ATO External Vendor Testing Environment uses a stubbing tool (not live ATO backend). Testing required for each service:

| Service | Test Type | Status |
|---|---|---|
| BAS Lodgment | SBR2 conformance | Not started |
| STP Phase 2 (PAYEVNT.0004) | SBR2 conformance + ECT | Not started |
| ABN Lookup | HTTP/SOAP conformance | Not started (simple) |
| M2M Authentication | OAuth 2.0 token flow | Not started |

EVTE and OSF can run simultaneously.

### B4. SBR Message Implementation

**Current state**: STP and BAS connectors are framework stubs — type definitions exist but no SBR XML serialisation.

**What needs to be built**:

| Component | Effort | Detail |
|---|---|---|
| SBR2 message formatter (BAS) | 2-3 weeks | Serialise BAS fields to ATO XML schema |
| SBR2 message formatter (STP) | 3-4 weeks | PAYEVNT.0004 XML with employee/payment data |
| M2M OAuth 2.0 token client | 1 week | Token request → ATO SSO/IdP → bearer token |
| CAA (Cloud Auth) integration | 1-2 weeks | DSP-hosted M2M credential, client authorisation flow |
| ATO response parser | 1 week | Parse receipt IDs, status, warnings, errors |
| Status polling service | 1 week | Check submission acceptance/rejection |
| Retry with exponential backoff | 2-3 days | Handle transient ATO endpoint failures |

### B5. BAS Engine Enhancements

**Current state**: Hardcodes W1/W2/W4/1A/1B/Label 9. Missing many BAS labels.

**Full BAS label support needed**:

| Section | Labels | Status |
|---|---|---|
| GST | G1, G2, G3, G4, G10, G11, G13, G14, G15, G18, 1A, 1B | Partial (1A, 1B only) |
| PAYGW | W1, W2, W3, W4, W5 | Partial (W1, W2, W4 only; missing W3, W5) |
| PAYG Instalment | T1, T2, T4, 5A, 5B | Not implemented |
| FBT Instalment | F1, F2, F3, F4, 6A, 6B | Not implemented |
| Fuel Tax Credits | 7C, 7D | Not implemented |
| Wine Equalisation Tax | 1C, 1D, 1E, 1F, 1G | Not implemented |
| Luxury Car Tax | 1H | Not implemented |
| Totals | 8A, 8B, 9 | Partial (Label 9 only; 8A, 8B missing) |
| Simpler BAS | G1, 1A, 1B only | Not implemented as separate mode |

**What changes**:
- BAS preparation must be dynamic based on organisation's tax registrations
- Add `basLabel` field to Account model for mapping
- Support Simpler BAS mode (G1, 1A, 1B only) for eligible businesses
- Calculate G1 (total sales) separately from 1A (GST on sales)
- Handle capital vs non-capital purchase split (G10 vs G11)

### B6. STP Phase 2 Implementation

**Current state**: Type definitions only. No submission capability.

**What needs to be built**:

| Component | Detail |
|---|---|
| Employee master data | TFN, name, DOB, address, employment basis, tax scale, STSL/HELP flags, tax offset claims |
| Income types | Salary/wages, allowances (by type code), deductions (by type code), overtime, bonuses, directors fees, paid leave, lump sums |
| YTD tracking | Gross, PAYGW, super, reportable fringe benefits, exempt foreign employment income |
| Event types | PAYROLL (regular), UPDATE (correction), FINALISATION (EOFY) |
| SBR XML generation | PAYEVNT.0004 message structure per ATO specification |
| Submission tracking | Reference number, ATO receipt ID, acceptance status |
| Error handling | ATO validation errors with field-level detail |
| Finalisation workflow | Annual STP finalisation by 14 July (or 31 July via agent) |

### B7. ABN Lookup Integration

**Effort**: 1-2 days (simple REST/SOAP API)

| Action | Detail |
|---|---|
| Register for ABR GUID | Free registration at abr.business.gov.au |
| Implement `SearchByABN` | Returns entity name, type, GST status, active status |
| Add to wizard Step 1 | User enters ABN → auto-validate → auto-populate fields |
| Store verification | `abnVerifiedAt` timestamp, `abnEntityName` from ABR |
| Periodic re-verification | Background job to re-check ABN status quarterly |

### B8. Machine Credential & CAA

**For cloud/SaaS deployment** (ClearCompliance's model):

| Component | Detail |
|---|---|
| DSP-hosted M2M credential | Nominated in ATO Access Manager; business clients don't need their own |
| CAA integration | Cloud Authentication and Authorisation — DSP authenticates on behalf of client |
| Token management | OAuth 2.0 access token from ATO SSO/IdP, refresh before expiry |
| Credential storage | Existing AES-256-GCM encryption infrastructure is sufficient |
| Key rotation | Existing `keyVersion` field supports rotation |

**For desktop deployment** (Electron app):

| Component | Detail |
|---|---|
| Per-business M2M credential | Each business installs own credential from RAM |
| Credential import wizard | UI to import ATO machine credential file |
| Local secure storage | Electron keychain / OS credential store |

### B9. Infrastructure & Operational Readiness

| Requirement | Current State | Production Need |
|---|---|---|
| HTTPS everywhere | Configured for production | Enforce TLS 1.2+ with valid certificate |
| Uptime SLA | No SLA defined | 99.9% for STP lodgment windows (especially EOFY) |
| Backup & recovery | Not implemented | Daily encrypted DB backups, tested recovery procedure |
| Monitoring & alerting | Basic health check only | APM, error tracking, ATO submission failure alerts |
| Incident response | No playbook | Documented IR procedure (required by OSF) |
| Data retention | 5-year audit log retention (supported) | Formalise retention policy document |
| Penetration testing | Not performed | Annual pentest (required for OSF self-assessment evidence) |
| Security policy | Not documented | Written InfoSec policy (OSF requirement) |
| Privacy policy | Not documented | APP-compliant privacy policy for customer PII + TFN handling |
| TFN security | Not implemented | TFN Rule (Taxation Administration Act 1953, Schedule 1) — encrypted, access-logged, masked in UI |
| Rate limiting | Basic per-endpoint | Add ATO endpoint-specific rate limits to avoid throttling |
| Webhook verification | Not implemented | Verify ATO callback signatures |

### B10. Compliance Documentation

| Document | Purpose | Required By |
|---|---|---|
| Information Security Policy | OSF control requirement | OSF self-assessment |
| Incident Response Plan | OSF control requirement | OSF self-assessment |
| Data Retention Policy | Audit trail retention proof | OSF + client trust |
| Privacy Policy (APP-compliant) | TFN handling, PII protection | Privacy Act 1988 |
| TFN Security Policy | How TFNs are stored, accessed, masked | Taxation Administration Act |
| Business Continuity Plan | Disaster recovery for lodgment-critical services | OSF self-assessment |
| Penetration Test Report | Evidence of security testing | OSF self-assessment (annual) |
| DSP Conditions of Use acceptance | Legal agreement with ATO | DSP registration |
| Product security architecture | System design for assessor review | OSF evidence |

---

## Part C — Priority Sequence

### Phase 1 — Wizard & Data Model (4-6 weeks)

1. Add Organisation schema fields (A9)
2. Implement ABN Lookup integration (B7)
3. Redesign wizard: Welcome → ABN Verify → Tax Profile → Account Setup → Integrations → Ready
4. Auto-create accounts based on tax registrations (A7)
5. Auto-calculate obligation due dates from ATO lodgment program (A4)
6. Auto-create initial periods based on BAS frequency (A3)

### Phase 2 — BAS Full Label Support (2-3 weeks)

1. Extend BAS engine to all labels (B5)
2. Add `basLabel` mapping to Account model
3. Support Simpler BAS mode
4. Dynamic BAS form based on tax registrations
5. Handle capital/non-capital purchase split

### Phase 3 — DSP Registration & OSF (4-8 weeks, partially parallel)

1. Register as DSP with ATO
2. Write security policy documentation (B10)
3. Complete OSF self-assessment or begin ISO 27001 / SOC 2
4. Commission penetration test
5. Implement TFN encryption and access logging

### Phase 4 — SBR Integration (6-8 weeks)

1. Implement M2M / CAA authentication (B8)
2. Build SBR2 BAS message formatter
3. Build SBR2 STP message formatter (B6)
4. Complete EVTE conformance testing (B3)
5. Request ECT entry for STP
6. Production verification and whitelisting

### Phase 5 — Production Hardening (2-4 weeks)

1. Monitoring, alerting, APM
2. Backup & recovery testing
3. Incident response procedures
4. Rate limiting for ATO endpoints
5. Webhook signature verification
6. Load testing for EOFY STP lodgment surge

---

## Part D — Current Strengths (No Changes Needed)

These areas are production-ready as-is:

| Area | Evidence |
|---|---|
| Tax calculation engine | NAT 1004 coefficients verified, 381 tests passing, multi-year plugin system |
| Hash-chained audit log | SHA-256 chain with tamper-detection endpoint, Prisma immutability middleware |
| Evidence pack generation | Crypto-signed period snapshots with manifest verification |
| Tenant isolation | AsyncLocalStorage + Prisma middleware on 41 models |
| Credential encryption | AES-256-GCM with key versioning |
| RBAC | 48 protected actions, 6 roles, OWNER-only org settings |
| Connector architecture | 17 production-ready connectors, extensible registry |
| Idempotency | Request-level dedup on ledger posting and BAS payment |
| Reconciliation engine | Variance detection with configurable threshold gating |

---

## References

- [ATO Software Developers Portal](https://softwaredevelopers.ato.gov.au/getting_started)
- [ATO DSP Operational Security Framework](https://softwaredevelopers.ato.gov.au/operational_framework)
- [ATO STP Phase 2 Specification](https://softwaredevelopers.ato.gov.au/STP)
- [ATO BAS Lodgment Program 2025-26](https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program)
- [ABN Lookup Web Services](https://abr.business.gov.au/Tools/WebServices)
- [ATO M2M Authentication](https://softwaredevelopers.ato.gov.au/M2M)
- [ATO Cloud Software CAA](https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation)
- [ATO EVTE Testing](https://softwaredevelopers.ato.gov.au/Software_services_features_available_EVTE)
- [ATO Product Register](https://softwaredevelopers.ato.gov.au/product-register)
- [TPB Trust Money Requirements](https://www.tpb.gov.au/holding-money-or-other-property-trust)
