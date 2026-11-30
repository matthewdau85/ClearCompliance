# 10 — Master ATO DSP action register

**Status:** Open. All dates below are sequencing targets, not ATO deadlines.  
**Rule:** Do not close an action without the linked evidence.

| ID | Priority | Action | Owner | Evidence required | Exit criterion | Status |
|---|---|---|---|---|---|---|
| DSP-001 | P0 | Obtain current ABR extract for sole-trader ABN | Applicant | ABR extract/confirmation advice | Legal name, ABN, entity type and active status match registration form | OPEN |
| DSP-002 | P0 | Verify ClearCompliance business-name registration | Applicant | ASIC/ABR business-name result | Brand/legal business-name status accurately described | OPEN |
| DSP-003 | P0 | Confirm myID and RAM authorisation for “Online services for digital partners” | Applicant | Successful login and permission screenshot (redacted) | Portal access works under sole-trader identity | OPEN |
| DSP-004 | P0 | Lodge new DSP registration ticket using DPO link | Applicant | Ticket reference, submitted text and attachments | Ticket created under correct applicant/entity | OPEN |
| DSP-005 | P0 | Ask DPO to cross-reference DSPPT-53522 and identify previous gaps | Applicant | Written DPO response | Historical application disposition and outstanding requirements clarified | OPEN |
| DSP-006 | P0 | Obtain DPO scope/category determination | Applicant + DPO | Written decision | OSF scope, product control model and category recorded | OPEN |
| DSP-007 | P0 | Select exact ATO service actions and risk ratings | Product/engineering + DPO | Service Registry entries and DPO confirmation | Approved initial service list and API risk ratings | OPEN |
| DSP-008 | P1 | Confirm unique client-record counting method and expected volume | Product owner | Forecast and DPO response | 10,000 threshold treatment documented | OPEN |
| DSP-009 | P1 | Obtain current OSF questionnaire and submission instructions | Applicant | Current questionnaire version | Questionnaire controlled and version recorded | OPEN |
| DSP-010 | P1 | Reconcile all legacy DSP documents and remove unsupported “done/compliant” claims | Security/compliance | Document audit and corrected files | No stale applicant or readiness claims remain | OPEN |
| DSP-011 | P1 | Verify actual hosting, backup, DR, support and telemetry regions | Engineering/cloud provider | Deployed configuration and provider evidence | Onshore-by-default evidence complete; exceptions disclosed | OPEN |
| DSP-012 | P1 | Resolve AI cross-border data path and disable sensitive data egress until verified | Engineering/privacy | Code/config proof, region evidence, PIA | Actual processing location and controls verified | OPEN |
| DSP-013 | P1 | Close tenant-isolation and RLS gaps | Engineering/security | Real PostgreSQL tests, migration review, penetration tests | Fail-closed tenant isolation proven | OPEN |
| DSP-014 | P1 | Close staging/preview mock-authentication risk | Engineering/security | Environment tests and CI evidence | No caller-controlled identity/role headers accepted outside isolated tests | OPEN |
| DSP-015 | P1 | Complete connector tenant-scope write audit | Engineering/security | Code review and cross-tenant negative tests | All connector lifecycle writes tenant-qualified | OPEN |
| DSP-016 | P1 | Complete OSF evidence for audit logging and retention | Security/engineering | Sample logs, retention config, export and tamper tests | Applicable 12-month minimum evidenced | OPEN |
| DSP-017 | P1 | Complete MFA, unique-user and session evidence | Engineering/security | MFA config, test results, user/access review | ATO requirements for confirmed category met | OPEN |
| DSP-018 | P1 | Complete key management and cryptographic evidence | Engineering/security | KMS configuration, key inventory, rotation/recovery test | Approved lifecycle and separation evidenced | OPEN |
| DSP-019 | P1 | Complete entity validation and authority model | Product/engineering | ABN/entity validation, authority checks and audit trail | Legitimate business and genuine API need validated | OPEN |
| DSP-020 | P1 | Reconcile live suppliers and third-party add-ons | Privacy/security | Current subprocessor list, contracts, regions, assessments | All live data flows and suppliers documented | OPEN |
| DSP-021 | P1 | Complete personnel security operating evidence | Applicant/security | Screening, confidentiality, training, access review | Applicable controls operating and evidenced | OPEN |
| DSP-022 | P1 | Complete security monitoring and incident exercise | Security/engineering | Alerts, runbooks, tabletop results | Monitoring and response tested | OPEN |
| DSP-023 | P1 | Select certification/self-assessment route for category | Applicant + DPO | DPO category decision and assessor engagement | Exact required route agreed and scheduled | OPEN |
| DSP-024 | P2 | Obtain EVT product ID, test credentials and specifications | Applicant + DPO | Portal confirmation | EVTE access ready | BLOCKED BY DSP-004/006 |
| DSP-025 | P2 | Complete SBR service implementation | Engineering | Code review, spec version, integration tests | Required service behaviour implemented | BLOCKED BY DSP-007/024 |
| DSP-026 | P2 | Complete EVTE and conformance suite | Engineering/QA | Test evidence and self-certification | All required scenarios pass | BLOCKED BY DSP-025 |
| DSP-027 | P2 | Submit OSF questionnaire and evidence | Applicant/security | Submitted questionnaire and attachments | DPO confirms review outcome | BLOCKED BY DSP-006/009/016–023 |
| DSP-028 | P2 | Complete ECT if required | Engineering/QA | ATO instruction and test results | DPO confirms completion | BLOCKED BY DSP-026 |
| DSP-029 | P2 | Complete PVT if required | Engineering/QA + DPO | PVT approval and transaction evidence | ATO confirms PVT accepted | BLOCKED BY DSP-026/027 |
| DSP-030 | P2 | Obtain production Product ID and written whitelisting | Applicant + DPO | Written ATO authorisation | Exact product/service authorised | BLOCKED BY DSP-027/029 |
| DSP-031 | P2 | Complete production operational-readiness review | Security/engineering/product | Signed release decision and rollback plan | All production gates pass | BLOCKED BY DSP-030 |
| DSP-032 | P3 | Provide product-register details if applicable | Applicant | Submitted listing details | Accurate product listing visible | BLOCKED BY DSP-030 |
| DSP-033 | P3 | Establish annual review and change-notification calendar | Applicant/security | Calendar, owners and evidence register | Ongoing assurance operating | OPEN |
| DSP-034 | P3 | Review connector roadmap and onboard priority providers securely | Product/engineering | Provider due diligence, tests and contracts | Each connector independently passes release gate | OPEN |
| DSP-035 | P1 | Obtain TPB/legal review of software-only versus tax/BAS service boundary | Applicant + specialist adviser | Feature/service map, TPB guidance analysis and written advice | Paid service scope and marketing claims approved | OPEN |
| DSP-036 | P1 | Implement client review, verification and evidence workflow before any ATO transmission | Engineering/product | UX flow, approval record, payload hash, authority check and test results | TPB-described safeguards pass end-to-end tests | OPEN |

| DSP-037 | P0 | Restore executable GitHub Actions checks with accessible step logs; re-run the exact remediation PR heads | Engineering/repository owner | Successful CI run URLs, job logs and commit SHAs | Required checks execute and pass; no code PR is merged on an unverified run | BLOCKED — current runs failed without step details/log URLs |

| DSP-038 | P1 | Harden connector OAuth state/PKCE lifecycle: expiry, atomic single-use consumption, provider binding, encrypted verifier storage and replay tests | Engineering/security | Callback code review, unit/integration tests, negative replay/expiry tests and real PostgreSQL evidence | Expired, replayed, mismatched and cross-tenant callbacks are rejected; verifier is protected | OPEN |

## Current critical path

1. Verify the sole-trader ABN/business name and myID/RAM.
2. Raise the new registration ticket.
3. Obtain DPO confirmation of entity path, scope, service list and OSF category.
4. Obtain current ATO specifications and EVTE access.
5. Close security/privacy blockers and produce evidence.
6. Complete conformance and OSF submissions in parallel where the DPO permits.
7. Complete ECT/PVT if required.
8. Obtain explicit production whitelisting.
9. Release under the ongoing operating model.

## Change control

Every change to this register must record the date, editor, evidence reference and reason. “Done” is not a valid status without evidence. If an ATO requirement is clarified or waived, retain the DPO's written response.
