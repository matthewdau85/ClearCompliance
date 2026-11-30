# ATO Service Scope and API Matrix — Aegis

**Initial intended service:** Activity Statements / BAS.  
**Applicant:** Matthew Nicholas Donovan, sole trader, ABN 88 530 452 016.  
**Status:** Scope proposal for DPO confirmation; no production ATO access is evidenced.

| Service | Initial decision | Why / next action |
|---|---|---|
| Activity Statements / BAS | **In initial scope** | Confirm exact ATO service, SBR version, message types, test scenarios and API risk rating with DPO |
| STP Phase 2 | Out of initial scope | Separate payroll product scope, employer authorisation, employee data and SSP/DSP role analysis required |
| SuperStream | Out of initial scope | Separate standards, gateways, obligations and data handling |
| Income tax return lodgment | Out of initial scope | Separate service/API, professional boundary and conformance scope |
| ATO account information / monitoring | Out of initial scope | Requires precise API permissions, authority and risk rating |
| Payment initiation / refunds / bank detail changes | Out of scope | High-risk financial actions; require separate legal, security, consent and ATO approval analysis |
| ATO letter upload / interpretation | Internal workflow only | Does not itself establish authority to access ATO systems or provide tax/legal advice |
| CSV / XML export | Preparation/export only | Must not be represented as ATO transmission or acceptance |

## Product control model

Proposed architecture is cloud/SaaS controlled by the product operator. Confirm this description with the DPO, including cloud hosting, backups, support access, telemetry, subprocessors and connector providers.

## OSF category decision

The ATO classifies products using (among other factors):
- who controls the product/service (DSP or client);
- whether it is commercial or in-house;
- the API risk rating(s);
- whether there are fewer or more than 10,000 unique client records; and
- whether the service is an SSP/gateway.

For a commercial DSP-controlled SaaS product, the ATO's published categories A/B/C differ according to these factors. Do not select a category until DPO confirms the applicable API risk rating and how it counts the relevant records. If the product later adds services, re-assess the category and evidence.

## Required data-flow map

For every in-scope ATO service, record:
1. user and organisation initiating the workflow;
2. role and evidence of authority;
3. business/entity validation source and result;
4. data fields collected and source;
5. calculation/rule/source version;
6. message schema and version;
7. machine credential / CAA pattern, if applicable;
8. Software ID / subscription identity, if applicable;
9. request identifier, timestamp and idempotency key;
10. ATO acknowledgement, processing state, final response and error;
11. retention, audit and user notification;
12. provider, hosting region and third-party access.

## Status semantics

The UI and API must distinguish:
- Draft
- Locally validated
- Ready for review
- Approved by user
- Sent to test environment
- Test environment response received
- Sent to production (only after authorisation)
- Received / processing
- Accepted
- Rejected
- Amended / superseded

A transport success or HTTP 200 response must not be shown as a tax lodgment accepted by the ATO. The terminal status must be tied to the authoritative response and submission reference.

## DPO decisions to record

| Question | Decision / evidence |
|---|---|
| Current Activity Statements service and SBR version | Pending |
| BAS message types and schemas | Pending |
| API risk rating | Pending |
| OSF category | Pending |
| EVT Product ID and environment access | Pending |
| Required conformance / extended conformance | Pending |
| PVT scope and production product ID | Pending |
| CAA applicability / cloud software provider route | Pending |
| Any additional product-specific controls | Pending |
