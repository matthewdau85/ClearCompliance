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

| # | Risk | Rating | Description & Mitigation | Status |
|---|------|--------|--------------------------|--------|
| T1 | **Mock auth** | HIGH | Header-based dev auth; prod needs JWT. *Mitigation:* JWT top priority. ALB Cognito as interim. | Open |
| T2 | **Tax tables** | MED | PAYGW hardcoded 2024/25. Annual update. *Mitigation:* Pluggable tables. Process documented. | Monitoring |
| T3 | **Connectors** | HIGH | Xero/MYOB connectors framework-only. *Mitigation:* Framework complete. Funded. | Open |
| T4 | **Rate limiting** | LOW | In-memory; no horizontal scaling. *Mitigation:* Redis-backed planned for prod. | Planned |
| T5 | **Single cloud** | LOW | AWS ap-southeast-2 only. *Mitigation:* Standard arch; migration possible. | Accepted |

## Business & Market Risks

| # | Risk | Rating | Description & Mitigation | Status |
|---|------|--------|--------------------------|--------|
| B1 | **Pre-revenue** | HIGH | No revenue or customers yet. *Mitigation:* Built (2,213+ tests). Funding for GTM. | Open |
| B2 | **Market adoption** | HIGH | Xero/MYOB exist. Switching inertia. *Mitigation:* Crypto evidence + compliance-first. | Open |
| B3 | **Competition** | MED | Xero/MYOB/QBO offer tax in suites. *Mitigation:* Immutable audit trail differentiator. | Monitoring |
| B4 | **Key person** | HIGH | [NEED: Dependencies] *Mitigation:* [NEED: Insurance, docs, succession] | [NEED] |
| B5 | **More funding** | MED | May need capital for profitability. *Mitigation:* Runway estimates. Milestone spending. | Open |

## Regulatory & Compliance Risks

| # | Risk | Rating | Description & Mitigation | Status |
|---|------|--------|--------------------------|--------|
| R1 | **DSP registration** | HIGH | ATO DSP required. May be delayed. *Mitigation:* 30 docs. 7/12 domains Compliant. | In progress |
| R2 | **Regulatory change** | MED | ATO changes may need updates. *Mitigation:* Pluggable tax rules engine. | Monitoring |
| R3 | **Data breach** | MED | Sensitive data. Breach = action. *Mitigation:* AES-256-GCM, RBAC, isolation (41 models). | Controls |
| R4 | **Privacy Act** | LOW | Must comply with APPs. *Mitigation:* PP-001 + DRP-001: 7-year retention. | Controls |

## Investment-Specific Risks

| # | Risk | Rating | Description & Mitigation | Status |
|---|------|--------|--------------------------|--------|
| I1 | **Illiquidity** | HIGH | No listing. No secondary market. *Mitigation:* Only invest what you can hold long-term. | Inherent |
| I2 | **Dilution** | MEDIUM | Future raises may dilute CSF holders. *Mitigation:* [NEED: Anti-dilution protections] | [NEED] |
| I3 | **No dividends** | HIGH | Pre-revenue; no near-term dividends. *Mitigation:* Returns via future exit or event. | Expected |
| I4 | **Valuation** | MED | Pre-revenue valuation uncertain. *Mitigation:* [NEED: Valuation basis] | [NEED] |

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
