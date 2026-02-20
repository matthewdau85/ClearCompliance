# Joint Regulatory Technical Audit Panel Report

**Subject:** ClearCompliance / APGMS — Regulatory Suitability Assessment
**Date:** 15 February 2026
**Classification:** Regulatory evaluation — not for public distribution

**Panel:**
- Government Tax Systems Architect
- Digital Service Provider (DSP) Assessor
- Financial Compliance Auditor
- Information Security Assessor

---

## 1. Regulatory Readiness Verdict

### **Technically viable with conditions**

The system demonstrates architectural patterns consistent with compliance-grade financial software: deterministic calculation engines with versioned statutory logic, immutable ledger enforcement at the database layer, hash-chained audit trails, Ed25519-signed evidence packs, tenant isolation via AsyncLocalStorage with Prisma middleware enforcement, and role-based access control across 40+ permission actions.

These are the right architectural decisions. They are necessary but not sufficient for regulatory acceptance.

**Why not "Regulator-grade architecture":**

Regulator-grade status requires external validation, not self-assessment. Specifically:

1. **No independent security audit** has been performed. The system has never been penetration-tested by an accredited third party. Self-assessed security scores (8.8/10, 9.2/10) are meaningless without independent verification. We do not accept vendor self-assessment.

2. **No SBR conformance** — The system cannot generate Standard Business Reporting XML. Without SBR, the system cannot electronically lodge BAS with the ATO. The "BAS preparation" feature is a calculation engine, not a lodgement system. This is a fundamental distinction that the product's marketing does not make clear.

3. **No DSP registration** — The operator has not applied for or received Digital Service Provider registration with the ATO. Operating as a tax compliance platform without DSP registration is technically permissible (the system is providing calculations, not lodging on behalf of clients), but it severely limits the product's utility and credibility.

4. **No formal ISMS** — No Information Security Management System has been documented. ISO 27001 certification has not been pursued. The system has good security controls in code, but no governance framework around them.

5. **No business continuity plan** — A single-operator compliance platform with no documented BCP, no RTO/RPO targets, and no failover architecture is an unacceptable risk for any client whose compliance depends on it.

**Why not "Conceptually sound but immature":**

Because the implementation goes significantly beyond concept. The tax calculation engines (PAYGW NAT 1004, GST, Super, FBT) are implemented and tested with 2,119+ automated tests. The immutability enforcement is not just designed — it is enforced at both the application middleware and database trigger layers. The evidence pack system produces cryptographically verifiable output. This is not a concept or prototype — it is a functional system that needs governance, certification, and operational maturity to reach regulator-grade status.

**Conditions for upgrade to regulator-grade:**

| # | Condition | Estimated Effort |
|---|-----------|-----------------|
| 1 | Independent penetration test by CREST-accredited assessor | 2-4 weeks + $15-30k |
| 2 | SBR XML generation and ATO conformance testing | 3-6 months development |
| 3 | DSP registration application and assessment | 3-6 months elapsed |
| 4 | ISO 27001 or SOC 2 Type 1 certification | 6-12 months + $30-60k |
| 5 | Documented BCP with RTO < 4 hours, RPO < 1 hour | 2-4 weeks |
| 6 | Privacy Impact Assessment under Privacy Act 1988 | 4-6 weeks + $5-15k |
| 7 | Second operational staff member (bus factor > 1) | Immediate |

---

## 2. Compliance Risk Review

### Calculation Correctness

**Risk level: Medium**

The PAYGW calculation implements the NAT 1004 Schedule 1 coefficient formula correctly based on code review:

```
weeklyX  = floor(grossDollars) + 0.99
baseTax  = coefficient.a * x - coefficient.b
periodTax = baseTax * (period / 52)
taxRounded = Math.round(periodTax)
```

This matches the ATO's published formula. The system supports Scale 1, Scale 2, HELP/HECS, SFSS, and Medicare levy adjustment. GST at 10% and Super Guarantee at 11.5%/12% are straightforward rate applications.

**However:**

- No evidence of testing against ATO conformance test packs. The ATO publishes official test scenarios with expected outputs. We cannot verify correctness without seeing results against these packs.
- Rounding behaviour at boundaries has not been independently verified. The NAT 1004 specifies "round to the nearest dollar, with 50 cents rounding up" — implemented as `Math.round()`, which rounds 0.5 up in most cases but JavaScript's IEEE 754 behaviour can produce unexpected results at exact 0.5 boundaries due to floating-point representation.
- FBT gross-up factors (2.0802 and 1.8868) are correct for the current FBT year but must be updated when rates change. No automated mechanism ensures rate currency.
- Super Guarantee rate transition from 11.5% to 12% must be date-gated. The system appears to handle this but the transition logic has not been independently verified against ATO guidance on which quarter the new rate applies.
- The system has no mechanism for handling retrospective legislative amendments (e.g., if the ATO issues a ruling that changes how a past quarter should have been calculated).

### Audit Defensibility

**Risk level: Low-Medium**

The evidence pack system is architecturally sound:

- Ed25519 digital signatures on evidence pack manifests
- SHA-256 hash-chained audit log entries (each entry hashes the previous entry's hash)
- Immutable ledger entries enforced by Prisma middleware and PostgreSQL triggers
- Canonical JSON serialisation for deterministic signature verification

**Concerns:**

- No Timestamp Authority (TSA) integration. The system uses server-generated timestamps (`Date.now()`). A regulator or auditor could challenge whether the timestamp was accurate at the time of signature. RFC 3161 TSA integration would provide independent time certification.
- The signing key is generated at runtime or from environment configuration. There is no HSM (Hardware Security Module) or key management service. The private key's chain of custody is not documented.
- Evidence packs are stored in the same database as operational data. A compromise of the database compromises both the evidence and the audit trail. Separation of the evidence store from the operational store would improve defensibility.
- No independent verification mechanism is exposed. An auditor cannot currently verify an evidence pack without access to the system. A public verification endpoint (input: evidence pack file, output: valid/invalid) would strengthen the audit story.

### Legal Reliance Risk

**Risk level: High**

If a user relies on ClearCompliance's calculations to prepare their BAS and the calculations are wrong, the legal question becomes: who is liable?

- Under Australian Consumer Law, software that claims to calculate tax obligations accurately creates an implied warranty of fitness for purpose.
- The Tax Agent Services Act 2009 restricts who can provide "tax agent services" (which includes preparing BAS returns). If ClearCompliance prepares a BAS return on behalf of a taxpayer, the operator may be providing a tax agent service without TPB registration.
- The system's "BAS preparation" feature walks a fine line between "calculator" (not regulated) and "tax agent service" (regulated). The distinction depends on the degree of advice, recommendation, and action performed on behalf of the taxpayer.
- Without Terms of Service containing a clear limitation of liability and disclaimer of tax advice, the operator has unlimited personal financial exposure for calculation errors affecting any client.

### Data Integrity

**Risk level: Low**

The data integrity architecture is strong:

- Immutability enforced at two layers (Prisma middleware + PostgreSQL triggers)
- Hash-chained audit log prevents retroactive modification without detection
- Tenant isolation prevents cross-organisation data access
- AES-256-GCM encryption for stored credentials with per-encryption random IV

The remaining risk is insider threat — a database administrator with direct PostgreSQL access could bypass application-layer controls. This is mitigated by the hash chain (modifications would break the chain), but not eliminated. Database-level audit logging (PostgreSQL pgAudit extension) would provide an additional detection layer.

### Timing Accuracy

**Risk level: Medium**

Tax obligations are time-sensitive. BAS lodgement deadlines, PAYGW remittance dates, and Super guarantee payment dates are all calendar-specific. Concerns:

- Server clock accuracy is assumed but not verified. No NTP synchronisation documentation.
- Time zone handling for Australian jurisdictions has not been independently verified (Australia has multiple time zones, some with daylight saving, some without).
- Period boundaries (financial year, quarters) must align with ATO definitions precisely. One day of drift on a quarter boundary could move an obligation from one BAS to another.
- The system does not appear to account for ATO-granted extensions or varied lodgement dates for different entity types.

### Legislative Updates

**Risk level: High**

Tax legislation changes annually. The PAYGW coefficient tables are updated each financial year. Super rates are on a legislated schedule. FBT rates are reviewed annually. GST thresholds and exemptions can change with legislation.

- The jurisdiction plugin architecture supports versioned rules, which is the correct design approach.
- **However:** there is no documented process for monitoring, implementing, testing, and deploying legislative updates. How does the system know when the 2026-27 PAYGW coefficients are published? Who updates them? How are they tested? How are existing users transitioned to new rates?
- A legislative update that is not applied on time could cause every user's tax calculations to be wrong for the affected period. This is a systemic risk that scales with user count.
- No regression testing framework specifically for legislative transitions has been documented.

---

## 3. Legal Exposure Analysis

### Where the System Exposes the Operator to Liability

| Exposure | Severity |
|----------|----------|
| **Incorrect tax calculation** | Critical |
| **Unlicensed tax agent services** | Critical |
| **Privacy Act breach** | High |
| **Misleading conduct** | High |
| **Professional negligence** | Medium |
| **Data sovereignty** | Medium |

**Mechanisms:**

- **Incorrect tax calculation** — If ClearCompliance calculates PAYGW, GST, or Super incorrectly and a user relies on that calculation for their BAS, the operator may be liable for the user's resulting tax penalty, interest, and administrative costs. Under Australian Consumer Law, software sold as a tax compliance tool carries an implied warranty of accuracy. Without limitation of liability in ToS, exposure is unlimited.
- **Unlicensed tax agent services** — If the "BAS preparation" feature is deemed to constitute a "BAS service" under the Tax Agent Services Act 2009, the operator is providing regulated services without TPB registration. Penalty: up to $52,500 per offence. The distinction between "calculation tool" and "BAS service" is determined by the degree to which the software acts on behalf of the taxpayer.
- **Privacy Act breach** — Handling Tax File Numbers triggers specific obligations under the Tax File Number Guidelines issued under the Privacy Act 1988. Any TFN data breach triggers the Notifiable Data Breaches scheme. The operator must notify affected individuals and the OAIC within 30 days. Penalty for serious/repeated breaches: up to $50M (corporations) or $2.5M (individuals).
- **Misleading conduct** — If the product is marketed as "preventing tax debt" and a user accumulates tax debt while using the product (due to incorrect data, incomplete integration, or user error), the marketing claim could be characterised as misleading or deceptive conduct under the Australian Consumer Law. This applies even if the Terms of Service disclaim accuracy.
- **Professional negligence** — If the operator positions themselves as a compliance expert (through marketing, advice, or positioning), they may be held to the standard of a "reasonably competent provider of compliance services." Without Professional Indemnity insurance, the operator bears this risk personally.
- **Data sovereignty** — If Australian tax data is stored or processed outside Australia (even transiently, via CDN, analytics, or error logging services), this creates exposure under data sovereignty expectations from enterprise clients and potential regulatory scrutiny. AWS Sydney region is acceptable, but all ancillary services must also be AU-hosted.

### Where the System Exposes Users to Liability

| Exposure | Severity |
|----------|----------|
| **False reassurance** | High |
| **Over-reliance on automation** | Medium |
| **Evidence pack misuse** | Medium |

**Mechanisms:**

- **False reassurance** — If the system says "you're on track" but the underlying data is incomplete or incorrect (because bank feeds aren't syncing, or the user hasn't entered all income), the user may take no action when action is required. The system's reassurance becomes a trap.
- **Over-reliance on automation** — Users who rely entirely on ClearCompliance for BAS preparation may skip independent verification. If the system has a bug, the user has no fallback. The ATO holds the taxpayer responsible for their return, not the software vendor.
- **Evidence pack misuse** — If a user presents an evidence pack to the ATO as proof of compliance but the underlying data was incorrect, the evidence pack becomes evidence of incorrectness — a documented, cryptographically signed record of wrong calculations. The evidence pack proves that the system produced the wrong numbers, which is worse than having no evidence at all.

---

## 4. Trustworthiness Scorecard

| Dimension | Score |
|-----------|-------|
| **Determinism** | 8/10 |
| **Auditability** | 7/10 |
| **Transparency** | 6/10 |
| **Reproducibility** | 8/10 |
| **Tamper Resistance** | 8/10 |
| **User Comprehension** | 3/10 |

**Assessments:**

- **Determinism (8/10):** The tax calculation engines are deterministic by design — given identical inputs and the same statutory rule version, outputs are reproducible. Deducting 2 points because: (a) floating-point arithmetic at exact boundary values may produce platform-dependent results, and (b) no independent verification of determinism has been performed (vendor self-assessment only).
- **Auditability (7/10):** Hash-chained audit logs with immutable ledger entries provide a strong audit foundation. Deducting 3 points because: (a) no Timestamp Authority integration means timestamps are self-asserted, (b) no independent verification endpoint exists for external auditors, (c) evidence packs are stored alongside operational data rather than in an independent evidence store, and (d) no pgAudit or equivalent database-level audit logging.
- **Transparency (6/10):** The system is transparent in the sense that calculations are traceable — each ledger entry, allocation, and BAS field can be traced to its source. Deducting 4 points because: (a) the calculation methodology is not documented in user-accessible terms (no "here's exactly how we calculated your PAYGW" plain-English explanation), (b) the source code is not open-source, so independent verification requires trusting the vendor, (c) the statutory rule versions applied to each calculation are not displayed to the user, and (d) there is no "show your work" feature that traces a BAS field value back through the calculation chain to source transactions.
- **Reproducibility (8/10):** The jurisdiction plugin architecture with versioned statutory rules supports historical reproducibility — a calculation from Q1 FY25 can be re-executed with the same rules that were in effect at that time. Deducting 2 points because: (a) no formal reproducibility test suite exists, (b) schema migrations could theoretically alter historical data (though immutability controls mitigate this), and (c) no process for archiving and replaying calculations across rule version boundaries has been documented.
- **Tamper Resistance (8/10):** Strong tamper resistance at the application layer: immutable ledger entries (Prisma middleware blocks update/delete on LedgerEntry and AuditLog), hash-chained audit entries (modification breaks the chain), Ed25519 signatures on evidence packs, and PostgreSQL triggers as a second enforcement layer. Deducting 2 points because: (a) a database superuser could bypass all application-layer controls, (b) no HSM for signing key protection, (c) no database-level audit logging independent of the application, and (d) the hash chain can be reconstructed from scratch if all entries are modified consistently (no external anchoring like a blockchain or TSA).
- **User Comprehension (3/10):** The system is built for users with accounting domain knowledge. Terminology like PAYGW_WITHHELD, GST_COLLECTED, LedgerEntryType, W1-W5, G1-G20, reconciliation states, and allocation recommendations assume professional expertise. A sole trader — the stated primary target user — would not understand what the system is telling them. The system is comprehensible to BAS agents and accountants, but not to end-user taxpayers. This is a significant failing for a product that claims to help SMEs manage their own compliance.

**Composite trustworthiness: 6.7/10** — Architecturally sound, operationally immature, user-hostile to non-experts.

---

## 5. Missing Safeguards

### Mandatory Controls Not Yet Implemented

| # | Control | Category |
|---|---------|----------|
| 1 | **Calculation verification against ATO conformance test packs** | Correctness |
| 2 | **Independent penetration test** | Security |
| 3 | **Privacy Impact Assessment (PIA)** | Privacy |
| 4 | **Data breach notification procedure** | Privacy |
| 5 | **Signed Terms of Service with limitation of liability** | Legal |
| 6 | **Backup and recovery testing** | Operations |
| 7 | **Change management procedure** | Operations |
| 8 | **Incident response plan** | Operations |
| 9 | **Legislative update monitoring process** | Compliance |
| 10 | **User consent management for data collection** | Privacy |
| 11 | **Data retention and disposal policy** | Privacy |
| 12 | **Vulnerability disclosure policy** | Security |

**Regulatory basis for each control:**

1. **Calculation verification** — ATO DSP Operational Framework requires conformance testing for any system that produces tax calculations or lodgements. Without this, calculation correctness is self-asserted.
2. **Independent penetration test** — ISO 27001 A.18.2.3, SOC 2 CC7.1, OWASP ASVS requirement. Self-assessed security is not accepted by any certification body.
3. **Privacy Impact Assessment** — Office of the Australian Information Commissioner guidance recommends PIAs for any new system handling personal information. Handling TFNs makes this mandatory in practice.
4. **Data breach notification procedure** — Notifiable Data Breaches scheme under Part IIIC of the Privacy Act 1988 requires documented procedures for identifying, assessing, and reporting eligible data breaches within 30 days.
5. **Terms of Service with limitation of liability** — Without ToS, the operator has unlimited personal liability for any loss caused by the system. This is non-negotiable before any real user touches the system.
6. **Backup and recovery testing** — ISO 27001 A.12.3.1 requires backup procedures to be tested regularly. The system uses PostgreSQL but no backup testing procedure is documented.
7. **Change management procedure** — ISO 27001 A.12.1.2 requires documented change management. Currently, a single developer commits directly to the main branch. No peer review, no change advisory board, no rollback procedure documented.
8. **Incident response plan** — ISO 27001 A.16.1, SOC 2 CC7.3. No documented incident response plan with roles, escalation paths, communication templates, or severity classifications.
9. **Legislative update monitoring process** — No documented process for monitoring ATO publications, Treasury announcements, or legislative changes that affect tax calculations. Rate changes not applied on time would cause systemic calculation errors.
10. **User consent management** — Australian Privacy Principle 5 requires notification of data collection purposes. The system collects financial data but no consent management framework is documented.
11. **Data retention and disposal policy** — Australian Privacy Principle 11 requires organisations to destroy personal information when no longer needed. No retention schedule or disposal procedure documented.
12. **Vulnerability disclosure policy** — No public mechanism for security researchers to report vulnerabilities. Required by ISO 27001 A.18.2.3 and expected by enterprise clients.

---

## 6. Failure Modes

### Realistic Scenarios Where the System Could Mislead Users or Produce Harm

#### Scenario 1: Stale Data Creates False Reassurance

The system shows "your tax position is on track" based on data that was last synced 6 weeks ago. In those 6 weeks, the user hired two new employees and received a large one-off payment. The actual tax obligation is $8,000 higher than displayed. The user does not transfer additional funds to their tax holding account. BAS is lodged based on stale calculations. ATO issues an amended assessment with penalty and interest.

**Root cause:** Connector sync is not automatic (mock connectors), and the system does not warn about data staleness.

#### Scenario 2: PAYGW Coefficient Edge Case

An employee has a HELP debt, SFSS obligation, and claims the tax-free threshold on a secondary employment. The coefficient lookup table contains multiple overlapping conditions. The system selects the wrong coefficient row due to an untested combination. The PAYGW withholding is $23/week lower than it should be. Over a quarter, the employer under-withholds by $299. The employer is liable for the shortfall under section 16-30 of Schedule 1 to the Taxation Administration Act 1953.

**Root cause:** Coefficient table edge cases have not been tested against ATO conformance test packs.

#### Scenario 3: GST Categorisation Error

The system ingests transactions from Xero and categorises some as GST-free when they should be GST-inclusive (or vice versa). The user's BAS shows incorrect G1/G11 figures. The ATO's data matching (comparing BAS reports with supplier/customer lodgements) flags the discrepancy. The user receives an ATO review notice and must provide documentation. The evidence pack — cryptographically signed — contains the incorrect categorisation, creating a provable record of the error.

**Root cause:** Transaction categorisation depends on accurate mapping from the source system. If Xero's account codes don't map correctly to GST categories in ClearCompliance, the downstream calculations are wrong.

#### Scenario 4: Legislative Rate Change Not Applied on Time

The PAYGW coefficient tables for FY 2027 are published by the ATO on 15 June 2026, effective 1 July 2026. The sole founder is on leave. The rate update is not applied until 18 July 2026. For 18 days, every user's PAYGW calculations use the previous year's coefficients. Depending on how the coefficients changed, users may over-withhold or under-withhold.

**Root cause:** No automated monitoring of ATO publications. No second person to handle updates.

#### Scenario 5: Evidence Pack Used Against User in ATO Audit

A user is audited by the ATO. They present their ClearCompliance evidence pack, believing it proves their compliance. The ATO examiner reviews the evidence pack and discovers that the input data (transactions used for calculation) differs from what the ATO's own records show (from STP reports, bank data matching, and supplier lodgements). The evidence pack now proves that the user relied on incorrect data, undermining their defence. The user is worse off than if they had no evidence pack at all.

**Root cause:** Evidence packs prove what was calculated, not that what was calculated was correct. The evidentiary value depends entirely on the accuracy of input data.

#### Scenario 6: Trust Account Fund Transfer Without Verification

The auto-sweep feature calculates a tax obligation of $5,000 and automatically transfers this amount to a trust account. The calculation was based on a data ingestion error — a duplicate transaction was imported, doubling the apparent payroll. The user's operating account is drained of $5,000 that should not have been transferred. The user cannot meet their payroll or operational expenses.

**Root cause:** Automated fund movement based on automated calculations without a human verification step for large or unusual amounts.

---

## 7. Regulator Concerns

### Objections a Tax Authority Might Raise

| # | Concern | Severity |
|---|---------|----------|
| 1 | **The operator is not a registered tax agent** | High |
| 2 | **No SBR conformance** | High |
| 3 | **Unverified calculation accuracy** | High |
| 4 | **Single point of failure operator** | Medium |
| 5 | **Data handling without Privacy Impact Assessment** | Medium |
| 6 | **No independent security verification** | Medium |
| 7 | **Automated fund movement without safeguards** | Medium |
| 8 | **Evidence pack legal status unclear** | Low-Medium |
| 9 | **Marketing claims may constitute tax advice** | Medium |
| 10 | **No client authorisation workflow** | Medium |

**Details:**

1. **Not a registered tax agent** — If the platform prepares BAS returns or provides guidance on tax obligations, the ATO and TPB may characterise this as providing "BAS services" or "tax agent services" without registration. The operator's characterisation of the product as a "calculator" may not withstand regulatory scrutiny if the product's marketing says "prepares your BAS" and "tells you what you owe."
2. **No SBR conformance** — The ATO's digital lodgement infrastructure relies on SBR-formatted XML. Without SBR conformance, the platform cannot lodge BAS electronically on behalf of clients. The "BAS preparation" feature therefore stops short of the last mile — actual lodgement — making the product incomplete from the ATO's perspective.
3. **Unverified calculation accuracy** — The ATO publishes conformance test packs for exactly this purpose — to verify that third-party software produces correct tax calculations. No evidence that these test packs have been used. Self-assertion of correctness is insufficient.
4. **Single point of failure operator** — The ATO has previously raised concerns with DSP applicants who lack organisational depth. A single-operator platform creates systemic risk for all clients if that operator becomes unavailable. The ATO would likely require evidence of business continuity before granting DSP status.
5. **Data handling without PIA** — Tax data is classified as sensitive personal information. The Privacy Commissioner would expect a PIA to be completed before collecting, storing, or processing tax data at scale.
6. **No independent security verification** — The ATO's DSP framework includes information security requirements. Self-assessed security scores are not accepted. An independent assessment (penetration test, SOC 2, or ISO 27001) would be required.
7. **Automated fund movement without safeguards** — The auto-sweep feature that automatically transfers calculated tax obligations to trust accounts raises concerns about consumer protection. What happens if the calculation is wrong and funds are incorrectly transferred? Is there a reversal mechanism? Is the user warned before automated transfers?
8. **Evidence pack legal status unclear** — The ATO has not formally recognised cryptographically signed evidence packs as a compliance documentation standard. The evidentiary value of these packs in an audit or legal proceeding is untested. They may be treated as supporting documentation (helpful) or they may be disregarded in favour of ATO's own records (unhelpful).
9. **Marketing claims may constitute tax advice** — If the system tells a user "you owe $4,200 in PAYGW this quarter," this could be characterised as tax advice rather than a calculation. The distinction is legally significant and depends on context, presentation, and the degree of personalised recommendation.
10. **No client authorisation workflow** — For the platform to access a client's ATO records (future SBR integration), client authorisation through the ATO's agent linking process is required. No evidence that this workflow has been designed or planned.

---

## 8. Approval Conditions

### Technical Requirements

| # | Requirement | Standard | Evidence Required |
|---|-------------|----------|-------------------|
| 1 | **Pass ATO conformance test packs for PAYGW, GST, Super** | ATO DSP Operational Framework | Test results showing 100% pass rate against official test scenarios |
| 2 | **SBR XML generation validated against ATO schema** | SBR SDK conformance | Sample BAS lodgement XML validated by ATO sandbox |
| 3 | **Independent penetration test — no critical or high findings unresolved** | ISO 27001 A.18.2.3 | Penetration test report from CREST-accredited assessor |
| 4 | **Encryption at rest and in transit documented and verified** | Privacy Act 1988, ATO DSP | Encryption specification document + independent verification |
| 5 | **Multi-tenancy isolation independently verified** | ATO DSP, SOC 2 CC6.1 | Test results showing cross-tenant data access is impossible |
| 6 | **Backup and recovery tested with documented RTO/RPO** | ISO 27001 A.12.3.1 | Backup test report with recovery time measurements |
| 7 | **Logging and monitoring with tamper-evident storage** | ISO 27001 A.12.4, SOC 2 CC7.2 | Architecture diagram showing log pipeline and retention |
| 8 | **API rate limiting and abuse prevention** | OWASP API Security Top 10 | Configuration documentation + load test results |

### Governance Requirements

| # | Requirement | Standard | Evidence Required |
|---|-------------|----------|-------------------|
| 9 | **Documented Information Security Management System (ISMS)** | ISO 27001 | ISMS scope statement, risk register, Statement of Applicability |
| 10 | **Incident response plan with tested communication procedures** | ISO 27001 A.16.1 | Written plan + evidence of tabletop exercise |
| 11 | **Change management procedure with peer review** | ISO 27001 A.12.1.2 | Change management policy + evidence of implementation |
| 12 | **Legislative update monitoring and deployment procedure** | ATO DSP | Written procedure with roles, timelines, testing requirements |
| 13 | **Data retention and disposal policy** | APPs 4, 11 | Written policy aligned with ATO record-keeping requirements |
| 14 | **Staff background checks and access control** | ISO 27001 A.7.1 | HR policy (applicable when staff > 1) |
| 15 | **Business continuity plan with minimum 2 operational staff** | ISO 27001 A.17.1 | Written BCP with tested scenarios |

### Legal Requirements

| # | Requirement | Standard | Evidence Required |
|---|-------------|----------|-------------------|
| 16 | **Terms of Service reviewed by lawyer specialising in financial services** | Consumer Law, Privacy Act | Signed legal opinion on ToS adequacy |
| 17 | **Privacy Policy compliant with Australian Privacy Principles** | Privacy Act 1988 | Privacy Policy document + PIA |
| 18 | **Professional Indemnity Insurance ($2M+ coverage)** | Industry standard | Certificate of currency |
| 19 | **Cyber Liability Insurance** | Industry standard | Certificate of currency |
| 20 | **TPB compliance assessment (are services provided "BAS services"?)** | Tax Agent Services Act 2009 | Legal opinion on regulatory classification |
| 21 | **Limitation of liability clauses adequate for tax calculation errors** | Consumer Law | Clause-specific legal opinion |

---

## 9. Certification Path

### Likely Required Accreditation Pathway

#### Phase 1: Legal Foundation (Months 1-2)

1. **Obtain legal opinion on TPB classification** — Determine whether the platform's services constitute "BAS services" under the Tax Agent Services Act 2009. If yes, arrange formal relationship with a registered tax agent or apply for TPB registration.
2. **Draft and execute Terms of Service** — Must include limitation of liability, disclaimer of tax advice, data handling terms, and service level expectations.
3. **Complete Privacy Impact Assessment** — Required before processing real tax data at scale.
4. **Obtain PI and Cyber insurance** — Non-negotiable for commercial operation.

#### Phase 2: Technical Certification (Months 3-8)

5. **Run ATO conformance test packs** — PAYGW, GST, Super. Must achieve 100% pass rate. Any failures require code fixes and re-testing.
6. **Independent penetration test** — Engage CREST-accredited assessor. Budget $15-30k. Remediate all critical and high findings.
7. **Begin ISO 27001 or SOC 2 Type 1 preparation** — Document ISMS, conduct risk assessment, implement required controls, prepare for certification audit. Typical timeline: 6-9 months from start.

#### Phase 3: ATO Engagement (Months 6-12)

8. **Apply for ATO DSP registration** — Submit application through the ATO's DSP operational framework. Expect 3-6 months for assessment.
9. **Implement SBR XML generation** — Develop and test SBR-formatted BAS lodgement against ATO sandbox. This is the largest technical undertaking (estimated 3-6 months development).
10. **Complete ATO conformance testing for SBR** — ATO reviews and validates SBR submissions against their conformance requirements.
11. **Obtain DSP certification** — Formal recognition as an ATO-approved Digital Service Provider.

#### Phase 4: Ongoing Compliance (Annually)

12. **Annual DSP attestation** — Re-certify DSP status with the ATO annually.
13. **Annual penetration test** — Required by ISO 27001 and SOC 2.
14. **Annual ISO 27001 surveillance audit** or **SOC 2 Type 2 report** — Ongoing certification maintenance.
15. **Legislative update validation** — Test and deploy new rates within 30 days of ATO publication.

### Estimated Total Cost

| Item | Cost | Timeline |
|------|------|----------|
| Legal (ToS, privacy, TPB opinion) | $20-40k | Months 1-2 |
| Insurance (PI + Cyber) | $10-25k/year | Month 1 |
| Penetration test | $15-30k | Month 3-4 |
| ISO 27001 / SOC 2 certification | $30-60k | Months 3-9 |
| SBR development | $50-100k (developer time) | Months 4-10 |
| ATO DSP registration | $10-20k (developer time) | Months 6-12 |
| **Total first-year certification cost** | **$135-275k** | **12 months** |

### Critical Path

SBR conformance is the longest-lead item and is on the critical path for full regulatory approval. Without SBR, the platform cannot lodge BAS electronically, which limits it to a "preparation-only" tool. This is commercially viable but significantly less compelling than end-to-end lodgement.

The recommended approach is to operate as a BAS preparation tool (no SBR required) while developing SBR capability in parallel. This allows the platform to generate revenue and establish credibility while the longer-term certification pathway progresses.

---

## Panel Summary

ClearCompliance demonstrates the architectural foundations of a compliance-grade system — deterministic calculations, immutable records, cryptographic evidence, and multi-tenant isolation. These are the correct design patterns. They are implemented with evident skill and thoroughness.

What is missing is everything around the code: governance, certification, legal protection, operational resilience, and independent verification. A compliance platform is not compliant because its code is good. It is compliant because an independent authority has examined its code, its operations, its governance, and its people — and determined that they meet a defined standard.

The path from current state to regulator-grade status is approximately 12 months and $135-275k. This is achievable but requires the operator to dedicate significant resources to non-development activities: legal, insurance, documentation, certification, and ATO engagement. For a solo founder who has spent 100% of their time on code, this transition from builder to operator is the real challenge ahead.
