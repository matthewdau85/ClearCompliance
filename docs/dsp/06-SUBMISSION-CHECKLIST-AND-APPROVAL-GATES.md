# ATO DSP Submission Checklist and Approval Gates

**Project:** Aegis by ClearCompliance  
**Applicant:** Matthew Nicholas Donovan — sole trader — ABN 88 530 452 016  
**Previous request:** DSPPT-53522 (company applicant; Cancelled)  
**Status:** Open checklist. No automatic submission or approval is implied.

## Gate 0 — applicant identity

- [ ] Obtain current ABN Lookup / ABR extract.
- [ ] Confirm ABN 88 530 452 016 is active.
- [ ] Copy the exact entity legal name from ABR.
- [ ] Confirm entity type is sole trader / individual.
- [ ] Confirm GST status and effective date.
- [ ] Confirm registered business name(s), including ClearCompliance/Aegis if applicable.
- [ ] Confirm the current business address and contact details.
- [ ] Confirm myID identity strength and RAM relationship for the sole-trader ABN.
- [ ] Confirm RAM permission includes “Online services for digital partners”.

## Gate 1 — new DSP registration ticket

- [ ] Sign in to Online services for DSPs.
- [ ] Use the DPO-provided new registration ticket form.
- [ ] Apply under the sole-trader identity, not The Elite Vending Bros Pty Ltd.
- [ ] Use the product description in 01-REGISTRATION-TICKET-DRAFT.md.
- [ ] Ask DPO to confirm Activity Statements/BAS scope, SBR version, API risk rating, OSF category and testing route.
- [ ] Record the new ticket number, date, owner, status and next response date.
- [ ] Preserve the DPO's response and all ticket attachments.

## Gate 2 — product/service scope

- [ ] Confirm exact ATO service and message types.
- [ ] Confirm product is DSP-controlled cloud/SaaS and describe actual control boundaries.
- [ ] Confirm unique client-record count definition and current/future expected volume.
- [ ] Confirm whether any SSP/gateway role is involved.
- [ ] Obtain API risk rating and DPO-confirmed OSF category.
- [ ] Freeze initial service scope; add STP/SuperStream/other services only through a separate change review.

## Gate 3 — security evidence

- [ ] Complete all applicable controls in the current ATO OSF questionnaire.
- [ ] Close critical tenant-isolation and authentication findings.
- [ ] Implement and prove MFA for all in-scope users and staff.
- [ ] Prove unique accounts, no shared logins and remember-me under 24 hours.
- [ ] Prove 12-month audit-log retention and integrity.
- [ ] Prove TLS 1.3 for ATO-facing connections.
- [ ] Prove encryption at rest across all data stores and backups.
- [ ] Adopt key management / PKI policy and evidence key lifecycle.
- [ ] Establish onshore hosting by default; resolve any offshore exceptions with DPO.
- [ ] Implement business/entity and authority validation.
- [ ] Complete personnel security procedures.
- [ ] Establish infrastructure, application and transaction monitoring.
- [ ] Complete supply-chain and third-party add-on register.
- [ ] Complete privacy impact and external AI/cross-border processing review.
- [ ] Complete external penetration test and remediate findings.
- [ ] Conduct incident response tabletop and record results.
- [ ] Approve policies with real owner names and dates.

## Gate 4 — EVTE and conformance

- [ ] Receive EVT Product ID and specifications.
- [ ] Keep EVT Product ID confidential and test-only.
- [ ] Complete local test suite and requirements traceability.
- [ ] Execute all applicable ATO EVTE scenarios.
- [ ] Retain test request/response, expected/actual results, defects and retests.
- [ ] Complete required conformance/extended conformance tests.
- [ ] Obtain DPO confirmation of test outcome and next step.

## Gate 5 — OSF outcome

- [ ] Submit current questionnaire and redacted supporting evidence through the secure DSP portal.
- [ ] Answer DPO follow-up questions.
- [ ] Resolve all required findings or obtain written acceptance of an agreed treatment.
- [ ] Receive written OSF compliance outcome/letter where applicable.
- [ ] Record date, scope, category and any conditions.

## Gate 6 — production verification and release

- [ ] Complete ATO-directed PVT.
- [ ] Receive production Product ID; keep separate from EVT Product ID.
- [ ] Accept applicable ATO terms and conditions.
- [ ] Complete CAA / Software ID / client-authorisation process if required for the cloud product.
- [ ] Obtain explicit written production whitelist confirmation.
- [ ] Release only the approved product version and ATO service scope.
- [ ] Enable production monitoring, support and incident escalation.
- [ ] Verify UI and API distinguish sent, received, processing, accepted and rejected states.
- [ ] Record final approval and go-live sign-off.

## Seven-perspective sign-off

Each stage must be reviewed by these perspectives before closure:
1. Security architecture and implementation.
2. Privacy and data governance.
3. Adversarial testing / abuse cases.
4. QA and evidence reproducibility.
5. ATO/government administration lens (published requirements and process only; not an actual ATO official review).
6. Service design and workflow.
7. Product and compliance boundary.

A review is not complete merely because the document exists. Record reviewer, date, findings, disposition and evidence. External security assessors, legal/privacy advisers and registered tax/BAS professionals must be engaged where required.
