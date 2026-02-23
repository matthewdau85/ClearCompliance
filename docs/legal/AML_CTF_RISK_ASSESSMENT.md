# Anti-Money Laundering / Counter-Terrorism Financing — Risk Assessment

**Document ID:** AML-001
**Version:** 1.0
**Classification:** Internal — Legal Review Required
**Owner:** Legal Counsel / Compliance Lead
**Assessment Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document assesses ClearCompliance Pty Ltd's obligations under the Anti-Money Laundering and Counter-Terrorism Financing Act 2006 (Cth) ("AML/CTF Act") and the Anti-Money Laundering and Counter-Terrorism Financing Rules Instrument 2007 (No. 1) ("AML/CTF Rules"). It determines whether ClearCompliance is a "reporting entity" providing "designated services" and documents the risk assessment required under Part 2 of the AML/CTF Rules.

**Key question:** Does ClearCompliance provide "designated services" that trigger AML/CTF Act reporting obligations?

---

## 2. Legislative Framework

### 2.1 Key Definitions

| Term | Reference | Definition Summary |
|------|-----------|-------------------|
| Reporting entity | s5 AML/CTF Act | A person who provides a designated service |
| Designated service | s6, Tables 1-4 of s6 | Services including financial services, bullion dealing, gambling services, and remittance services |
| Applicable customer identification procedure (ACIP) | Part 2 AML/CTF Rules | Know Your Customer (KYC) requirements for reporting entities |
| Suspicious matter reporting | s41 | Obligation to report suspicious matters to AUSTRAC |
| Threshold transaction reporting | s43 | Obligation to report cash transactions of $10,000 or more |

### 2.2 Designated Services (s6 Tables)

The AML/CTF Act applies to entities providing "designated services" listed in four tables:

| Table | Services | Relevance to ClearCompliance |
|-------|----------|------------------------------|
| **Table 1** | Financial services (deposit-taking, lending, financial product dealing, remittance) | Potentially relevant — payment facilitation features |
| **Table 2** | Bullion dealing | Not applicable |
| **Table 3** | Gambling services | Not applicable |
| **Table 4** | Prescribed services (digital currency exchanges, etc.) | Not applicable |

### 2.3 Table 1 Analysis — Financial Services

| Item | Service | ClearCompliance Position |
|------|---------|------------------------|
| 1 | Opening/operating an account | **No** — ClearCompliance does not hold funds or operate accounts. Trust accounts are held at ADIs. |
| 2 | Accepting money on deposit | **No** — ClearCompliance does not accept deposits. |
| 3 | Making a loan | **No** — Not applicable. |
| 4 | Issuing a debit/credit card | **No** — Not applicable. |
| 5 | Issuing/selling a security | **No** — Not applicable (CSF raise is via licensed intermediary). |
| 31 | Remittance (money transfer) | **Requires analysis** — See Section 3. |
| 32 | Operating a facility for transmitting funds | **Requires analysis** — See Section 3. |

---

## 3. Detailed Analysis: Payment Features

### 3.1 Payment Facilitation Architecture

ClearCompliance's payment features operate as follows:

| Component | Function | Who Holds Funds |
|-----------|----------|-----------------|
| PayTo agreements | Initiates PayTo mandates via NPP PayTo framework | User's ADI (bank) |
| Outbound payments | Triggers payment to ATO via PayTo/BPAY/NPP/EFT | User's ADI (bank) |
| Trust account recording | Records trust account balances held at user's ADI | User's ADI (bank) |
| Trust holds | Records 72-hour holds on trust account funds | User's ADI (bank) |

**Critical distinction:** ClearCompliance **does not hold, transmit, or control funds** at any point. All payment operations are instructions sent to the user's own banking infrastructure (ADI). The funds flow directly from the user's bank account to the ATO.

### 3.2 Remittance Analysis (Table 1, Items 31-32)

A "remittance arrangement" under the AML/CTF Act means an arrangement for the transfer of money or property under which an entity accepts money from one person and makes money available to another.

| Criterion | ClearCompliance Position |
|-----------|------------------------|
| Accepts money from a person | **No** — ClearCompliance never receives, holds, or has control over customer funds |
| Makes money available to another person | **No** — Payments are executed by the customer's ADI, not by ClearCompliance |
| Acts as intermediary for funds | **No** — ClearCompliance sends payment instructions to banking APIs; funds flow bank-to-ATO |

**Conclusion:** ClearCompliance is NOT providing a remittance service. It is a payment instruction originator, analogous to accounting software that generates ABA files or BPAY payment files. The user's ADI is the entity executing the funds transfer.

### 3.3 Comparison with AML/CTF-Regulated Entities

| Entity Type | AML/CTF Status | Key Difference from ClearCompliance |
|-------------|---------------|-------------------------------------|
| Banks (ADIs) | Reporting entity | Hold and transfer funds |
| Payment processors (e.g., Stripe) | Reporting entity | Accept and settle funds |
| Remittance providers | Reporting entity | Accept money from payer, deliver to payee |
| Accounting software (e.g., Xero) | NOT reporting entity | Generate payment files; do not handle funds |
| **ClearCompliance** | **NOT reporting entity** | **Generates payment instructions; does not handle funds** |

---

## 4. Risk Assessment

### 4.1 ML/TF Risk Factors

Even though ClearCompliance is not a reporting entity, the following ML/TF risk factors are assessed for completeness:

| Risk Factor | Inherent Risk | Mitigating Controls | Residual Risk |
|-------------|--------------|---------------------|---------------|
| Platform used to prepare fraudulent BAS returns | Medium | Audit trail immutability, evidence pack cryptographic signing, reconciliation checks | Low |
| Platform used to launder money through fictitious GST claims | Medium | Ledger entries tied to source systems (connectors), anomaly detection (Z-score), reconciliation against bank feeds | Low |
| Payment features used for money laundering | Low | Payments only to ATO (not arbitrary payees), trust account at user's ADI, PayTo mandates require bank approval | Very Low |
| Fictitious employee records for PAYGW fraud | Medium | Data imported from connected payroll systems, not manually created; reconciliation against STP data | Low |

### 4.2 Product-Level Risk Classification

| Feature | ML/TF Risk | Controls |
|---------|-----------|----------|
| Tax calculations | Very Low | Deterministic computations; no discretion |
| BAS preparation | Low | User review required; reconciliation checks |
| Payment facilitation | Low | ATO-only payee; bank-level controls apply |
| AI features | Very Low | No fund movement; informational only |
| Education module | None | No financial transactions |

---

## 5. Controls (Voluntary, Non-Obligatory)

Although ClearCompliance is not subject to AML/CTF Act obligations, the following controls are implemented as good practice:

### 5.1 Data Integrity Controls

| Control | Implementation | Purpose |
|---------|---------------|---------|
| Ledger immutability | Prisma middleware blocks update/delete on LedgerEntry | Prevents retroactive modification of financial records |
| Audit trail immutability | Prisma middleware blocks update/delete on AuditLog | Preserves complete activity history |
| Cryptographic evidence packs | SHA-256 checksums on all evidence pack files | Tamper detection |
| Reconciliation engine | Automated matching of calculated vs actual allocations | Detects discrepancies |
| Anomaly detection | Z-score analysis on PAYGW rates and GST amounts | Flags unusual patterns for user review |

### 5.2 Access Controls

| Control | Implementation | Purpose |
|---------|---------------|---------|
| Multi-tenant isolation | Organisation-scoped queries via Prisma middleware | Prevents cross-tenant data access |
| Role-based access control | 4 roles (OWNER, ADMIN, MEMBER, REGULATOR) with permission matrix | Least privilege access |
| JWT authentication | 15-minute access tokens + 7-day refresh tokens | Session security |
| BAS preparation RBAC | BAS_PREPARE, BAS_LODGE, BAS_READ permissions | Separation of duties for BAS workflow |

### 5.3 Payment Controls

| Control | Implementation | Purpose |
|---------|---------------|---------|
| ATO-only payee | Outbound payments routed exclusively to ATO payment channels | Prevents diversion of funds |
| Trust hold mechanism | 72-hour hold before payment execution | Cooling-off period |
| Idempotency keys | SHA-256 hash preventing duplicate payments | Prevents double-payment fraud |
| Payment audit trail | PaymentEvent model records all payment state transitions | Complete payment history |

---

## 6. Conclusion

### 6.1 Assessment Finding

**ClearCompliance is NOT a reporting entity under the AML/CTF Act.**

ClearCompliance does not provide "designated services" within the meaning of s6 of the AML/CTF Act. Specifically:
- It does not accept money from customers (not a deposit-taker)
- It does not transfer, remit, or control customer funds (not a remittance provider)
- It does not issue financial products (not a financial product dealer)
- It does not operate digital currency exchange services

ClearCompliance is a software tool that generates payment instructions executed by the customer's own banking institution (ADI). The ADI, not ClearCompliance, is the regulated entity for AML/CTF purposes.

### 6.2 Conditions for Maintaining This Position

1. **Never hold customer funds:** ClearCompliance must never accept, hold, or have control over customer funds
2. **No pooled accounts:** Must not operate pooled trust accounts or omnibus accounts
3. **ATO-only payments:** Outbound payments must remain limited to ATO payment channels
4. **No remittance services:** Must not facilitate payments between arbitrary third parties
5. **ADI-executed payments:** All payment instructions must be executed by the customer's ADI, not by ClearCompliance

### 6.3 Trigger Events for Re-Assessment

This assessment must be reviewed if ClearCompliance:
- Begins holding customer funds (e.g., stored value facility)
- Begins facilitating payments to payees other than the ATO
- Begins operating pooled or omnibus accounts
- Adds digital currency or foreign exchange features
- Begins accepting funds from customers for any purpose

### 6.4 Recommended Actions

| # | Action | Priority | Owner | Status |
|---|--------|----------|-------|--------|
| 1 | Obtain formal legal opinion from AML/CTF specialist confirming non-reporting-entity status | Medium | Legal Counsel | [INPUT REQUIRED] |
| 2 | Ensure payment architecture documentation clearly shows ClearCompliance never holds funds | Low | Engineering | Implemented (AWS Deployment Architecture) |
| 3 | Monitor AUSTRAC regulatory updates for changes to designated services definitions | Low | Compliance Lead | Ongoing |
| 4 | Annual review of this assessment when payment features change | Low | Compliance Lead | Scheduled 2026-08-24 |

---

## 7. Sign-off

| Reviewer | Role | Status | Date | Signature |
|----------|------|--------|------|-----------|
| [INPUT REQUIRED] | Legal Counsel | Pending Review | — | — |
| [INPUT REQUIRED] | Compliance Lead | Pending Review | — | — |
| [INPUT REQUIRED] | CEO | Pending Approval | — | — |

---

## 8. Related Documents

| Document | Reference |
|----------|-----------|
| Legal Requirements Guide | LRG-001 (`docs/legal/LEGAL_REQUIREMENTS_GUIDE.md`) |
| TASA Applicability Assessment | TASA-001 (`docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md`) |
| AFSL Applicability Opinion | AFSL-001 (`docs/legal/AFSL_APPLICABILITY_OPINION.md`) |
| Terms of Use | TOU-001 (`docs/legal/TERMS_OF_USE.md`) |
| AWS Deployment Architecture | (`docs/operations/AWS_DEPLOYMENT_ARCHITECTURE.md`) |

---

*This document is an internal working document. It is not legal advice. The assessment herein must be reviewed and confirmed by a qualified Australian legal practitioner with AML/CTF expertise before reliance.*

*AML/CTF Risk Assessment v1.0 — ClearCompliance Pty Ltd*
*Document ID: AML-001*
