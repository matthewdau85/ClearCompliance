# Investor-Facing Risk Register

**Company:** ClearCompliance Pty Ltd
**Prepared:** 2026-02-07
**Status:** DRAFT — Requires legal review before inclusion in data room

---

## Instructions

1. This register summarises key risks for prospective CSF investors
2. Risk ratings use a 3-level scale: HIGH / MEDIUM / LOW
3. All risks must be consistent with the CSF Offer Document (Section 6)
4. Update quarterly or when material changes occur
5. This document supplements but does not replace the full risk disclosures in the offer document

---

## Technology & Product Risks

| # | Risk | Rating | Description | Mitigation | Status |
|---|------|--------|-------------|------------|--------|
| T1 | **Mock authentication** | HIGH | Platform uses header-based development auth. Production requires JWT implementation. | JWT is top development priority. ALB-level Cognito auth available as interim layer. | Open — pre-production |
| T2 | **Tax table currency** | MEDIUM | PAYGW bracket tables hardcoded to ATO 2024/25 rates. Must be updated annually. | Tax engine designed with pluggable bracket tables. Annual update process documented. | Monitoring |
| T3 | **Connector dependency** | HIGH | Real-world use requires payroll/accounting connectors (Xero, MYOB) that are framework-only. | Connector framework and specification complete. Implementation is a funded priority. | Open — pre-production |
| T4 | **Rate limiting scalability** | LOW | In-memory rate limiting won't scale horizontally across multiple instances. | Redis-backed rate limiting planned for multi-instance production deployment. | Planned |
| T5 | **Single cloud provider** | LOW | Platform designed exclusively for AWS ap-southeast-2. | Standard cloud architecture; migration to alternative providers possible but non-trivial. | Accepted |

## Business & Market Risks

| # | Risk | Rating | Description | Mitigation | Status |
|---|------|--------|-------------|------------|--------|
| B1 | **Pre-revenue company** | HIGH | No revenue, no customers. Commercial viability is unproven. | Product is built (805+ tests, 98% spec alignment). Funding used for go-to-market. | Open |
| B2 | **Market adoption** | HIGH | Target market has existing solutions (Xero, MYOB). Switching costs and inertia may slow adoption. | Differentiated by cryptographic evidence packs and compliance-first design. | Open |
| B3 | **Competition** | MEDIUM | Established platforms (Xero, MYOB, QuickBooks) offer tax features within broader suites. | Purpose-built compliance verification with immutable audit trail — not offered by competitors. | Monitoring |
| B4 | **Key person risk** | HIGH | [NEED: Description of key person dependencies and concentration risk] | [NEED: Mitigation measures — insurance, documentation, succession planning] | [NEED] |
| B5 | **Additional funding** | MEDIUM | Company may require further capital beyond this raise to achieve profitability. | Use of funds plan includes runway estimates. Milestone-based spending approach. | Open |

## Regulatory & Compliance Risks

| # | Risk | Rating | Description | Mitigation | Status |
|---|------|--------|-------------|------------|--------|
| R1 | **DSP registration** | HIGH | ATO DSP registration required for STP/BAS lodgement. May be delayed or refused. | 30 governance documents prepared. 7 of 12 DSP OSF domains Compliant, 5 Partially Compliant. | In progress |
| R2 | **Regulatory change** | MEDIUM | Changes to ATO requirements, tax rates, or compliance frameworks could require significant platform changes. | Modular architecture with pluggable tax rules engine designed for regulatory change. | Monitoring |
| R3 | **Privacy / data breach** | MEDIUM | Platform handles sensitive payroll and financial data. Breach could result in regulatory action. | AES-256-GCM encryption, ED25519 signing, RBAC (5 roles, 80+ permissions), database-level tenant isolation across 16 models. | Controls in place |
| R4 | **Privacy Act compliance** | LOW | Must comply with Australian Privacy Principles for handling personal information. | Privacy Policy (PP-001) aligned to APPs. Data Retention Policy (DRP-001) with 7-year minimum for tax records. | Controls in place |

## Investment-Specific Risks

| # | Risk | Rating | Description | Mitigation | Status |
|---|------|--------|-------------|------------|--------|
| I1 | **Illiquidity** | HIGH | Shares will not be listed on any exchange. No established secondary market. | Investors should only invest funds they can afford to hold long-term. | Inherent to CSF |
| I2 | **Dilution** | MEDIUM | Future capital raises may dilute CSF shareholders. | [NEED: Anti-dilution protections, if any, in constitution] | [NEED] |
| I3 | **No dividends** | HIGH | Company is pre-revenue and unlikely to pay dividends in the near term. | Growth-stage investment. Returns dependent on future exit or liquidity event. | Expected |
| I4 | **Valuation uncertainty** | MEDIUM | Pre-revenue company valuation is inherently uncertain. | [NEED: Basis for pre-money valuation] | [NEED] |

---

## Risk Summary by Rating

| Rating | Count | Key Items |
|--------|-------|-----------|
| HIGH | 7 | Mock auth, connectors, pre-revenue, market adoption, key person, DSP registration, illiquidity |
| MEDIUM | 5 | Tax tables, competition, additional funding, regulatory change, dilution |
| LOW | 3 | Rate limiting, single cloud, privacy act |

---

## Facts Needed

| # | Fact Required | Risk Item |
|---|--------------|-----------|
| 1 | Key person risk description and dependencies | B4 |
| 2 | Key person mitigation measures | B4 |
| 3 | Anti-dilution protections in constitution | I2 |
| 4 | Basis for pre-money valuation | I4 |

---

*This risk register is prepared from repository contents and governance documents. All [NEED] placeholders must be completed before publication. Requires review by securities lawyer.*
