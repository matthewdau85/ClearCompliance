# Know Your Customer (KYC) Procedures

**ClearCompliance Pty Ltd**
**Document Classification:** Internal — Compliance
**Version:** 1.0
**Effective Date:** 28 February 2026
**Review Date:** 28 February 2027
**Owner:** Compliance Officer

---

## 1. Purpose and Scope

### 1.1 Purpose

This document establishes the Know Your Customer (KYC) procedures for ClearCompliance Pty Ltd ("ClearCompliance") in its operation of the Australian PAYG Management System (APGMS). These procedures are designed to:

- Identify and verify the identity of all customers (organisations and their authorised users) before onboarding.
- Assess and manage the money laundering and terrorism financing (ML/TF) risks associated with each customer relationship.
- Comply with the Anti-Money Laundering and Counter-Terrorism Financing Act 2006 (Cth) ("AML/CTF Act"), the Anti-Money Laundering and Counter-Terrorism Financing Rules Instrument 2007 (No. 1) ("AML/CTF Rules"), and AUSTRAC regulatory guidance.
- Maintain ongoing monitoring of customer activity to detect suspicious or unusual transactions.

### 1.2 Scope

These procedures apply to all ClearCompliance staff, contractors, and third-party service providers who interact with customer data or participate in the onboarding, verification, or monitoring of customers.

ClearCompliance operates as a fintech tax compliance platform that:

- Holds and manages tax-related funds in designated trust accounts on behalf of client organisations.
- Facilitates PayTo payment mandates for automated ATO payments.
- Processes real-time tax set-aside transactions (PAYGW, GST, Super, FBT, and other tax types).
- Integrates with accounting software (Xero, MYOB, QuickBooks), bank feeds, and the ATO portal.

Because ClearCompliance handles tax money through trust accounts and facilitates payments to the Australian Taxation Office, robust KYC procedures are essential to prevent the platform from being used for money laundering, tax evasion, or terrorism financing.

### 1.3 Regulatory Context

| Legislation / Standard | Relevance |
|---|---|
| AML/CTF Act 2006 (Cth) | Primary anti-money laundering legislation |
| AML/CTF Rules 2007 | Detailed compliance rules under the Act |
| AUSTRAC Guidance | Regulatory expectations for reporting entities |
| Privacy Act 1988 (Cth) | Constraints on collection and handling of personal information |
| Taxation Administration Act 1953 (Cth) | Tax agent and BAS agent obligations |
| Corporations Act 2001 (Cth) | Director identification requirements |

---

## 2. Customer Identification Requirements

### 2.1 Organisation Verification

Before a customer organisation can use ClearCompliance in production mode (i.e., with real funds and ATO connectivity), the following must be verified:

#### 2.1.1 Australian Business Number (ABN) Verification

- **Method:** Automated lookup via the Australian Business Register (ABR) API, which is already integrated into the ClearCompliance platform.
- **Data Retrieved:** ABN, entity name, entity type (sole trader, company, partnership, trust, etc.), GST registration status, registration date, business location (state/territory).
- **Verification Standard:** The ABN provided by the customer must match an active registration in the ABR. The entity name returned by the ABR must match (or substantially match) the name provided during signup.
- **Platform Implementation:** The Startup Wizard (Step 2: Business Identity) validates the ABN using the `validateAbn()` function, which implements the ABN check-digit algorithm. The ABR Lookup integration confirms the ABN is active and retrieves registered entity details.

#### 2.1.2 Australian Company Number (ACN) Verification

- For entities registered as companies under the Corporations Act 2001, the ACN must also be verified.
- **Method:** Automated validation via the `validateAcn()` function (check-digit algorithm) and cross-reference against ASIC records.
- **Platform Implementation:** The Startup Wizard accepts ACN input alongside ABN and validates both.

#### 2.1.3 Director Identification Number (Director ID)

- All directors of corporate customers must hold a valid Director Identification Number as required by the Corporations Act 2001 (s 1272A).
- **Verification Method:** Manual verification — directors must provide their Director ID during onboarding. Staff cross-reference against the Australian Business Registry Services (ABRS) Director ID register.
- **Timeline:** Director ID verification must be completed before the organisation transitions from prototype mode to production mode.

#### 2.1.4 Beneficial Ownership

- For all customer organisations, the ultimate beneficial owners (UBOs) must be identified. A beneficial owner is any natural person who:
  - Holds 25% or more of the ownership interest in the entity, or
  - Exercises significant management or control over the entity.
- **Information Required:** Full legal name, date of birth, residential address, and nature of ownership/control.
- **Verification Method:** Manual document review — certified copies of trust deeds (for trusts), partnership agreements (for partnerships), ASIC company extracts (for companies), or statutory declarations.

### 2.2 Individual User Verification

Each individual user who is granted access to ClearCompliance must be identified:

| User Role | Identification Required |
|---|---|
| OWNER | Full name, email, ABN association, government-issued photo ID (driver's licence or passport) |
| ADMIN | Full name, email, verified by the OWNER who invited them |
| MEMBER | Full name, email, verified by an OWNER or ADMIN |
| AGENT (Tax Agent) | Full name, email, Tax Agent Registration Number (TARN), verification via Tax Practitioners Board register |
| REGULATOR_READONLY | Full name, email, verified through institutional channels (ATO, ASIC, etc.) |

### 2.3 Enhanced Due Diligence Triggers

Enhanced due diligence (EDD) must be applied when any of the following apply:

- The customer is a politically exposed person (PEP) or is associated with a PEP.
- The customer operates in a high-risk industry (see Section 4).
- The customer is domiciled or operates in a jurisdiction identified by FATF as high-risk or non-cooperative.
- The customer's ownership structure is unusually complex or opaque.
- The customer is a trust or nominee arrangement where the underlying beneficiaries are not transparent.

---

## 3. Verification Methods

### 3.1 Automated Verification (Tier 1)

ClearCompliance employs the following automated verification mechanisms:

| Check | Method | Platform Feature |
|---|---|---|
| ABN Validation | ABN check-digit algorithm | `validateAbn()` in Startup Wizard |
| ABN Lookup | ABR API integration | ABR Lookup connector (ACCOUNTING_SOFTWARE type) |
| ACN Validation | ACN check-digit algorithm | `validateAcn()` in Startup Wizard |
| Email Verification | Email confirmation during signup | Auth module — signup flow |
| GST Registration | ABR API (GST status field) | Retrieved during ABN lookup |

### 3.2 Manual Document Review (Tier 2)

When automated checks are insufficient or when enhanced due diligence is triggered, manual document review is required:

- **Acceptable Identity Documents (individuals):**
  - Australian driver's licence (current)
  - Australian passport (current or expired within 2 years)
  - Foreign passport with valid Australian visa
  - ImmiCard
  - Proof of Age card issued by a state or territory

- **Acceptable Entity Documents (organisations):**
  - ASIC company extract (current, within 28 days)
  - Trust deed (certified copy)
  - Partnership agreement (certified copy)
  - Certificate of registration (sole trader, state/territory)
  - ABR extract showing entity details

- **Certification Requirements:** Copies must be certified by a Justice of the Peace, solicitor, notary public, or other authorised certifier under the Statutory Declarations Act 1959 (Cth).

### 3.3 Electronic Verification (Tier 3 — Future)

ClearCompliance intends to integrate with a digital identity verification service (e.g., GreenID, IDMatrix, or similar) to enable real-time electronic verification of individuals. Until this integration is operational, Tier 2 manual verification applies.

---

## 4. Risk Assessment Tiers

Each customer is assigned a risk tier at onboarding, which determines the level of due diligence, monitoring frequency, and transaction limits applied.

### 4.1 Risk Tier Definitions

| Tier | Risk Level | Criteria | Due Diligence | Monitoring Frequency |
|---|---|---|---|---|
| 1 | Low | Annual revenue under $2M; single-entity structure; standard industry; transaction volume under $500K/quarter | Standard CDD | Quarterly (automated) |
| 2 | Medium | Annual revenue $2M-$20M; multi-entity or trust structure; moderate transaction volume ($500K-$5M/quarter); industry with moderate ML/TF risk | Enhanced CDD | Monthly (automated + manual review) |
| 3 | High | Annual revenue over $20M; complex corporate structures; high-value transactions (over $5M/quarter); high-risk industry; PEP associations; adverse media | Enhanced CDD + senior management approval | Weekly (automated) + monthly manual review |

### 4.2 High-Risk Industries

The following industries require automatic assignment to Tier 2 (Medium) or Tier 3 (High) based on additional risk factors:

- Cash-intensive businesses (hospitality, retail, entertainment)
- Real estate and property development
- Financial services and money remittance
- Gambling and gaming
- Precious metals, gems, and high-value goods
- Import/export and international trade
- Not-for-profit organisations with international operations
- Professional services (lawyers, accountants) acting as intermediaries

### 4.3 Risk Reassessment

Customer risk tiers must be reassessed:

- At least annually for all customers.
- Immediately upon a trigger event (e.g., change of ownership, significant increase in transaction volume, adverse media, suspicious activity report filed).
- When the customer transitions from prototype mode to production mode in ClearCompliance.

---

## 5. Ongoing Monitoring

### 5.1 Automated Transaction Monitoring

ClearCompliance's built-in features support ongoing KYC monitoring:

| Feature | KYC Application |
|---|---|
| **Anomaly Detection** (AI module) | Z-score analysis on PAYGW rates and GST amounts across periods. Flags statistical outliers (z > 2.0) that may indicate manipulation, evasion, or data entry errors. Requires a minimum of 3 periods of historical data. |
| **Audit Log** | Immutable, append-only audit trail recording all user actions, data changes, and system events. Supports forensic investigation and regulatory reporting. 7-year retention. |
| **Alert System** | Automated alerts for compliance breaches, overdue obligations, reconciliation variances, and anomalous patterns. |
| **Reconciliation Engine** | Cross-references ingested transactions against expected tax calculations to detect discrepancies. |
| **Trust Account Monitoring** | Real-time visibility into trust account balances and fund movements. One-way deposit rule prevents unauthorised withdrawals. |

### 5.2 Transaction Thresholds

The following transaction patterns must trigger additional review:

| Pattern | Threshold | Action |
|---|---|---|
| Large single transaction | Over $50,000 | Automated flag for review |
| Unusual payment frequency | More than 3x normal frequency within a period | Automated flag |
| Significant variance from historical pattern | Z-score > 2.5 on any tax type | Anomaly alert generated |
| Multiple failed payments | 3 or more failed PayTo payments in 30 days | Account review required |
| Trust account balance anomaly | Balance diverges from expected allocation by more than 10% | Automated reconciliation alert |
| Rapid account setup and high-value transaction | Production mode activated and transaction over $100K within 7 days | Enhanced review |

### 5.3 Periodic Reviews

| Customer Tier | Review Frequency | Review Scope |
|---|---|---|
| Low (Tier 1) | Annual | ABN status, ownership confirmation, transaction volume check |
| Medium (Tier 2) | Semi-annual | Full CDD refresh, transaction pattern review, beneficial ownership update |
| High (Tier 3) | Quarterly | Full EDD, transaction forensics, adverse media screening, face-to-face or video meeting |

---

## 6. Record Keeping

### 6.1 Retention Requirements

In accordance with ATO record-keeping requirements and the AML/CTF Act:

- **Customer identification records:** Retained for a minimum of **7 years** after the end of the customer relationship.
- **Transaction records:** Retained for a minimum of **7 years** from the date the transaction was conducted.
- **Suspicious matter reports (SMRs):** Retained for a minimum of **7 years** from the date the report was made to AUSTRAC.
- **AML/CTF program records:** Retained for **7 years** from the date of last use or amendment.

### 6.2 Platform Implementation

ClearCompliance enforces record retention through:

- **Immutable Audit Logs:** The `AuditLog` model in the database is protected by Prisma middleware that blocks all update and delete operations. Records can only be created, never modified or removed.
- **Immutable Ledger Entries:** The `LedgerEntry` model is similarly protected — once a financial transaction is recorded, it cannot be altered.
- **Soft Deletion:** Customer-facing records (accounts, obligations, alerts, incidents) use soft deletion (`deletedAt` timestamp) rather than physical deletion, preserving the historical record.
- **Period Archival:** Completed periods are archived (status: `ARCHIVED`) rather than deleted, preserving the complete compliance history.
- **Evidence Packs:** Cryptographically signed evidence packs are generated for each locked period, providing a tamper-evident record of all transactions, allocations, and BAS calculations.

### 6.3 Data Sovereignty

All customer data, including KYC records, is stored within Australian data centres. Cross-border data transfer is subject to the customer's explicit consent (enforced via the AI Data Consent mechanism for AI features that may involve external API calls).

---

## 7. Suspicious Activity Reporting

### 7.1 AUSTRAC Reporting Obligations

ClearCompliance must file the following reports with AUSTRAC as required by the AML/CTF Act:

| Report Type | Trigger | Timeframe |
|---|---|---|
| Suspicious Matter Report (SMR) | Reasonable suspicion of ML/TF, tax evasion, or proceeds of crime | Within 24 hours of forming the suspicion (3 days for non-urgent) |
| Threshold Transaction Report (TTR) | Cash transaction of $10,000 or more | Within 10 business days |
| International Funds Transfer Instruction (IFTI) | International transfer of funds (if applicable) | Within 10 business days |

### 7.2 Indicators of Suspicious Activity

Staff must be alert to the following indicators:

- Customer reluctant to provide identification or provides inconsistent information.
- Transactions that have no apparent economic or lawful purpose.
- Unusual patterns of trust account funding or withdrawal requests.
- Requests to process transactions that are inconsistent with the customer's known business profile.
- Attempts to structure transactions to avoid reporting thresholds.
- Frequent changes to beneficial ownership or corporate structure.
- Multiple BAS returns filed with zero or near-zero values despite active trading.
- Anomaly detection alerts that are not satisfactorily explained by the customer.
- Requests for unusually rapid onboarding with immediate high-value transactions.

### 7.3 Reporting Process

1. **Detection:** Suspicious activity may be detected through automated monitoring (anomaly detection, reconciliation alerts), manual review, or staff observation.
2. **Escalation:** The detecting party escalates to the Compliance Officer immediately. Do not alert the customer.
3. **Assessment:** The Compliance Officer assesses the matter using available information, including ClearCompliance audit logs, transaction history, and customer records.
4. **Filing:** If suspicion is confirmed or cannot be resolved, the Compliance Officer files an SMR with AUSTRAC via the AUSTRAC Online portal.
5. **Record Keeping:** All SMR-related documentation is stored securely and retained for 7 years.
6. **Tipping Off Prohibition:** It is a criminal offence under s 123 of the AML/CTF Act to disclose to a customer that an SMR has been, is being, or will be filed. All staff must strictly comply with this prohibition.

---

## 8. AML/CTF Act 2006 Compliance

### 8.1 AML/CTF Program

ClearCompliance maintains an AML/CTF program that includes:

- **Part A:** Customer identification and verification procedures (this document).
- **Part B:** A joint AML/CTF program adopted under s 36 of the AML/CTF Act (if applicable based on designated service determination).

### 8.2 Designated Services Assessment

ClearCompliance's operations must be assessed against the table of designated services in s 6 of the AML/CTF Act. Relevant categories to consider:

- **Item 31:** Making a payment or payments of an amount or amounts of currency totalling $10,000 or more (or foreign equivalent) on behalf of another person.
- **Item 46:** Issuing, or selling, a stored value card if the maximum amount of currency that can be stored on the card is $1,000 or more (assess relevance to trust account functionality).

The determination of whether ClearCompliance provides a "designated service" should be reviewed with external legal counsel and updated as the platform's capabilities evolve, particularly around direct payment processing via PayTo.

### 8.3 Applicable Customer Identification Procedures (ACIP)

The minimum identification requirements are determined by the AML/CTF Rules based on:

- The type of designated service being provided.
- The type of customer (individual, company, trust, partnership, association, etc.).
- The customer's risk tier (standard CDD vs. enhanced CDD).

### 8.4 Correspondent Banking Relationships

If ClearCompliance establishes relationships with banks or payment providers for the purpose of trust account management or PayTo processing, appropriate due diligence on the correspondent must be conducted in accordance with Part 10.2 of the AML/CTF Act.

---

## 9. Staff Training Requirements

### 9.1 Training Program

All ClearCompliance staff must complete the following training:

| Training Module | Audience | Frequency | Duration |
|---|---|---|---|
| AML/CTF Awareness | All staff | At induction + annually | 2 hours |
| KYC Procedures (this document) | Customer-facing staff, onboarding team | At induction + annually | 1.5 hours |
| Suspicious Activity Recognition | All staff | Annually | 1 hour |
| AUSTRAC Reporting | Compliance Officer, senior management | At induction + annually | 2 hours |
| Privacy and Data Handling | All staff | At induction + annually | 1 hour |
| ClearCompliance Platform Training | Customer-facing staff | At induction + on major release | 1 hour |

### 9.2 Training Records

Records of all training completed must be maintained, including:

- Date of training.
- Name and role of the attendee.
- Subject matter covered.
- Assessment results (if applicable).
- Name of the trainer or training provider.

Training records are retained for 7 years after the staff member's departure.

### 9.3 Competency Assessment

Staff in customer-facing or compliance roles must demonstrate competency in:

- Identifying the required CDD/EDD documents for different customer types.
- Using the ClearCompliance platform to verify ABN/ACN details.
- Recognising indicators of suspicious activity.
- Escalating concerns appropriately.
- Understanding the tipping-off prohibition.

---

## 10. Escalation Procedures

### 10.1 Internal Escalation Matrix

| Issue | First Contact | Escalation | Final Authority |
|---|---|---|---|
| Customer unable to provide required ID | Onboarding team | Compliance Officer | CEO |
| Anomaly detection alert (z-score > 2.0) | System (automated) | Compliance Officer | — |
| Suspected fraudulent documentation | Detecting staff member | Compliance Officer | CEO + External counsel |
| Suspicious transaction pattern | Detecting staff / automated alert | Compliance Officer | — |
| Customer complaint about KYC process | Customer success | Compliance Officer | CEO |
| AUSTRAC inquiry or notice | Compliance Officer | CEO | External counsel |
| Law enforcement request | Compliance Officer | CEO | External counsel |
| Failure of automated verification (ABR down) | Onboarding team | IT lead | Compliance Officer (for manual fallback) |

### 10.2 Escalation Timeframes

| Severity | Response Time | Resolution Time |
|---|---|---|
| Critical (suspected ML/TF) | Immediate (within 1 hour) | SMR filed within 24 hours |
| High (EDD trigger, failed verification) | Within 4 hours | Within 2 business days |
| Medium (documentation gap, minor anomaly) | Within 1 business day | Within 5 business days |
| Low (routine review, ABR timeout) | Within 2 business days | Within 10 business days |

### 10.3 Account Suspension

ClearCompliance may suspend a customer's access to production features (real trust account operations, PayTo payments, BAS lodgement) if:

- The customer fails to provide required KYC documentation within the specified timeframe.
- Unresolved suspicious activity has been identified.
- AUSTRAC or law enforcement requests suspension.
- The customer's ABN or ACN is cancelled or deregistered.

Suspension is distinct from account closure. Suspended accounts retain access to prototype mode and historical data but cannot process real transactions.

---

## 11. ClearCompliance Platform Features Supporting KYC

The following platform capabilities directly support KYC compliance:

| Feature | Location in Platform | KYC Use |
|---|---|---|
| ABN Validation | Startup Wizard (Step 2) | Verify customer's ABN at onboarding |
| ACN Validation | Startup Wizard (Step 2) | Verify company registration |
| ABR Lookup | Integrations Page | Retrieve and confirm entity details from the Australian Business Register |
| Audit Log | Audit Page (`/audit`) | Immutable record of all system actions for forensic review |
| Anomaly Detection | AI Insights Page (`/ai`, Anomalies tab) | Automated statistical detection of unusual tax patterns |
| Alert System | Alerts Page (`/alerts`) | Compliance alerts including overdue obligations and reconciliation issues |
| Trust Account Monitoring | Trust Accounts Page (`/trust`) | Real-time visibility into tax fund balances and movements |
| Reconciliation Engine | Reconciliation Page (`/reconciliation`) | Cross-reference tax calculations against actual allocations |
| Evidence Packs | Evidence Page (`/evidence`) | Cryptographically signed, tamper-evident compliance records |
| Regulator Portal | Regulator Portal (`/regulator`) | Read-only access for ATO and ASIC auditors |
| Team Management | Team Page (`/team`) | Role-based access control (OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY) |
| PayTo Payments | PayTo Page (`/payto`) | Monitored payment mandates and payment history with full audit trail |

---

## 12. Definitions

| Term | Definition |
|---|---|
| **ABN** | Australian Business Number, a unique 11-digit identifier for businesses. |
| **ABR** | Australian Business Register, the public register of ABNs. |
| **ACN** | Australian Company Number, a 9-digit identifier for companies registered with ASIC. |
| **AML/CTF** | Anti-Money Laundering and Counter-Terrorism Financing. |
| **AUSTRAC** | Australian Transaction Reports and Analysis Centre, the regulator responsible for AML/CTF compliance. |
| **CDD** | Customer Due Diligence, the standard level of identity verification. |
| **EDD** | Enhanced Due Diligence, a higher level of verification applied to higher-risk customers. |
| **KYC** | Know Your Customer, the process of verifying the identity and assessing the risk of customers. |
| **ML/TF** | Money Laundering and Terrorism Financing. |
| **PEP** | Politically Exposed Person, a person who holds or has held a prominent public function. |
| **SMR** | Suspicious Matter Report, a report filed with AUSTRAC. |
| **TTR** | Threshold Transaction Report, a report filed for transactions of $10,000 or more. |
| **UBO** | Ultimate Beneficial Owner, the natural person(s) who ultimately own or control an entity. |

---

## 13. Document Control

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 28 February 2026 | Compliance Officer | Initial release |

**Next Review Date:** 28 February 2027

This document must be reviewed and updated at least annually, or whenever there are material changes to ClearCompliance's products, services, customer base, or the regulatory environment.

---

*This document is an internal compliance procedure for ClearCompliance Pty Ltd. It does not constitute legal advice. ClearCompliance engages external legal counsel to review its AML/CTF program and KYC procedures on an annual basis.*
