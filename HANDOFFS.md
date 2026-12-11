# ClearCompliance — Handoffs

## 30 November 2026 — Security and ATO DSP preparation

**Current branch:** `docs/ato-dsp-and-connector-assurance-2026-11-30`  
**Purpose:** Create an end-to-end, evidence-controlled ATO DSP pathway pack for Aegis by ClearCompliance and align repository status documentation.

### Completed in this workstream
- PR #181 was marked ready and merged into this documentation branch (merge commit `4953c00d26e14b86ce32c460cb05992527c7a2a4`); it is not merged to `main`.
- Created `docs/ato-dsp-pack/` with 13 supporting documents, including registration, product scope, OSF evidence, connector/security, SBR/EVTE, PVT/production, operating model, DPO meeting, action register, source register and TPB boundary.
- Recorded DPO's 26 November response: portal access should work if a new registration ticket is raised.
- Separated proposed sole-trader applicant from the historical company application DSPPT-53522.
- Added warning notices to legacy OSF, Product Register, ATO engagement, ISMS scope and Australian hosting documents.
- Added a seven-perspective internal review record and explicit review limitations.

### Additional work completed in the continuation
- Expanded the canonical pack to 15 documents with dedicated Digital ID/RAM/M2M/CAA and data-flow/privacy-impact runbooks.
- Updated OSF evidence register with a repository-specific audit of hosting, subprocessor, PIA, AI, security architecture, personnel, incident and certification documents.
- Recorded the current ATO API risk rating example for Activity Statement lodgment (Risk Rating 3 / Medium); likely Category B if DSP-controlled SaaS and under 10,000 unique client records, with Category A if above 10,000 or SSP. DPO confirmation remains required.
- Added current connector code inventory and maturity labels; exports are not treated as live provider integrations.
- Added a live provider/region register and an explicit CI evidence blocker.
- Identified and corrected unsafe demo-reset behaviour on the CI remediation branch: reset is restricted to the dedicated demo tenant and immutable audit history is preserved.
- Extended connector tenant-scope remediation to sync-status updates, sync-log creation, credential deletion and secret retrieval; added cross-tenant tests. OAuth callback state expiry/replay and encrypted PKCE verifier storage remain explicit open security actions.

### Next actions
1. Review all created documents for factual accuracy and consistency.
2. Run formatting and documentation checks in CI; correct issues without weakening gates.
3. Complete the seven review lenses iteratively and record unresolved objections.
4. Open a draft PR for the ATO DSP pack.
5. Update the downloadable Word companion with the TPB addendum when data analysis is available; the repository Markdown is the current source of truth.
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
