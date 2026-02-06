# Birchal Campaign Copy Pack

**Prepared:** 2026-02-07
**Status:** DRAFT — Requires legal review and fact completion

---

## 1. EOI (Expression of Interest) Page Copy

### Headline
**ClearCompliance — Regulator-Grade Tax Compliance for Australian Businesses**

### Subheadline
Automating PAYGW, GST, and Superannuation compliance with cryptographically verified evidence packs.

### Body Copy (200 words)

Australian businesses face complex, recurring tax compliance obligations. Errors mean ATO penalties, director liability, and wasted time. Current tools weren't built for compliance — they were built for accounting.

ClearCompliance is a purpose-built compliance control plane that automates PAYGW withholding, GST calculations, and Superannuation Guarantee obligations. Every calculation is deterministic. Every ledger entry is hash-chained and immutable. Every reporting period produces a cryptographically signed evidence pack that proves exactly what was calculated, when, and why.

The platform enforces period locking — once a period is reconciled and locked, the data cannot be retrospectively altered. This isn't just software; it's a compliance record that stands up to ATO audit.

**What's built:**
- Deterministic tax engine (PAYGW Scale 1+2, GST, Super, HELP/SFSS)
- Immutable ledger with SHA-256 hash chains
- ED25519 signed evidence packs
- Multi-tenant architecture with database-level isolation
- 805+ automated tests, 98% specification alignment
- AWS production infrastructure designed and coded

**What's next:**
- ATO DSP registration
- Payroll/accounting connector integrations (Xero, MYOB)
- Production deployment and first customers

[NEED: Specific EOI CTA and raise timeline]

### Risk Warning (Mandatory)

**Important:** Crowd-sourced funding is risky. Issuers using this facility include new or rapidly growing ventures. Investment in these types of ventures is speculative and carries high risks. You may lose your entire investment, and you should be in a position to bear this risk without undue hardship.

---

## 2. CSF Offer Page — Headline and Summary

### Page Headline
**Invest in ClearCompliance — Building Australia's Tax Compliance Infrastructure**

### Summary Paragraph

ClearCompliance is raising up to [NEED: maximum raise amount] to bring its Automated PAYGW and GST Management System to market. The platform is built, tested (805+ automated tests), and production-ready pending JWT authentication and connector integrations. Funds will be used for ATO DSP registration, go-to-market activities, and payroll/accounting system integrations.

### Key Metrics Bar

| Metric | Value |
|--------|-------|
| Stage | Pre-revenue, product complete |
| Tests | 805+ passing |
| Spec alignment | 98% |
| Tax engines | PAYGW, GST, Super, HELP, SFSS |
| Security | AES-256-GCM, ED25519, RBAC, tenant isolation |
| DSP domains compliant | 7 of 12 |
| Governance docs | 30 published |

---

## 3. FAQ for Investors

### What does ClearCompliance do?

ClearCompliance automates Australian tax compliance — specifically PAYGW (Pay As You Go Withholding), GST, and Superannuation Guarantee calculations. It produces cryptographically signed evidence packs that prove compliance actions were correctly calculated, creating an immutable audit trail suitable for ATO review.

### What stage is the product at?

The core platform is built and tested with 805+ automated tests and 98% specification alignment. It is at version 1.0.0-rc1. Production deployment requires JWT authentication implementation (replacing the development authentication system) and at least one payroll/accounting connector integration.

### What is an evidence pack?

An evidence pack is a digitally signed bundle of documents (ledger snapshot, period data, audit trail) that cryptographically proves the integrity of a compliance period. Each pack uses ED25519 digital signatures and SHA-256 hash chains. If any data were altered after the pack was generated, the verification would fail.

### What is ATO DSP registration?

An ATO Digital Service Provider (DSP) registration allows the platform to interact with ATO systems for Single Touch Payroll (STP) reporting and BAS lodgement. The company has prepared 30 governance and compliance documents aligned to the DSP Operational Security Framework. [NEED: Application timeline]

### Who are the customers?

[NEED: Target customer description — SMEs, mid-market, accountants, bookkeepers]

### How does ClearCompliance make money?

[NEED: Revenue model description]

### Who are the competitors?

[NEED: Competitive landscape — Xero, MYOB, QuickBooks, and how ClearCompliance differentiates]

### What will the funds be used for?

[NEED: Summary of use of funds for min and max raise]

### What are the main risks?

The main risks include: (1) the company is pre-revenue with no established customer base; (2) ATO DSP registration may be delayed or refused; (3) the platform requires JWT authentication before production use; (4) connector integrations for payroll/accounting systems are not yet complete; (5) shares will not be listed and may be illiquid. See the full risk section in the offer document for details.

### Can I sell my shares?

Shares issued under this CSF offer will not be listed on any securities exchange. There is no established secondary market. You should only invest money you can afford to lose and are prepared to hold for the long term.

---

## 4. Q&A / Discussion Board Response Templates

### Template: Technical Question

> **Q: How secure is the platform?**
>
> Thanks for the question. Security is foundational to ClearCompliance. We use AES-256-GCM encryption for data at rest, ED25519 digital signatures for evidence packs, SHA-256 hash chains for our audit trail, and Role-Based Access Control with 5 defined roles across 80+ granular permissions. Our platform implements database-level tenant isolation across 16 data models. We have 7 security scanners running in our CI/CD pipeline and have prepared 30 governance and compliance documents. We are targeting ATO DSP registration, which requires meeting the ATO's Operational Security Framework across 12 domains.

### Template: Revenue/Business Model Question

> **Q: How will ClearCompliance make money?**
>
> [NEED: Specific revenue model response. Template structure: "ClearCompliance will operate a [subscription/transaction/per-entity] pricing model. [Details of tiers if applicable]. We are targeting [customer segment] with [pricing range]."]

### Template: Competition Question

> **Q: How is this different from Xero/MYOB?**
>
> Great question. While Xero and MYOB are excellent general-purpose accounting platforms, ClearCompliance is purpose-built for compliance verification. The key difference is our cryptographically signed evidence packs — every calculation is deterministic, every ledger entry is hash-chained and immutable, and every period produces a signed proof bundle. This means businesses can demonstrate to the ATO exactly what was calculated, when, and that it hasn't been altered. General-purpose accounting software doesn't provide this level of cryptographic audit assurance.

### Template: Risk Question

> **Q: What happens if you don't get DSP registration?**
>
> This is an important risk we've disclosed in our offer document. Without DSP registration, we cannot directly interact with ATO systems for STP reporting or BAS lodgement. However, the platform's core value — deterministic tax calculations and cryptographic evidence packs — remains useful even without direct ATO connectivity. We could operate alongside existing DSP-registered software, providing the compliance verification layer. That said, DSP registration is a key milestone and we've invested significantly in compliance preparation (30 governance documents, 7 of 12 DSP OSF domains already Compliant).

### Template: Team Question

> **Q: Who is behind ClearCompliance?**
>
> [NEED: Founder/team response with names and relevant background]

---

## 5. Mandatory CSF Advertising Risk Warning Block

The following text must appear in all advertising and promotional materials for the CSF offer. It is prescribed by the Corporations Act and ASIC guidance.

---

**IMPORTANT RISK WARNING**

Crowd-sourced funding is risky. Issuers using this facility include new or rapidly growing ventures. Investment in these types of ventures is speculative and carries high risks. You may lose your entire investment, and you should be in a position to bear this risk without undue hardship.

Even if the company is successful, the value of your investment and any return on the investment could be reduced if the company issues more shares.

Your investment is unlikely to be liquid. This means you are unlikely to be able to sell your shares quickly or at all if you need the money or want to otherwise deal with your shares.

Even though you have the right to return your shares, the company is unlikely to have the funds available to buy them back.

You should carefully consider whether you can afford to bear the risks of this investment.

Any advice given by [NEED: CSF intermediary name] is general advice only, without taking into account your particular investment objectives, financial situation, or needs.

---

*Copy pack prepared from repository contents. All [NEED] placeholders must be completed before publication. Requires legal review by securities lawyer before use.*
