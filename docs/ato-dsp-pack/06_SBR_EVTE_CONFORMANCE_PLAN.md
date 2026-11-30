# 06 — SBR design, EVTE and conformance plan

**Status:** Planning document. No EVTE test is claimed complete.

## 1. Entry conditions

Before implementation against ATO services:
- DSP applicant/entity registration and portal access are established;
- DPO confirms the product/service scope and the relevant ATO service actions;
- ATO grants access to current specifications, service artefacts and the appropriate EVTE;
- the correct EVT product ID and test credentials are issued;
- the team understands the service's API risk rating and authentication/authorisation method;
- a named technical owner and test owner are assigned.

Do not use production credentials in EVTE or EVT product IDs in production.

## 2. Specification acquisition register

For each selected service, download the current version from the ATO/SBR portal and record the version/date/hash in the controlled specification register.

| Artefact | Why required | Status |
|---|---|---|
| ATO Service Registry entry and service-action risk profile | Exact service name, action, risk rating, version and lifecycle | NOT ACQUIRED |
| Service Business Implementation Guide (BIG) | Business rules, process and message expectations | NOT ACQUIRED |
| Message Structure Tables (MST) / schemas | Required payload fields and structure | NOT ACQUIRED |
| Validation rules and error repository | Business and technical validation behaviour | NOT ACQUIRED |
| SBR AU taxonomy and relevant taxonomy packages | Taxonomy concepts and reporting structure | NOT ACQUIRED |
| Web Services Implementation Guide / WSDL or current equivalent | Transport and interface details | NOT ACQUIRED |
| Authentication Developer Kit / CAA guidance | Correct authentication/authorisation pattern | NOT ACQUIRED |
| Conformance suite and payloads | ATO-defined technical test scenarios | NOT ACQUIRED |
| EVTE test credentials, ABNs and synthetic test data | Safe end-to-end testing | NOT ACQUIRED |
| Self-certification declaration and guide | Evidence of required test execution | NOT ACQUIRED |

The SBR Software Development Steps page lists the ATO/SBR artefacts and expects DSPs to design, build, test, execute the relevant conformance suite and complete the applicable self-certification declaration.

Official reference: https://www.sbr.gov.au/digital-service-providers/software-development-steps

## 3. Technical design requirements

For every service:
- map user action to the correct ATO service action and message;
- validate inputs locally and against the current ATO validation rules;
- preserve source data, transformations and the rule/specification version used;
- generate the message using the required taxonomy and message structure;
- implement the specified authentication, signing, encryption and transport method;
- validate the ATO response and correlate it with the initiating request;
- implement bounded retries and idempotency to prevent duplicate submissions;
- distinguish technical receipt from business acceptance;
- handle asynchronous outcomes and pending/unknown states;
- present errors in plain language without hiding the authoritative ATO code/message;
- preserve a complete transaction audit trail;
- prevent a user from submitting for an entity without current authority;
- provide cancellation/amendment workflows only where the service specification permits them.

## 4. End-to-end test scenarios

| Test ID | Scenario | Expected result |
|---|---|---|
| EVTE-001 | Connectivity/message ping, if provided for the service | Valid end-to-end response and correlation ID retained |
| EVTE-002 | Valid minimal payload | ATO test environment accepts message at the appropriate validation stage |
| EVTE-003 | Valid complex payload | All required fields, taxonomy and validation rules pass |
| EVTE-004 | Missing mandatory field | Local validation blocks or ATO test response identifies correct error |
| EVTE-005 | Invalid ABN/entity or authority | Submission is blocked; no cross-entity submission |
| EVTE-006 | Invalid date, amount or reporting period | Correct validation outcome; no silent correction |
| EVTE-007 | Duplicate request/retry | Idempotency prevents duplicate business action |
| EVTE-008 | ATO timeout/network failure | State becomes pending/unknown; retry does not duplicate |
| EVTE-009 | ATO business rejection | Rejection code and reason preserved; user can correct and resubmit where permitted |
| EVTE-010 | ATO technical error | Safe retry/incident handling; no false acceptance status |
| EVTE-011 | Expired credential/certificate | Submission blocked; credential alert raised |
| EVTE-012 | Wrong-tenant access attempt | Denied and security event recorded |
| EVTE-013 | User authority revoked | Subsequent submission blocked |
| EVTE-014 | Concurrent submission | No duplicate or inconsistent transaction state |
| EVTE-015 | Audit reconstruction | Tester can reconstruct who initiated, approved, transmitted and received the result |

Add all service-specific scenarios from the current ATO conformance suite. The table above supplements, not replaces, ATO test artefacts.

## 5. Self-certification and test evidence

For every required test case retain:
- ATO test case identifier and specification version;
- product version and commit SHA;
- test environment and EVT product ID reference (never expose the ID in public logs);
- synthetic test entity/data identifier;
- request/response correlation ID;
- expected and actual result;
- timestamp, tester and reviewer;
- defect/reference number and retest outcome;
- final pass/fail decision and evidence location.

Self-certification means the DSP declares it has completed the required tests. The SBR Program describes its self-certification as technical assurance only, with no implied approval or endorsement by the SBR Program or an Australian Government agency. Do not market successful self-certification as ATO approval.

## 6. Test exit criteria

- [ ] All ATO-mandated conformance scenarios for the selected service pass.
- [ ] All service-specific negative, boundary, error and duplicate tests pass.
- [ ] Internal end-to-end testing covers initiation through final accepted/rejected outcome.
- [ ] No unresolved critical/high security defect remains.
- [ ] All tenant-isolation and authorisation tests pass against real PostgreSQL.
- [ ] Test results and source/specification versions are retained.
- [ ] QA and security reviewers sign off.
- [ ] DPO confirms the next required step and any additional test evidence.
- [ ] Self-certification declaration completed only when the required evidence is true and complete.

## 7. Scope control

Do not add another ATO service merely because the architecture can support it. Each additional service may change:
- API risk category;
- conformance suite and test scope;
- authentication/authorisation model;
- data classification;
- product ID and production approval requirements;
- OSF category and evidence;
- support and incident obligations.

New services require a documented business case and DPO confirmation.
