# REGULATORY AUDIT ASSESSMENT — APGMS

**OFFICIAL REGULATORY ASSESSMENT REPORT**

**System Under Review:** APGMS — Automated PAYGW & GST Management System (ClearCompliance v1.43.0)
**Assessment Date:** 2 March 2026
**Assessor:** Senior Regulatory Auditor (adversarial review)
**Classification:** Regulatory Assessment — Final
**Methodology:** Full codebase inspection, documentation review, adversarial disqualification attempt

---

## SECTION A — FATAL FLAWS

### A-1. No External Validation of Tax Calculation Correctness

The system has never been tested against ATO-published conformance test packs (NAT 1004 sample calculations). The conformance tests in `packages/plugins/src/__tests__/conformance/paygw-conformance.test.ts` are **developer-authored test scenarios**, not ATO-provided test vectors. The test comments state "Test scenarios derived from ATO-published examples" but the calculations are hand-computed by the developer and rounded with `toBeCloseTo()` tolerance, not matched against authoritative ATO outputs.

**Regulatory significance:** A court or ATO auditor would ask: "How do you know your coefficient implementation produces the same output as the ATO's own calculator?" The answer is: "The developer checked their own math." This is insufficient for compliance-grade classification. The ATO publishes sample calculation worksheets that could serve as independent verification. These have not been used.

**Verdict: FATAL.** No independent authority has verified calculation correctness.

### A-2. No TPB Registration or Formal TASA Compliance Posture

The system's own internal audit (`docs/compliance/TAX_LAW_SUFFICIENCY_AUDIT_2026-02-24.md`) rates TASA 2009/TPB compliance as **RED** — the only RED rating in the entire assessment. The system prepares BAS returns, populates BAS fields, and provides an AI chatbot that answers tax compliance questions. Under TASA 2009 s90-5(1), providing a service that a person could "reasonably be expected to rely on" for satisfying tax obligations may constitute a "tax agent service" or "BAS service" requiring TPB registration.

No external legal opinion has been obtained on this classification (see `docs/LEGAL_OPINIONS_REQUIRED.md` — Opinion 4 flagged as "most urgent", still "awaiting external counsel engagement"). The system documents itself acknowledge this is a binary gate that must be passed before commercial launch.

**Regulatory significance:** Operating as a BAS service provider without TPB registration exposes the entity to $412,500 per contravention (body corporate). The AI chatbot providing compliance guidance amplifies this risk.

**Verdict: FATAL.** Unresolved regulatory classification with maximum penalty exposure.

### A-3. AI Chatbot Provides Unregulated Tax Guidance

The compliance chatbot (`apps/api-gateway/src/routes/ai.ts`, `apps/api-gateway/src/services/aiService.ts`) uses Claude (Anthropic) to answer user questions about their "tax compliance position" using their actual financial data. While a disclaimer states "does not constitute tax, financial, or legal advice," the functional reality is that a user asks "do I need to register for GST?" or "how much PAYGW should I withhold?" and receives an answer.

Under TASA 2009, a disclaimer does not override the functional nature of the service. If users reasonably rely on chatbot outputs to satisfy tax obligations, the service may constitute a tax agent service regardless of disclaimers. The AI Transparency Report (`docs/ai/AI_TRANSPARENCY_REPORT.md`) itself acknowledges: "May provide incorrect or outdated regulatory guidance."

**Regulatory significance:** The TPB has not ruled on AI-generated tax guidance. Operating in undefined regulatory space with penalty exposure of $412,500 per contravention is not a defensible compliance posture.

**Verdict: FATAL.** AI-generated tax guidance without resolved TPB classification.

---

## SECTION B — SERIOUS RISKS

### B-1. Knowledge Corpus Is Not Sourced From Authoritative Machine-Readable Data

The tax coefficient tables, rates, and thresholds in `packages/plugins/src/au-2025/index.ts` (and prior years) are **manually transcribed** from ATO publications into TypeScript source code. There is no automated pipeline that ingests ATO-published data. The comment "ATO-published data sourced from: NAT 1004 Schedule 1" means a developer read a document and typed numbers into code.

Manual transcription is error-prone. A single mistyped coefficient (e.g., `0.3227` vs `0.3327`) would produce incorrect withholding for every employee in the affected bracket. The system's SHA-256 checksums verify internal consistency (the data hasn't changed since last build) but cannot verify correctness against the ATO source.

**Regulatory significance:** A regulator would ask: "Show me the chain of custody from ATO publication to your system's coefficient table." The answer is: "A developer typed it." There is no automated verification, no diff against ATO source, no four-eyes review.

### B-2. GIC Rate Is Hardcoded and Not Automatically Updated

The General Interest Charge rate in `penaltyConfig` (`packages/plugins/src/au-2025/index.ts:410`) is hardcoded to `0.1122` (11.22%) with `gicEffectiveFrom: '2026-01-01'`. GIC rates change quarterly (they are base interest rate + 7%). When the RBA changes the cash rate, the GIC rate changes in the next quarter.

There is no mechanism to automatically update GIC rates. The `atoMonitorService` exists but the docs acknowledge it has no measured SLAs and no automated PR pipeline. A user relying on the system's penalty calculations during a period where the GIC rate has changed but the plugin has not been updated would receive incorrect penalty amounts.

### B-3. No SBR/ATO Electronic Lodgment Integration

The system cannot lodge BAS returns electronically. `apps/api-gateway/src/routes/sbr.ts` exists with STP Phase 2 and SBR2 XML serialisation but ATO integration status is documented as "5% (type definitions only)" in the hostile stress test (`docs/assessments/HOSTILE-STRESS-TEST.md`). This means the system prepares a BAS but the user must manually transfer the values to the ATO Business Portal or provide them to their BAS agent.

**Regulatory significance:** A system that cannot complete the lodgment workflow is a calculator, not a compliance system. The evidentiary value of evidence packs is diminished when the final lodgment step occurs outside the system's control.

### B-4. Connector Integrations Are Mock/Partial

The system's value proposition depends on automated data ingestion from accounting software (Xero, MYOB, QuickBooks) and payroll systems (KeyPay, Employment Hero). The system's own assessments document:
- Xero: 70% (untested against real API)
- MYOB: 60% (pagination TODO)
- QuickBooks: 55% (response mapping issues)
- PayTo: 0% (mock)
- ATO: 5% (type definitions only)

Without working integrations, all data must be manually entered. Manual data entry introduces transcription errors that the deterministic engine will faithfully propagate. The evidence pack will then contain a cryptographically signed record of incorrect data.

### B-5. No Professional Indemnity or Cyber Liability Insurance

`docs/LEGAL_OPINIONS_REQUIRED.md` and `docs/assessments/HOSTILE-STRESS-TEST.md` confirm no PI or cyber liability insurance exists. For a system handling tax compliance data, operating without insurance is a material risk factor that any regulator, court, or external auditor would flag.

### B-6. Plugin Version Gaps — FTC Rates Change Mid-Year

Fuel Tax Credits rates change twice per year (February and August) due to CPI indexation and fuel excise adjustments. The system's plugin model operates on an annual basis (e.g., `au-2025` covers 1 July 2025 to 30 June 2026). The FTC configuration in `ftcConfig` has a single `effectiveFrom` date.

There is no mechanism to handle mid-year rate changes for FTC (or any other mid-year changes like quarterly GIC rates). The system would cite outdated FTC rates for approximately 6 months of every financial year.

---

## SECTION C — MINOR RISKS

### C-1. Evidence Pack Signatures Use NONE Algorithm in Development

`packages/shared/src/evidence/verifier.ts:335-339` shows that when `manifest.signature.algorithm === 'NONE'`, the signature check returns status `'SKIP'`. If evidence packs are generated in development mode with `algorithm: NONE`, they have zero probative value. There is no mechanism to prevent NONE-signed packs from being presented to regulators.

### C-2. PAYGW Only Implements Scale 1 and Scale 2

The ATO NAT 1004 defines 6 scales:
- Scale 1: No tax-free threshold
- Scale 2: Tax-free threshold claimed
- Scale 3: Foreign residents
- Scale 4: Tax-free threshold not claimed and has STSL
- Scale 5: Working holiday makers
- Scale 6: Housekeeper scale (rare)

The system implements Scale 1 and Scale 2 only. Scale 3 (foreign residents), Scale 4 (no TFT with STSL), and Scale 5 (working holiday makers) are not implemented. Employers with foreign resident employees or working holiday makers cannot use this system correctly.

### C-3. No Mixed-Supply GST Apportionment

The GST calculator handles standard-rated, GST-free, and input-taxed supplies as discrete categories. There is no mixed-supply apportionment logic per GST Act Division 11 and Division 129. Businesses that make both taxable and input-taxed supplies (common in financial services and property) cannot calculate correct input tax credit entitlements.

### C-4. Conformance Test Rounding Tolerance

The PAYGW conformance tests use `toBeCloseTo(expected, 1)` which allows a tolerance of 0.05. ATO withholding amounts are specified to exact cents. A $0.04 rounding difference across thousands of payroll runs in a year could accumulate to material discrepancies. The tests should verify exact-cent accuracy, not approximate accuracy.

### C-5. No Div 293 Super Tax

High-income earners (>$250,000) are liable for Division 293 additional super tax of 15%. The system does not calculate or track Div 293 obligations. While this is primarily an individual obligation, the system's comprehensive tax coverage claims (9 tax types) create an expectation that high-income super tax is addressed.

---

## SECTION D — MISSING MATERIALS

### D-1. Missing From Knowledge Corpus

| Category | Status | Impact |
|----------|--------|--------|
| ATO Taxation Rulings (TRs) | **Not included** | Cannot cite binding rulings on ambiguous provisions |
| ATO Practical Compliance Guidelines (PCGs) | **Not included** | Cannot apply safe harbour positions |
| ATO Taxpayer Alerts (TAs) | **Not included** | Cannot warn users of aggressive positions |
| ATO Interpretive Decisions (ATOIDs) | **Not included** | Cannot reference ATO's position on specific fact patterns |
| TPB Interpretive Guidelines (TPB(I)) | **Not included** | Cannot cite TPB(I) 09/2014 (software tool classification) which the system itself relies on |
| Federal Court / AAT case law | **Not included** | Cannot cite judicial interpretations of ambiguous statutory provisions |
| Legislative instruments (SLIs) | **Not directly included** | Withholding schedules are derived from SLIs but the instruments themselves are not referenced |
| ATO NAT 1004 conformance test packs | **Not included** | Cannot demonstrate calculation accuracy against authoritative test vectors |
| STSL (Schedule 8) test scenarios | **Not included** | Cannot demonstrate STSL calculation accuracy |
| FBT benefit category valuations | **Not included** | FBT rate/gross-up only; no benefit-specific calculation |
| Penalty remission factors (PS LA 2011/12) | **Not included** | System shows penalties but cannot model remission applications |

### D-2. Missing Security Certifications

| Certification | Status |
|--------------|--------|
| SOC 2 Type I | Not obtained (readiness assessment only) |
| SOC 2 Type II | Not obtained |
| ISO 27001:2022 | Not obtained (ISMS scope statement drafted) |
| ATO DSP Registration | Not obtained |
| CREST/external penetration test | Not obtained (RFP prepared) |
| IRAP assessment (if government use) | Not obtained |

---

## SECTION E — STRUCTURAL WEAKNESSES

### E-1. Determinism Boundary Is Not Airtight

The system claims a clear separation between deterministic calculations and AI/LLM-generated explanations. However:

1. The AI chatbot (`aiService.ts`) has access to the user's organisation data including compliance status, obligation states, and period states. Its responses are contextual — it doesn't just explain rules, it applies them to user data.
2. The AI categorisation feature suggests ledger entry types for bank transactions. If a user accepts an AI-suggested categorisation, the deterministic engine then calculates tax on that categorised amount. The AI influence propagates through the deterministic pipeline.
3. There is no flag or metadata on ledger entries indicating whether the categorisation was human-determined or AI-suggested. A regulator reconstructing the decision chain would have no way to distinguish human from AI categorisation.

### E-2. Single-Author Codebase

Every line of code, every test, every document, every assessment was written by one person. This eliminates adversarial review, four-eyes principle, and independent verification. The system's own hostile stress test (`docs/assessments/HOSTILE-STRESS-TEST.md`) extensively documents this risk. From a regulatory perspective, a compliance system without independent code review fails the "reasonable steps" standard for software quality assurance.

### E-3. No Production Usage Data

The system has zero production users. All testing is against synthetic/demo data. No real BAS has been prepared, no real employer's withholding has been calculated, no real GST return has been generated. The system's accuracy claims are theoretical. A regulator would require production validation before accepting the system as compliance-grade.

### E-4. Plugin Update Lag Window

When the ATO publishes new rates (e.g., new SG rate, new HELP thresholds, new GIC rate), the system requires a developer to:
1. Read the ATO publication
2. Manually update the plugin TypeScript file
3. Recompute checksums
4. Release a new version

There is no SLA for this process. The `getExpiryWarnings()` method in `packages/plugins/src/loader.ts:128-153` provides expiry warnings but this is reactive, not proactive. During the lag window, the system would cite outdated rates. The system's own assessment rates the update pipeline as AMBER and notes "no measured SLAs, no automated PR pipeline."

### E-5. Penalty Configuration Is Point-in-Time

The `penaltyConfig` GIC rate is hardcoded per quarter. Between quarterly GIC rate publications, the rate is static. If the RBA makes an emergency rate change (as occurred in 2020 and 2022), the system's GIC calculations would be incorrect until manually updated.

---

## SECTION F — REQUIRED CORRECTIONS BEFORE APPROVAL

### Mandatory (Must complete before any regulatory approval):

1. **Obtain external legal opinion on TASA/TPB classification** (Opinion 4 from `docs/LEGAL_OPINIONS_REQUIRED.md`). Until this is resolved, the system's fundamental regulatory status is unknown.

2. **Validate all tax calculations against ATO conformance test packs.** Obtain ATO-published NAT 1004 sample calculations and verify the system produces identical outputs to exact-cent precision. Document results in a signed conformance report.

3. **Implement AI categorisation provenance.** Every ledger entry must record whether the categorisation was human-selected or AI-suggested, preserving the decision chain for regulator reconstruction.

4. **Obtain at minimum SOC 2 Type I certification or equivalent independent security assessment.**

5. **Obtain Professional Indemnity and Cyber Liability insurance** appropriate for a tax compliance platform.

6. **Implement mid-year rate change handling** for FTC rates, GIC rates, and any other parameters that change more frequently than annually.

7. **Add remaining PAYGW scales** (Scale 3: foreign residents, Scale 4: no TFT with STSL, Scale 5: working holiday makers) or explicitly document and enforce that these employee types cannot be processed.

8. **Independent code review of all tax calculation modules** by a qualified person who did not write the original code.

### Strongly Recommended:

9. Implement automated ingestion pipeline from ATO-published rate tables (machine-readable where available) to eliminate manual transcription risk.

10. Integrate with ATO conformance testing infrastructure or develop property-based tests that verify calculation invariants across random input distributions.

11. Establish measured SLAs for rate update lag window (e.g., new ATO rates reflected in system within 48 hours of publication).

12. Commission an independent BAS agent to verify system outputs against manual calculations for representative scenarios.

13. Resolve AFSL, AML/CTF, and Banking Act opinions (Opinions 1-3 from `docs/LEGAL_OPINIONS_REQUIRED.md`).

---

## FINAL VERDICT

# REJECTED

**Justification:**

Three fatal flaws independently warrant rejection:

1. **No independent verification of tax calculation accuracy.** The system's calculations have never been validated against ATO conformance test packs or verified by an independent domain expert. Self-authored tests using developer-computed expected values do not constitute independent verification. A compliance-grade system must demonstrate calculation accuracy against authoritative reference data.

2. **Unresolved TASA 2009 regulatory classification.** The system's own documents rate this as RED and identify it as the highest-priority legal opinion required before commercial launch. Until an external legal opinion confirms the system is a "software tool" under TPB(I) 09/2014 and not a "BAS service" under s90-10, the system cannot be approved as compliant. Operating with $412,500-per-contravention exposure on an unresolved classification question is not defensible.

3. **AI chatbot provides tax guidance without resolved regulatory status.** The chatbot functionally answers tax compliance questions using user data. Regardless of disclaimers, this may constitute a tax agent service under TASA 2009. The regulator cannot approve a system whose core feature may itself be unlawful.

**Mitigating observations (not sufficient to change verdict):**

The system demonstrates material strengths that, if the fatal flaws were remediated, could support a CONDITIONALLY APPROVED rating:

- The plugin architecture with per-year versioning, SHA-256 checksums, and effective date ranges is a sound structural approach to version integrity
- Hash-chained audit logs with Ed25519-signed evidence packs provide genuine tamper-detection capability
- Integer-cent arithmetic eliminates floating-point rounding drift
- The deterministic calculation engine is architecturally separated from AI features
- Comprehensive system invariants (11 documented) with enforcement at the ORM layer
- The system's own documentation is unusually thorough and self-critical (the hostile stress test and legal opinions documents demonstrate awareness of weaknesses)
- Multi-tenant isolation with 23+ tenant-scoped models enforced via Prisma middleware
- 5 years of tax year plugins (2021-2025) with coefficient data

**Path to Conditional Approval:**

Address items F-1 through F-8 above. The most critical path item is F-1 (TASA opinion), as an unfavourable opinion would require fundamental product restructuring. F-2 (ATO conformance validation) is the second critical path item. Both can be pursued in parallel.

Upon remediation of all mandatory corrections, a re-assessment should be conducted. The system's structural foundations are sound; the failures are in external validation, regulatory clearance, and independent verification — not in the engineering itself.

---

**Signed:** Senior Regulatory Auditor
**Date:** 2 March 2026
**Assessment ID:** RA-APGMS-2026-001
**Classification:** REJECTED
