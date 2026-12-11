# 11 — Review panel, document control and unresolved gates

**Review date:** 30 November 2026  
**Review mode:** Seven structured review lenses applied iteratively to the documentation and source evidence available in this repository and current ATO publications. These are not seven independent external agents, an actual ATO review, legal opinion or certification.

## 1. Iterative review record

### Pass 1 — Initial completeness review

| Lens | Finding | Resolution |
|---|---|---|
| Security | Existing mapping claimed broad compliance without current operational evidence | Replaced with control-by-control evidence register and evidence status definitions |
| Privacy | External AI and offshore processing could undermine an Australian-hosting claim | Explicitly require actual data-flow/region evidence and disable sensitive data egress until verified |
| Adversarial testing | Tenant isolation, OAuth callback state, token writes, webhook replay and shared-login risks need negative tests | Added explicit connector and tenant-isolation acceptance tests |
| QA | ATO response and submission states could be conflated; test evidence needed version and correlation | Added full conformance scenarios and production status semantics |
| ATO/government administration | DSP category and ATO service list cannot be guessed | Added service discovery, API risk-rating and category determination steps for DPO |
| Service design/workflow | Portal access, new applicant identity and prior company ticket were mixed | Separated applicant entity history, new ticket and one-ticket workflow |
| Product/compliance | Legacy docs implied approval and product register endorsement | Corrected terminology and added document control notices |

### Pass 2 — ATO process accuracy

| Issue found | Correction |
|---|---|
| Treating the Product Register as an approval prerequisite/endorsement | Clarified that production access depends on ATO's applicable gates and explicit whitelisting; Product Register is a directory of qualifying commercial products and is not endorsement |
| Treating M2M certificates as universal | Changed to service-specific authentication selection (CAA, machine credentials, Hosted SBR or other ATO-prescribed pattern) |
| Assuming one DSP OSF category | Added category A–E decision table and DPO confirmation gate |
| Assuming one fixed testing sequence | Included EVTE, self-certification, ECT where required, PVT where required and explicit DPO confirmation |
| Treating an existing company ticket as transferable | Made sole-trader registration a new entity question; old ticket is historical context only |

### Pass 3 — Security and evidence integrity

| Issue found | Correction |
|---|---|
| A policy or code file could be mislabelled as implemented | Evidence states now distinguish documented, partial, implemented-unverified, evidenced and ATO accepted |
| Planned hosting could be presented as live residency | Added an explicit design-intent-only notice to the Sydney hosting decision |
| Existing applicant entity was inconsistent | Added notices to legacy OSF, Product Register, ATO engagement and ISMS documents |
| Connector breadth could encourage unsafe integration | Added staged provider roadmap, least-privilege requirements and connector release tests |
| “Lodged” could be displayed before authoritative acceptance | Added explicit submission status semantics and no-false-acceptance release gate |

### Pass 4 — TPB / product-service boundary

The TPB's current guidance confirms that software-only DSP activity and provision of tax agent/BAS agent services are separate questions. Added a dedicated document for TASA/TPB boundaries, software review/verification evidence and the need for TPB/legal review before paid client-specific tax services. The product boundary remains a proposed design decision, not a legal determination.

### Pass 5 — current repository evidence and implementation challenge (30 November 2026)

| Lens | Finding | Resolution / disposition |
|---|---|---|
| ATO/government administration | The ATO API risk ratings page lists “Lodge an activity statement or excise return” as Risk Rating 3 (Medium). For DSP-controlled commercial SaaS this points to Category B if fewer than 10,000 unique client records; Category A if more than 10,000 or an SSP. | Updated service/category discussion. DPO must confirm exact service action, record-count method and product control model before category selection. |
| Security | The Sydney AWS hosting decision is a design document only and explicitly changes no live infrastructure. The subprocessor register is stale and contains planned providers/contracts. | OSF evidence register now treats actual hosting and suppliers as unverified until live configuration and contracts are supplied. |
| Privacy | The PIA is dated February 2026 and still has approval fields pending. The AI service code contains a direct Anthropic API endpoint when enabled; the AWS Bedrock/Sydney proposal is not evidence of migration. | Do not send restricted customer data to external AI. Prove production feature disablement and egress restrictions or implement and verify the approved Australian processing path. Update and sign the PIA. |
| Adversarial testing | Tenant-isolation risks include fail-open RLS policies, non-production header auth and connector lifecycle writes that previously used object IDs without tenant predicates. | PR #178 restricts header mock auth to development/test and narrows demo reset to one dedicated tenant while preserving audit history. PR #180 tenant-qualifies integration, mapping, sync and credential lifecycle writes and sync-log creation. A separate OAuth state-expiry/replay and encrypted-PKCE task remains open. Both await successful CI and real-database verification. |
| QA | The latest GitHub Actions runs are marked failed, but GitHub returned no step details or log URLs for the affected jobs. | No test pass is claimed. CI is a merge blocker until checks execute with accessible logs and pass on the exact head SHA. |
| Service design/workflow | Connector code exports and transport acknowledgements could be mistaken for live provider connections or accepted ATO lodgments. | Added connector maturity labels and explicit status semantics; product UI must distinguish code inventory, sandbox and production states and ATO receipt from acceptance. |
| Product/compliance | Existing provider certification readiness and security architecture documents contain PASS/implemented assertions unsupported by current evidence. | Added document warnings and a detailed evidence audit; historical PASS/Compliant statuses are not accepted without current test/configuration proof. |

**Pass 5 disposition:** the documentation is materially more accurate and evidence-controlled. The product is not approved for OSF submission or production release while the critical technical and operational gates remain open.

## 2. Seven-perspective review disposition

| Perspective | Disposition | Remaining external dependency |
|---|---|---|
| Security | Documentation design accepted for next implementation stage; technical controls remain open | Code remediation, real PostgreSQL tests, independent penetration test, operational evidence |
| Privacy | Documentation design accepted; no sensitive-data AI flow should be enabled yet | Current PIA, actual provider contracts/regions, APP and TFN Rule review |
| Adversarial testing | Test requirements defined; execution not complete | Independent testing and test evidence |
| QA | Lifecycle and test evidence model defined | ATO EVTE, conformance, ECT/PVT test results |
| ATO/government administration | Process mapped to current public ATO/SBR guidance; no official confirmation obtained | DPO determination of entity, scope, category, services and gates |
| Service design/workflow | Registration-to-production workflow and portal hand-offs defined | DPO ticket response and meeting |
| Product/compliance | Claims and maturity boundaries corrected in this pack | Legal/professional review of tax/BAS scope and customer-facing claims |

**No “all happy” or release-ready conclusion is recorded.** The pack is internally coherent enough to take to the DPO as a draft, but it is not complete enough to submit an OSF questionnaire or claim DSP readiness.

## 3. Document precedence

If documents conflict, use this order:

1. Current ATO/SBR service specifications, current OSF questionnaire and written DPO directions.
2. This ATO DSP pack, updated with those directions and evidence.
3. Current source code, deployed configuration and test evidence at the identified release SHA.
4. Other repository policies after their entity, scope, owner, approval and operational evidence have been revalidated.
5. Historical plans, prompt libraries and older self-assessments (reference only).

## 4. Legacy documents requiring full reconciliation

The following files have received warning notices but still require substantive rework before they can be used as current assurance evidence:

- `docs/compliance/dsp-osf-mapping.md`
- `docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md`
- `docs/partnerships/ATO_ENGAGEMENT_GUIDE.md`
- `docs/compliance/ISMS_SCOPE_STATEMENT.md`
- `docs/compliance/AU_HOSTING_DESIGN_DECISION.md`
- `docs/compliance/sub-processor-list.md`
- `docs/compliance/privacy-impact-assessment.md`
- `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md`
- `docs/compliance/PROVIDER_CERTIFICATION_READINESS.md`
- `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md`

Reconciliation must verify current legal applicant, actual personnel, actual deployed environment, real suppliers, control operation, source/test evidence and current ATO requirements. Do not silently carry forward old “DONE”, “PASS” or “Compliant” statuses.

## 5. Conditions before this pack is submitted to the ATO

- [ ] ABN and business name verified from current official register.
- [ ] Portal registration under correct sole-trader identity.
- [ ] DPO has confirmed current application path.
- [ ] Product description and maturity table reviewed against current release.
- [ ] Product scope and ATO services agreed with DPO.
- [ ] No unverified claim of hosting, certification, security control or ATO connectivity.
- [ ] Any attachment containing sensitive information is redacted appropriately and sent only through the nominated secure portal.
- [ ] Applicant has reviewed and approved the final submission.

## 6. Review limits

The panel is a structured internal review exercise. It does not constitute:
- seven separate AI-agent opinions;
- advice or a determination from an ATO officer;
- a legal, tax-agent, privacy or cybersecurity professional opinion;
- independent certification or penetration testing;
- ATO acceptance of a control or product.
