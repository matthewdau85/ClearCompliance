# ATO Digital Service Provider pathway pack — Aegis by ClearCompliance

**Pack date:** 30 November 2026  
**Owner:** Matthew Donovan  
**Applicant intended for the next registration:** Matthew Nicholas Donovan, sole trader — ABN 88 530 452 016 (verify against a current ABR extract before submission)  
**Product:** Aegis by ClearCompliance  
**Prior ATO reference:** DSPPT-53522 — lodged under The Elite Vending Bros Pty Ltd; notifications record it as cancelled on 4 November 2026  
**Status:** Working submission and assurance pack. Not submitted, not approved, not certified and not evidence of ATO acceptance.

## Purpose

This folder is the controlled working pack for progressing Aegis through the ATO Digital Service Provider (DSP) process from entity registration to product-specific production access and ongoing operation. It is designed to be completed with the Digital Partnership Office (DPO), not to substitute for the ATO's directions or its current questionnaire/specifications.

**Use this pack as the source of truth for DSP preparation.** Older ATO/DSP documents elsewhere in the repository contain stale applicant details and unsupported “done/compliant” statements. They are historical until reconciled against current code, actual operating evidence and this pack.

## Current position — one-page summary

1. The DPO replied on 25 November 2026 that portal access should now work if a **new registration ticket** is raised. It asked that additional questions be placed in that ticket. [Open the ATO registration ticket](https://developer.sbr.gov.au/portal/servicedesk/customer/portal/1/create/18).
2. The previous DSPPT-53522 application was under The Elite Vending Bros Pty Ltd, not the proposed sole-trader applicant. Ask the DPO whether a fresh entity registration is required and how the prior reference should be cross-referenced. Do not represent the old company application as the sole-trader application.
3. The product is a prototype/pre-production SaaS concept. Repository interfaces, mock connectors, calculators, monitoring of public ATO web pages, and STP/BAS service code do **not** prove a live ATO connection, EVTE completion, OSF acceptance, PVT completion or production whitelisting.
4. The intended product is commercial and cloud/SaaS-oriented. The likely DSP-controlled product categories are A, B or C, but the ATO must confirm the category after considering actual ATO services/API risk ratings, control model, record volumes and any SSP role.
5. No live ATO taxpayer data or production ATO transmission is authorised by this pack.

## Documents

| File | Purpose |
|---|---|
| [01 — Current position and entity](01_CURRENT_POSITION_AND_ENTITY.md) | Applicant history, legal entity distinction, facts to verify |
| [02 — Registration ticket and application draft](02_REGISTRATION_SUBMISSION.md) | Copy-ready new ticket text and registration checklist |
| [03 — Product scope and service selection](03_PRODUCT_SCOPE_AND_SERVICE_SELECTION.md) | Product description, ATO scope analysis, API/service decisions |
| [04 — OSF evidence register](04_OSF_EVIDENCE_REGISTER.md) | ATO controls, evidence required, current gaps and sign-off |
| [05 — Security, privacy and connector standard](05_SECURITY_PRIVACY_AND_CONNECTORS.md) | Technical controls, secure third-party connector baseline, AI data controls |
| [06 — SBR, EVTE and conformance plan](06_SBR_EVTE_CONFORMANCE_PLAN.md) | Specifications, implementation, test and self-certification gates |
| [07 — PVT, production access and go-live](07_PVT_PRODUCTION_GO_LIVE.md) | Production verification, whitelisting and release controls |
| [08 — Operating model and ongoing assurance](08_OPERATING_MODEL_AND_ASSURANCE.md) | Incident, change, annual review, support and evidence retention |
| [09 — DPO meeting pack](09_DPO_MEETING_PACK.md) | Agenda, questions and meeting notes template |
| [10 — Master action register](10_MASTER_ACTION_REGISTER.md) | Sequenced actions, owners, evidence and exit criteria |
| [11 — Review and document control](11_REVIEW_AND_DOCUMENT_CONTROL.md) | Iterative seven-perspective review, limitations and legacy document controls |
| [12 — Official source register](12_OFFICIAL_SOURCE_REGISTER.md) | Public ATO/SBR sources and correspondence basis |
| [13 — TPB and tax-service boundaries](13_TPB_AND_TAX_SERVICE_BOUNDARIES.md) | Separate TPB registration boundary and required software verification workflow |
| [14 — Digital ID, RAM, machine credentials and CAA](14_DIGITAL_ID_RAM_M2M_CAA_RUNBOOK.md) | Portal access, M2M credential custody, Software ID and cloud authorisation |
| [15 — Data flow and privacy impact](15_DATA_FLOW_AND_PRIVACY_IMPACT.md) | Conceptual data-flow model, data categories, AI and provider-region assessment |

## Process at a glance

1. Confirm the applicant entity, ABN, business name and myID/RAM authority.
2. Raise the new registration ticket in Online services for DSPs and cross-reference DSPPT-53522.
3. Obtain DPO confirmation of product scope, ATO services, API risk ratings, DSP OSF category, product ID process and any additional registration information.
4. Obtain access to the relevant specifications, service artefacts, EVTE and test credentials.
5. Complete the product-specific design, implementation and internal verification.
6. Complete the current DSP OSF questionnaire and attach evidence for every applicable control.
7. Complete the relevant SBR conformance/self-certification and any Extended Conformance Testing the ATO requires.
8. Complete PVT where required, under the ATO's authorised process.
9. Obtain explicit written production authorisation/whitelisting and the production product ID.
10. Release with operational monitoring, support, incident response, change control and ongoing assurance.

The ATO describes the high-level sequence as DSP registration, development against ATO specifications and test environments, OSF questionnaire/evidence, PVT (and in some cases Extended Conformance Testing), then production whitelisting. The precise sequence and gates must be confirmed for the services selected.

## Non-negotiable evidence rules

- A document existing in GitHub is not proof that its control operates.
- A test file is not proof that the test passed in CI or against a real PostgreSQL/ATO test environment.
- A connector class or mock adapter is not a live provider integration.
- A self-assessment is not independent certification.
- SBR self-certification is not ATO approval or endorsement.
- A Product Register listing is not an ATO recommendation or guarantee.
- Never put credentials, product IDs, private keys, taxpayer records or unredacted security evidence in this repository.
- Do not submit invented policies, fabricated logs, assumed hosting regions, or unsupported “compliant” answers.

## Official ATO/SBR references

- [ATO — Getting started](https://softwaredevelopers.ato.gov.au/getting_started)
- [ATO — Meeting the requirements](https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements)
- [ATO — Requirements for products and services](https://softwaredevelopers.ato.gov.au/RequirementsforDSPs)
- [ATO — Scope of the DSP OSF](https://softwaredevelopers.ato.gov.au/operational_framework/scope-dsp-operational-security-framework)
- [ATO — API risk ratings](https://softwaredevelopers.ato.gov.au/APIriskratings)
- [ATO — Online services for DSPs](https://softwaredevelopers.ato.gov.au/OnlineservicesforDSPs)
- [SBR — Software development steps](https://www.sbr.gov.au/digital-service-providers/software-development-steps)
- [ATO — Product Register](https://softwaredevelopers.ato.gov.au/product-register)
- [ABN Lookup](https://abr.business.gov.au/)

**Review rule:** Re-check all official sources and the current OSF questionnaire in Online services for DSPs immediately before submission. The ATO may update specifications, questionnaire versions, service requirements and process steps.
