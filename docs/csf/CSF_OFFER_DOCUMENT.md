# ClearCompliance Pty Ltd — CSF Offer Document (Draft)

**Prepared for:** Birchal-style Crowd-Sourced Funding (CSF) Raise
**Date:** 2026-02-07
**Status:** DRAFT — Contains placeholders requiring completion
**Regulatory basis:** Corporations Act 2001 (Cth), Part 6D.3A

---

## Important Notices

This CSF offer document has been prepared in accordance with the crowd-sourced funding provisions of the Corporations Act 2001 (Cth). You should read this document in its entirety before making an investment decision. An investment in ClearCompliance Pty Ltd involves significant risks. You may lose some or all of your investment.

**Risk Warning:** Crowd-sourced funding is risky. Issuers using this facility include new or rapidly growing ventures. Investment in these types of ventures is speculative and carries high risks. You may lose your entire investment, and you should be in a position to bear this risk without undue hardship. Even if the company is successful, the value of your investment and any return on the investment could be reduced if the company issues more shares. Your investment is unlikely to be liquid. This means you are unlikely to be able to sell your shares quickly or at all if you need the money or want to otherwise deal with your shares. Even though you have the right to return your shares, the company is unlikely to have the funds available to buy them back. You should carefully consider whether you can afford to bear the risks of this investment.

---

## 1. About ClearCompliance

### 1.1 Business Overview

ClearCompliance is an Australian compliance technology company building an Automated PAYGW and GST Management System (APGMS). The platform automates the calculation, allocation, reconciliation, and evidence generation for Pay As You Go Withholding (PAYGW), Goods and Services Tax (GST), and Superannuation Guarantee obligations for Australian businesses.

The software produces cryptographically signed, regulator-grade evidence packs that provide an immutable audit trail suitable for Australian Taxation Office (ATO) review.

### 1.2 The Problem

Australian businesses face complex, recurring tax compliance obligations. Errors in PAYGW withholding, GST reporting, or superannuation calculations can result in ATO penalties, director liability, and reputational damage. Current solutions rely on manual processes, spreadsheets, or general-purpose accounting software that lacks:

- Deterministic, auditable tax calculation engines
- Cryptographic evidence of compliance actions taken
- Period-locked immutable ledgers that prevent retrospective alteration
- Built-in regulator-grade reporting

### 1.3 The Solution

ClearCompliance provides a purpose-built compliance control plane:

- **Deterministic Tax Engine** — PAYGW (Scale 1 + 2), GST (inclusive/exclusive), Superannuation Guarantee (12% SG rate), HELP/SFSS debt loading. All calculations use ATO-published bracket tables and are independently verifiable.
- **Immutable Ledger** — Double-entry ledger with SHA-256 hash-chained entries. Append-only enforcement at the database middleware layer prevents retrospective alteration.
- **Period Locking** — Accounting periods must be reconciled (all expected taxes allocated, variance within threshold) before locking. Once locked, the period is tamper-evident.
- **Evidence Packs** — Cryptographically signed (ED25519) bundles containing ledger snapshots, audit chains, period data, and integrity proofs. Suitable for ATO audit response.
- **Multi-Tenant Architecture** — Organisation-scoped data isolation enforced at the database query layer across 16 data models.
- **Regulator Portal** — Read-only access for regulators via scoped bearer tokens.

### 1.4 Business Model

[NEED: Revenue model — SaaS subscription tiers, per-entity pricing, or transaction-based]
[NEED: Current pricing or planned pricing tiers]
[NEED: Target customer segments (SME, mid-market, enterprise, bookkeepers, accountants)]
[NEED: Customer acquisition strategy]
[NEED: Revenue to date (last 12 months)]
[NEED: Number of current customers/users]

### 1.5 Market Opportunity

[NEED: Total addressable market (TAM) for Australian tax compliance software]
[NEED: Serviceable addressable market (SAM)]
[NEED: Competitive landscape analysis — competitors and differentiation]
[NEED: Market growth rate and trends]

### 1.6 Regulatory Environment

ClearCompliance operates within the ATO Digital Service Provider (DSP) framework. The platform is designed to meet:

- ATO DSP Operational Security Framework (12 domains — 7 currently Compliant, 5 Partially Compliant)
- Australian Privacy Act 1988 and Australian Privacy Principles (APPs)
- ISO/IEC 27001:2022 alignment (98% of Annex A controls implemented)
- SOC 2 Type II criteria (95% of Trust Services Criteria demonstrated)
- OWASP Application Security Verification Standard Level 2 (92% coverage)

**DSP Registration Status:** [NEED: Current ATO DSP registration status or application timeline]

---

## 2. Team

### 2.1 Founders and Key Personnel

[NEED: Founder name(s), background, relevant experience]
[NEED: Key management team members and roles]
[NEED: Board of directors (if appointed)]
[NEED: Advisory board (if applicable)]
[NEED: Key technical hires or plans]

### 2.2 Organisational Roles (as documented in governance framework)

The following governance roles are defined in the company's Information Security Policy (ISP-001):

| Role | Responsibility |
|------|---------------|
| Chief Information Security Officer (CISO) | Security policy ownership, risk management oversight |
| Engineering Lead | Data integrity, access controls, secure development |
| Operations Lead | Infrastructure, secrets management, incident response |
| Privacy Officer | Privacy policy, data subject requests, breach notification |
| Executive Leadership | Policy approval, risk acceptance, strategic direction |

[NEED: Named individuals for each role]

---

## 3. Corporate Structure

### 3.1 Entity Details

| Item | Detail |
|------|--------|
| Company name | ClearCompliance Pty Ltd |
| ACN | [NEED: Australian Company Number] |
| ABN | [NEED: Australian Business Number] |
| Registered office | [NEED: Registered address] |
| Principal place of business | [NEED: Business address] |
| Date of incorporation | [NEED: Incorporation date] |
| State of registration | [NEED: State] |
| Company type | Proprietary company limited by shares |

### 3.2 Subsidiaries and Related Entities

[NEED: Any subsidiaries or related party structures]

### 3.3 Intellectual Property

All software is proprietary (not open source). Key IP includes:

- ClearCompliance APGMS platform (API + webapp + shared packages)
- Deterministic tax calculation engine with ATO bracket tables
- Evidence pack generation and cryptographic verification system
- Multi-tenant compliance architecture
- Domain name(s): [NEED: Domain names owned]
- Trademarks: [NEED: Any registered trademarks]

---

## 4. Capital Structure

### 4.1 Pre-Raise Capital Structure

| Share class | Number on issue | Rights |
|-------------|----------------|--------|
| Ordinary shares | [NEED: Current shares on issue] | [NEED: Voting, dividend, winding up rights] |
| [Other classes] | [NEED: If any] | [NEED: Rights] |

### 4.2 Post-Raise Capital Structure (Minimum Raise)

| Share class | Number on issue | % of total |
|-------------|----------------|------------|
| Existing ordinary | [NEED] | [NEED] |
| New CSF shares | [NEED] | [NEED] |
| **Total** | [NEED] | 100% |

### 4.3 Post-Raise Capital Structure (Maximum Raise)

| Share class | Number on issue | % of total |
|-------------|----------------|------------|
| Existing ordinary | [NEED] | [NEED] |
| New CSF shares | [NEED] | [NEED] |
| **Total** | [NEED] | 100% |

### 4.4 Pre-Money Valuation

[NEED: Pre-money valuation and basis for valuation]

### 4.5 Existing Shareholders

[NEED: Shareholders holding >5% and their holdings]

---

## 5. The Offer

### 5.1 Key Terms

| Term | Detail |
|------|--------|
| Offer type | Crowd-sourced funding offer under Part 6D.3A Corporations Act |
| Securities offered | Fully paid ordinary shares |
| Offer price | [NEED: Price per share] |
| Minimum raise | [NEED: Minimum target] |
| Maximum raise | [NEED: Maximum target, capped at $5M per Corporations Act] |
| Minimum subscription | [NEED: Minimum per investor, if any] |
| Maximum subscription per investor | [NEED: Per Corporations Act, $10,000 per offer per investor unless sophisticated] |
| Offer period | [NEED: Opening and closing dates] |
| Cooling-off period | 5 business days from date of application (as per Corporations Act) |
| Platform | [NEED: CSF intermediary name, e.g., Birchal] |

### 5.2 Use of Funds — Minimum Raise

| Use | Amount | % |
|-----|--------|---|
| Product development (JWT auth, connector integrations) | [NEED] | [NEED] |
| ATO DSP registration and compliance certification | [NEED] | [NEED] |
| Go-to-market (sales, marketing, customer onboarding) | [NEED] | [NEED] |
| Cloud infrastructure (AWS hosting for 12 months) | [NEED] | [NEED] |
| Working capital and administration | [NEED] | [NEED] |
| CSF intermediary fees and legal costs | [NEED] | [NEED] |
| **Total** | **[NEED]** | **100%** |

### 5.3 Use of Funds — Maximum Raise

| Use | Amount | % |
|-----|--------|---|
| Product development (full connector suite, multi-jurisdiction) | [NEED] | [NEED] |
| ATO DSP registration and compliance certifications (ISO 27001, SOC 2) | [NEED] | [NEED] |
| Go-to-market (expanded sales team, channel partnerships) | [NEED] | [NEED] |
| Cloud infrastructure (AWS hosting + scaling for 24 months) | [NEED] | [NEED] |
| Penetration testing and security audits | [NEED] | [NEED] |
| Working capital, administration, and contingency | [NEED] | [NEED] |
| CSF intermediary fees and legal costs | [NEED] | [NEED] |
| **Total** | **[NEED]** | **100%** |

---

## 6. Key Risks

Investors should carefully consider the following risks before investing. This is not an exhaustive list of all risks.

### 6.1 Technology and Product Risks

| Risk | Description | Mitigation |
|------|-------------|------------|
| **Mock authentication in production** | The platform currently uses header-based authentication suitable for development only. Production deployment requires JWT implementation. | JWT implementation is the top priority in the development backlog. ALB-level Cognito auth can serve as an interim layer. |
| **Tax table currency** | PAYGW bracket tables are hardcoded to ATO 2024/25 rates. Annual updates are required. | Tax engine designed with pluggable bracket tables. Annual update process is documented. |
| **Connector dependency** | Real-world use requires integration connectors (Xero, MYOB, etc.) that are currently framework-only. | Connector framework and specification are complete. Implementation is a funded development priority. |
| **Single-instance rate limiting** | Rate limiting uses in-memory storage that won't scale horizontally. | Redis-backed rate limiting is planned for production deployment. |

### 6.2 Business and Market Risks

| Risk | Description |
|------|-------------|
| **Early-stage company** | ClearCompliance is pre-revenue with no established customer base. There is no guarantee that the company will achieve commercial viability. |
| **Market adoption** | The platform targets a regulated market where businesses have existing solutions. Switching costs and inertia may slow adoption. |
| **Competition** | Established players (Xero, MYOB, QuickBooks) offer tax features within broader platforms. ClearCompliance must demonstrate sufficient differentiation. |
| **Key person risk** | [NEED: Description of key person dependencies] |
| **Funding risk** | The company may require additional funding beyond this raise to achieve profitability. |

### 6.3 Regulatory and Compliance Risks

| Risk | Description | Mitigation |
|------|-------------|------------|
| **DSP registration** | ATO DSP registration is required for production use. Registration may be delayed or refused. | Comprehensive compliance documentation (30 governance documents) has been prepared. 7 of 12 DSP OSF domains are Compliant, 5 Partially Compliant. |
| **Regulatory change** | Changes to ATO reporting requirements, tax rates, or compliance frameworks could require significant platform modifications. | Modular architecture with pluggable tax rules engine. |
| **Privacy and data breach** | The platform handles sensitive payroll and financial data. A data breach could result in regulatory action and loss of trust. | AES-256-GCM encryption, ED25519 signing, RBAC, tenant isolation, and comprehensive security controls are implemented. |

### 6.4 Liquidity Risk

Shares issued under this CSF offer will not be listed on any securities exchange. There is no established secondary market for these shares. Investors may not be able to sell their shares.

---

## 7. Share Rights and Governance

### 7.1 Rights Attaching to Shares

[NEED: Full share rights as per constitution — voting, dividends, winding up, pre-emptive rights]

### 7.2 CSF Shareholder Rights

In accordance with Part 6D.3A of the Corporations Act:

- **Cooling-off right:** You may withdraw your application within 5 business days by notifying the CSF intermediary.
- **Communications facility:** The CSF intermediary will provide an online facility for investors and the company to communicate. The company must monitor and respond to questions posted on this facility.
- **Annual reports:** The company must provide CSF shareholders with annual reports as required by law.
- **Buy-back provisions:** The company is not required to buy back shares, and any buy-back is at the company's discretion and subject to available funds.

### 7.3 Governance Summary

The company is governed by its constitution and applicable laws. Key governance features:

- Board-approved Information Security Policy (ISP-001)
- Risk Management Framework (RMF-001) with quarterly reviews
- Secure SDLC Policy (SDLC-001) with 6-phase security gates
- Data Retention and Destruction Policy (DRP-001) with 7-year minimum for tax records
- Privacy Policy (PP-001) aligned to Australian Privacy Principles
- Vendor Management Policy (VMP-001) for third-party risk
- Incident Response procedures with P1-P4 severity classification

---

## 8. Other Relevant Information

### 8.1 Development Status

The platform is at version 1.0.0-rc1 with 805+ automated tests passing and 98% specification alignment. The core tax engine, ledger, evidence pack system, RBAC, and multi-tenant architecture are implemented and tested. The following items are required before production deployment:

1. JWT authentication implementation (replacing mock auth)
2. Connector integrations for at least one payroll/accounting platform
3. ATO DSP registration application and approval
4. First external penetration test

### 8.2 Cloud Infrastructure

Production AWS architecture is designed and Terraform IaC is written for 3 environments (dev, staging, production). Estimated monthly infrastructure costs:

- Development: ~$80-120/month
- Staging: ~$150-200/month
- Production: ~$450-600/month

### 8.3 Assumptions and Dependencies

- ATO DSP registration will be granted based on current compliance posture
- JWT authentication can be implemented within 2-4 weeks
- At least one connector integration (Xero or MYOB) can be completed within 8-12 weeks
- AWS ap-southeast-2 region will remain available and within estimated cost ranges
- No material changes to PAYGW, GST, or Superannuation Guarantee legislation in the near term

### 8.4 Conflicts of Interest

[NEED: Any director or founder conflicts of interest]
[NEED: Related party transactions]

---

## Facts Needed Appendix

The following facts are required to complete this offer document:

| # | Fact Required | Section |
|---|--------------|---------|
| 1 | Revenue model (SaaS tiers, pricing) | 1.4 |
| 2 | Revenue to date (last 12 months) | 1.4 |
| 3 | Number of current customers/users | 1.4 |
| 4 | Customer acquisition strategy | 1.4 |
| 5 | Total addressable market (TAM) | 1.5 |
| 6 | Competitive landscape analysis | 1.5 |
| 7 | ATO DSP registration status/timeline | 1.6 |
| 8 | Founder names, backgrounds, experience | 2.1 |
| 9 | Key management team | 2.1 |
| 10 | Board of directors | 2.1 |
| 11 | ACN | 3.1 |
| 12 | ABN | 3.1 |
| 13 | Registered office address | 3.1 |
| 14 | Date of incorporation | 3.1 |
| 15 | Domain names owned | 3.3 |
| 16 | Trademarks | 3.3 |
| 17 | Current shares on issue | 4.1 |
| 18 | Share rights per constitution | 4.1 |
| 19 | Pre-money valuation | 4.4 |
| 20 | Existing shareholders >5% | 4.5 |
| 21 | Price per share | 5.1 |
| 22 | Minimum raise amount | 5.1 |
| 23 | Maximum raise amount | 5.1 |
| 24 | Use of funds (min and max, specific amounts) | 5.2, 5.3 |
| 25 | Key person risk description | 6.2 |
| 26 | Director conflicts of interest | 8.4 |
| 27 | Related party transactions | 8.4 |

---

*This document is a draft prepared from repository contents only. It requires legal review, completion of placeholder fields, and approval by the company's directors and the CSF intermediary before publication.*
