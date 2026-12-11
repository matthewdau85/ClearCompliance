# TASA / TPB and ATO lodgment boundary remediation

**Assessment date:** 30 November 2026  
**Status:** Code-level containment implemented on a remediation branch; not a legal opinion, TPB determination, ATO approval or production assurance.

## Product boundary

ClearCompliance is being treated as software that supports record-keeping, estimates, BAS preparation and adviser review. It is not to provide a registered tax agent or BAS agent service, represent a client to the ATO, make tax/BAS decisions for a client, or lodge BAS/STP on a customer's behalf unless the relevant statutory and registration requirements have first been established and met.

A disclaimer does not cure conduct that is, in substance, a tax agent service or BAS service. Product functionality, workflow, representations, customer agreements and actual operating practice must all remain within the approved boundary.

## Code controls in this change

| Control | Implementation | Status |
|---|---|---|
| SBR BAS/STP queue and processing | All SBR routes fail closed with HTTP 503, including read/preview routes that could expose stored STP payloads/TFNs | Implemented; test required |
| SBR production activation | No runtime switch can reactivate routes; code change and full assurance required | Contained |
| BAS automatic payment | Defaults false; attempts to enable are rejected until separate payment mandate and confirmation controls exist | Implemented; test required |
| Live payments / PayTo | Non-test API startup fails if simulation mode is disabled; the simulation fence remains mandatory pending legal, regulatory and operational approval | Implemented; test required |
| AI chat history | Reads and context-history retrieval are scoped by organisation, user and session | Implemented; test required |
| Existing manual BAS workflow | User must lodge separately through ATO Online services or a registered tax/BAS agent | Retained |

## Conditions before any SBR reactivation

1. Explicit action-level RBAC for preparation, approval, transmission, retry, callback, credential administration and read-only access.
2. Evidence of customer/employer authority for the specific entity, obligation and reporting period.
3. Source data built from tenant-owned records; do not accept caller-supplied TFNs/payroll figures as authoritative submission data.
4. A two-stage review: client/employer verification and, where required, registered practitioner review.
5. Approval bound to a canonical payload hash, source-data snapshot, calculation/rule version and actor identity. Any material change invalidates approval.
6. Replay/idempotency controls, duplicate prevention, immutable audit events, secret redaction and safe TFN handling.
7. Formal privacy impact assessment, TFN Rule review, APP 8 cross-border assessment, vendor/subprocessor and retention evidence.
8. ATO DSP registration, applicable OSF category, SBR2 conformance/EVTE, security assessment, production access/whitelisting and written go-live authority as applicable.
9. Independent security testing, full passing CI, operational monitoring, incident response and support processes.
10. Specialist Australian tax regulatory/legal review of actual product conduct and customer contracts.

## TASA / TPB operating restrictions

Until the above is resolved, do not market or operate the product as:
- a tax agent or BAS agent;
- a service that gives tailored tax/BAS advice or makes tax decisions;
- a managed payroll, BAS or STP lodgment service;
- an ATO representative or intermediary;
- an ATO-approved, DSP-approved, certified or production-ready product.

The software-only boundary must be reviewed against actual customer workflows and commercial arrangements. Escalate requests for personalised tax/BAS advice, lodgment, ATO representation, payroll processing or managed services to an appropriately registered practitioner or legal reviewer.

## Sole-trader applicant and entity/IP records

The current proposed DSP applicant is the founder as a sole trader; no company registration has been confirmed. Repository headers that attributed source to a corporate entity have therefore been replaced in the files changed in this remediation. This does **not** establish who owns the intellectual property or alter legal ownership. Before any external application, contract or public claim, verify the applicant's legal name, ABN, trading name, IP ownership/licence, supplier arrangements, privacy-controller identity and contracting party. Do not represent an unregistered company as the applicant or operator.

## AI and cross-border data

The server-side AI_ENABLED gate remains disabled by default. If AI features are enabled later, retain explicit and informed organisation-level consent, accurate disclosure of identified business data sent to the overseas provider, minimisation, retention/deletion controls, subprocessors and an assessment of whether the feature is within the approved tax-service boundary. A disclaimer alone is insufficient.

## Payment boundary

Internal BAS recording is not an ATO lodgment and is not payment. Automatic payment remains disabled until a separate mandate, payee/account verification, amount confirmation, step-up authentication, cancellation/revocation and payment-status reconciliation workflow is implemented and tested.

## Supporting legal and assurance documents

The repository's privacy notice, legal page, DSP OSF mapping, DSPANZ SSAM self-assessment, external legal engagement brief and NDA template have been revised on the remediation branch to remove unverified company identity, cross-border and compliance/privilege claims. They remain drafts and must not be published, submitted or executed until the operator's sole-trader legal identity and ABN, registered business name, IP owner, privacy contact, actual providers/regions and external legal review are confirmed.

Historical "Compliant", "PASS", Australia-only hosting and privileged-status assertions are not evidence of ATO, DSPANZ or third-party approval. Treat them as withdrawn pending verification.

## Evidence and limitations

This change is code-level containment only. It does not establish:
- TPB registration status or a legal determination that every product feature is outside TASA;
- ATO DSP registration, OSF acceptance, SBR conformance, EVTE, production whitelisting or endorsement;
- privacy-law compliance, APP 8 adequacy, TFN Rule compliance or vendor assurance;
- ownership of the product IP or validity of any entity registration;
- production readiness or independent penetration-test completion.

CI and targeted tests must pass on the exact pull-request head before merge. Do not deploy or enable real customer data or production submission based solely on this document.
