# ATO DSP Master Pack — Aegis by ClearCompliance

**Prepared:** 30 November 2026  
**Applicant intended:** Matthew Nicholas Donovan, sole trader  
**ABN intended:** 88 530 452 016  
**Product:** ClearCompliance Aegis (APGMS — Automated Payment and GST Management System)  
**Status:** Working application pack; not submitted, not approved, and not evidence of ATO registration.

## 1. Executive position

The intended applicant is the sole-trader business associated with ABN **88 530 452 016**. The earlier ATO request **DSPPT-53522** was lodged under **The Elite Vending Bros Pty Ltd (ABN 61 689 875 992)** and was later marked Cancelled. It is not evidence of an approved DSP registration for Aegis or for the sole-trader applicant.

On 25 November 2026 the Digital Partnership Office (DPO) replied that portal access should now work and directed the applicant to raise a **new registration ticket** at:
https://developer.sbr.gov.au/portal/servicedesk/customer/portal/1/create/18

The DPO requested that additional questions be added to the new registration ticket, as Online services for DSPs is its preferred communication channel. Accordingly, the next procedural step is to use the restored portal access and lodge a fresh request under the correct sole-trader identity. Do not attempt to continue the old company application as though it were the same legal applicant.

## 2. Identity and applicant details

| Field | Draft value / required check |
|---|---|
| Applicant / individual | Matthew Nicholas Donovan |
| Applicant capacity | Sole trader |
| Intended ABN | 88 530 452 016 |
| ABR entity legal name | **Must copy exactly from a fresh ABN Lookup / ABR extract before submission** |
| ABN status | **Verify active immediately before submission** |
| GST registration | **Verify current status; do not assume** |
| Registered business name | **Confirm whether “ClearCompliance” and/or “Aegis” is registered to this ABN** |
| Product / trading identity | ClearCompliance Aegis |
| Product expansion | APGMS — Automated Payment and GST Management System |
| Website | https://aegis.clearcompliance.com.au (verify live ownership and current content before submission) |
| Applicant email | Use the email address registered to the myID/RAM profile and accepted by the ATO portal |
| Applicant role | Sole-trader proprietor / product owner |
| ACN | Not applicable if the applicant is a sole trader; do not enter the former company ACN |
| Registered address / business address | Copy from current ABR/ATO records or enter through the secure portal as requested |

**Identity rule:** the legal applicant must be the ABR entity associated with the ABN. “ClearCompliance Aegis” is the product/brand description; it does not replace the legal applicant name. Do not use The Elite Vending Bros Pty Ltd or its ABN in the new sole-trader application.

Before submission, obtain a current ABN Lookup result and check the entity name, entity type, ABN status, GST status and registered business names. ABN Lookup is a public view and may not contain all non-public ABR details.

## 3. Proposed product and initial scope

**Product description (draft):**

> ClearCompliance Aegis (APGMS) is an Australian-developed cloud software product intended to help businesses and their authorised professional advisers manage GST and other business tax-compliance workflows. The product is being developed to support activity-statement preparation, validation and evidence management, with a proposed future capability to interact with ATO digital services through the applicable Standard Business Reporting (SBR) and ATO authentication/authorisation pathways. The current application seeks registration and access to the relevant non-production developer resources and External Vendor Testing Environment (EVTE) so that the product scope, specifications and conformance requirements can be confirmed with the Digital Partnership Office. No claim is made that the product is currently approved, certified, whitelisted or authorised to lodge in production.

**Initial ATO service to scope with DPO:** Activity Statements / BAS (preparation, validation and future lodgment via the current applicable SBR service).

**Not included in this first scope unless DPO advises otherwise:** STP Phase 2, SuperStream, income-tax return lodgment, tax-agent representation, payment initiation, ATO account access/monitoring, refunds or bank-detail changes.

**Intended users:** Australian small businesses and, where the product's role and permissions permit, their separately authorised registered tax/BAS agents or other professional advisers. The product will not represent itself as a registered tax agent or BAS agent.

**Development status:** codebase and prototype exist; live ATO production connectivity, product-specific EVTE conformance, production verification testing and production whitelisting are not evidenced by this pack.

## 4. ATO pathway — gate-by-gate

1. **Correct applicant and portal access**
   - Sign in using myID.
   - Ensure the sole-trader ABN is linked in RAM as required.
   - For Online services for DSPs, ensure the RAM agency access is specifically “Online services for digital partners” (not merely ATO access).
   - Submit a new DSP registration ticket under the sole-trader identity.
   - Ask DPO to confirm whether the product should be registered initially for Activity Statements/BAS only and which service/API risk rating applies.

2. **DSP registration and development access**
   - Complete the registration form and supply accurate applicant, business, product and website details.
   - Obtain confirmation of registration and access to the DSP hub, specifications, support channel and relevant EVTE Product ID.
   - Keep any EVT Product ID confidential and use it only for test environments.

3. **Scope and architecture confirmation**
   - Identify the precise ATO service, message types, SBR version, authentication pattern, API risk rating, product control model and relevant client-record volume.
   - Ask DPO to determine the applicable OSF category. Do not self-assign a category without the ATO service risk rating and DPO confirmation.

4. **Build and EVTE**
   - Implement only against current ATO specifications and supported schemas.
   - Complete the relevant EVTE scenarios; retain requests, responses, test data provenance, logs, defects and retest evidence.
   - Demonstrate validation, message construction, authentication/authorisation, error handling, idempotency and status semantics.

5. **OSF questionnaire and evidence**
   - Obtain and complete the current ATO DSP OSF questionnaire.
   - Map every applicable control to implementation, owner and evidence.
   - Submit the questionnaire and supporting evidence through Online services for DSPs.
   - Address DPO findings and obtain written confirmation of the OSF outcome/letter.

6. **Production verification and product certification**
   - Complete any required conformance, extended conformance or production verification testing as directed by DPO.
   - Obtain product-specific Product ID(s) and follow the ATO instructions for their permitted use.
   - For cloud software using CAA, implement the applicable Software ID and authorisation requirements and obtain the required CAA approval.

7. **Production whitelisting and controlled release**
   - Accept the applicable ATO terms and conditions.
   - Obtain explicit written confirmation that the relevant product/service is whitelisted for production.
   - Release only the approved product version and service scope.
   - Monitor transactions, retain audit evidence and maintain annual/review obligations.

## 5. What must not be claimed yet

Until written evidence exists, do not claim:
- ATO registered, ATO approved, ATO certified, ATO endorsed or production whitelisted;
- live ATO integration or production lodgment capability;
- successful EVTE, PVT or conformance certification;
- a confirmed DSP OSF category or OSF approval;
- that all connectors listed in the codebase are production-ready;
- that ClearCompliance provides registered tax agent/BAS agent services.

Use accurate labels such as “prototype”, “in development”, “EVTE testing pending”, “preparation only” and “not connected to ATO production”.

## 6. Submission documents and evidence

The submission checklist and evidence register are maintained in:
- docs/dsp/01-REGISTRATION-TICKET-DRAFT.md
- docs/dsp/02-OSF-EVIDENCE-REGISTER.md
- docs/dsp/03-ATO-SERVICE-SCOPE-AND-API-MATRIX.md
- docs/dsp/04-EVTE-AND-PRODUCTION-VERIFICATION-PLAN.md
- docs/dsp/05-OPERATING-SECURITY-AND-INCIDENT-PLAN.md
- docs/dsp/06-SUBMISSION-CHECKLIST-AND-APPROVAL-GATES.md

## 6A. ATO primary resources

Use the live ATO material and the resources available inside the authenticated DSP hub. The public ATO pages can change; check for a newer questionnaire before submission.

- Online services for DSPs: https://softwaredevelopers.ato.gov.au/OnlineservicesforDSPs
- New DSP registration ticket: https://developer.sbr.gov.au/portal/servicedesk/customer/portal/1/create/18
- Getting started / five-stage pathway: https://softwaredevelopers.ato.gov.au/getting_started
- DSP OSF and risk-scaled categories: https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements
- Requirements for products and services: https://softwaredevelopers.ato.gov.au/RequirementsforDSPs
- OSF questionnaire (September 2025 public copy; verify this is still the current version in the portal): https://softwaredevelopers.ato.gov.au/sites/default/files/2025-09/DSP_Operational_Security_Framework_Questionnaire_September_2025.docx
- Online services for DSPs quick start guide: https://softwaredevelopers.ato.gov.au/sites/default/files/2024-12/Quick_start_guide_OS4DSPs_December_2024.pdf
- Digital ID, RAM and machine credentials: https://softwaredevelopers.ato.gov.au/usingdigitalidramandmachinecredentials
- Cloud software authentication and authorisation: https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation

## 6B. ATO correspondence record

- **2 September 2026:** DSPPT-53522 was opened as a new DSP registration under The Elite Vending Bros Pty Ltd.
- **12 October 2026:** ATO portal notification recorded DSPPT-53522 as Cancelled.
- **19 October 2026:** ATO notification recorded the request as reopened / waiting for support.
- **3 November 2026:** ATO notification again recorded DSPPT-53522 as Cancelled.
- **25 November 2026:** Matthew emailed the DPO explaining the intended move to sole-trader registration and portal access difficulty.
- **25 November 2026:** DPO replied that portal access should now work if a new registration ticket is raised, and asked that further questions be added to that new ticket because Online services for DSPs is the preferred communication channel.

The DPO response is procedural guidance only. It does not confirm the sole-trader registration, approve the product, assign an OSF category or grant EVTE/production access.

## 7. Applicant approvals still required

The applicant must personally verify and approve:
- ABR legal entity name, active ABN status, GST status and business-name registrations;
- website and contact details;
- final service scope and description;
- every factual statement in the OSF questionnaire;
- all policies requiring owner adoption/signature;
- any declaration, terms and conditions or ATO authorisation;
- release to production after written ATO approval.

No document in this pack is submitted automatically. Do not provide passwords, machine credentials, private keys, TFNs or unredacted customer records in the ticket or ordinary email.
