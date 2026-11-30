# 07 — Product Verification Testing, production access and go-live

**Status:** Future release plan. No PVT, production approval or whitelisting is claimed.

## 1. Production is a separate permission boundary

An EVT Product ID is for ATO test environments only. A production Product ID is for secure transmission between the ATO and the approved product, including transmission through authorised third parties. Product IDs must be treated as confidential credentials and protected accordingly.

Do not:
- point an EVT build at production endpoints;
- use production product IDs in test environments;
- submit real taxpayer data during development or EVTE;
- enable production endpoints based on an email acknowledgement that is not explicit production approval;
- infer whitelisting from a successful test response or a product register draft.

ATO reference: https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements

## 2. PVT entry criteria

Before PVT:
- relevant DSP registration is active;
- the relevant product/service has completed required EVTE and conformance/self-certification steps;
- the DPO has confirmed PVT is required and provided the current PVT procedure;
- the OSF questionnaire and supporting evidence have been submitted and the DPO has confirmed the required security gate;
- any required terms and conditions are accepted;
- the production Product ID/access is issued through the ATO's process;
- a controlled release candidate, rollback plan, incident contact and monitoring are ready;
- only the approved PVT entities, users, transaction types and data are used.

The ATO describes PVT as valid transactions closely monitored in a live environment to demonstrate that the product operates as expected. It may grant conditional access for this limited purpose. The exact transaction scope and evidence requirements must come from the DPO.

## 3. PVT plan template

| Field | Record |
|---|---|
| Product and version | [Complete] |
| DSP registration reference | [Complete] |
| ATO service and version | [Complete] |
| Production Product ID reference | [Store securely; do not place secret in this file] |
| DPO approval / instruction reference | [Complete] |
| PVT start and end dates | [Complete] |
| Approved test client/entity | [Complete] |
| Approved transaction types and limits | [Complete] |
| Named test operator and reviewer | [Complete] |
| Monitoring and escalation contact | [Complete] |
| Rollback / disable procedure | [Complete] |
| PVT evidence location | [Restricted evidence store] |

### PVT transaction record

For each transaction, capture:
- PVT case identifier;
- approved test entity/client;
- product version and build SHA;
- ATO service/action;
- transaction type and reporting period;
- initiation timestamp and operator;
- correlation ID and ATO receipt/reference;
- authoritative ATO response;
- resulting status and any rejection/error;
- supporting screenshots/logs with sensitive fields redacted;
- reviewer and outcome.

## 4. Production release gate

Production launch is blocked until every item below is satisfied.

### ATO authorisation
- [ ] DPO confirms the relevant service/product has passed all required gates.
- [ ] PVT completed and accepted where required.
- [ ] Any Extended Conformance Testing required by the ATO is complete.
- [ ] ATO production Product ID issued and stored securely.
- [ ] Written production whitelisting/approval received for the exact product/service.
- [ ] Applicable ATO terms and conditions accepted.
- [ ] Product Register listing information supplied where required.

### Security and privacy
- [ ] Confirmed OSF category and required certification/self-assessment met.
- [ ] OSF questionnaire and supporting evidence accepted by the DPO.
- [ ] Critical/high security findings closed or expressly accepted by the authorised decision-maker.
- [ ] Independent penetration test and remediation retest completed where required by the category/risk assessment.
- [ ] Tenant isolation, RLS and real-database security tests pass.
- [ ] MFA and unique-user controls operational.
- [ ] TLS 1.3 verified for ATO-facing connections.
- [ ] Data residency and all subprocessors verified.
- [ ] AI data processing is either disabled for sensitive data or separately approved with documented controls.
- [ ] Incident response, monitoring, backup and recovery tested.

### Product and operations
- [ ] Calculation/rule versions and tax-year updates validated.
- [ ] Submission states accurately distinguish draft, validated, sent, received, accepted, rejected and pending.
- [ ] Duplicate/retry/idempotency controls pass.
- [ ] Customer support and incident escalation are staffed.
- [ ] User authority and entity-validation workflow pass.
- [ ] Privacy notice, terms and user disclosures are approved.
- [ ] Rollback and connector kill switches are tested.
- [ ] Release notes, known issues and customer communication are approved.

## 5. Production status semantics

The UI and API must not collapse these states:

| State | Meaning |
|---|---|
| DRAFT | Prepared but not validated for transmission |
| VALIDATED | Passed local validation; not sent |
| READY_TO_SUBMIT | User-authorised and eligible for submission |
| SUBMITTING | Transmission in progress |
| SENT / RECEIVED | Transport/ATO receipt evidence exists; not necessarily accepted |
| PENDING | Outcome not yet known; do not resubmit blindly |
| ACCEPTED | Authoritative ATO response confirms acceptance |
| REJECTED | Authoritative ATO response confirms rejection |
| ERROR | Technical failure; transaction may require reconciliation |
| AMENDED / CANCELLED | Only use where supported by the service and authoritative outcome |

The exact states and terminology must match the selected ATO service's specification. Do not label a transport acknowledgement as business acceptance.

## 6. Product Register

The ATO Product Register describes itself as a randomised list of commercially available products that have met DSP OSF requirements and are authorised to use ATO digital wholesale services. It also explicitly says the ATO does not recommend or endorse listed products and does not guarantee the accuracy of company-supplied product descriptions.

Therefore:
- seek listing only after the applicable OSF and production authorisation requirements are met;
- provide accurate product name, legal provider name, ABN, website, functionality and authorised services;
- keep the listing current when product features, ownership, hosting, service scope or contact details change;
- never describe a listing as ATO endorsement, recommendation or guarantee.

Official reference: https://softwaredevelopers.ato.gov.au/product-register

## 7. Go-live decision record

The production release decision must record:
- exact product version and code SHA;
- exact ATO services authorised;
- production Product ID stored in the secrets manager (reference only in the decision record);
- written ATO authorisation reference and date;
- OSF evidence acceptance status;
- PVT/ECT results;
- unresolved risks and accepted exceptions;
- security, privacy, engineering, QA and product sign-offs;
- deployment window, rollback trigger and incident contacts.

No person should be able to approve and execute a high-risk production release alone.
