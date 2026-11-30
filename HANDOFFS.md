# ClearCompliance — Handoffs

## 30 November 2026 — Security and ATO DSP preparation

**Current branch:** `docs/ato-dsp-complete-pack-2026-11-30`  
**Purpose:** Create an end-to-end, evidence-controlled ATO DSP pathway pack for Aegis by ClearCompliance and align repository status documentation.

### Completed in this workstream
- Opened draft PR #181: https://github.com/matthewdau85/ClearCompliance/pull/181
- Created `docs/ato-dsp-pack/` with 13 supporting documents, including registration, product scope, OSF evidence, connector/security, SBR/EVTE, PVT/production, operating model, DPO meeting, action register, source register and TPB boundary.
- Recorded DPO's 26 November response: portal access should work if a new registration ticket is raised.
- Separated proposed sole-trader applicant from the historical company application DSPPT-53522.
- Added warning notices to legacy OSF, Product Register, ATO engagement, ISMS scope and Australian hosting documents.
- Added a seven-perspective internal review record and explicit review limitations.

### Next actions
1. Review all created documents for factual accuracy and consistency.
2. Run formatting and documentation checks in CI; correct issues without weakening gates.
3. Complete the seven review lenses iteratively and record unresolved objections.
4. Open a draft PR for the ATO DSP pack.
5. Prepare a downloadable/printable submission pack after the repository content is stable.
6. Confirm ABN and business-name facts, then the applicant can lodge the new DPO ticket.
7. Await DPO decisions before finalising service selection, OSF category, authentication and conformance sequence.

### External dependencies
- DPO confirmation of sole-trader registration path.
- Current ATO OSF questionnaire and service specifications from Online services for DSPs.
- DPO determination of product scope, API risk ratings and OSF category.
- Actual infrastructure, supplier, privacy and security evidence.
- Independent security assessment and any certification required for the confirmed category.

### Do not
- Claim ATO approval or production readiness.
- Treat old self-assessment documents as proof.
- Send secrets or real taxpayer data in GitHub.
- Merge or deploy until CI and reviews pass.
