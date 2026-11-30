# EVTE, Conformance and Production Verification Plan

**Purpose:** establish the evidence required to move Aegis from DSP registration to authorised production use.  
**Status:** Test plan only; no ATO test execution or acceptance is claimed.

## Stage 1 — requirements baseline

- Obtain current ATO service specifications and supported message schemas through Online services for DSPs.
- Record specification title, version, publication date, effective date and checksum.
- Confirm Activity Statements/BAS service and API risk rating with DPO.
- Record supported message types, mandatory/conditional fields, validation rules, transport, authentication and authorisation.
- Build a requirements traceability matrix mapping every ATO requirement to code, test and evidence.

## Stage 2 — local verification before EVTE

Required tests:
- schema and field validation, including boundary values and invalid combinations;
- deterministic calculation and rounding tests with versioned rates/rules;
- message generation and canonicalisation;
- user identity, role and business-authority checks;
- tenant isolation and cross-tenant negative tests;
- duplicate submission and idempotency behaviour;
- timeout, retry, rate limit, outage and partial response behaviour;
- malformed, unexpected and out-of-order responses;
- error mapping and safe user messages;
- audit event creation and correlation identifiers;
- sensitive-data redaction and secret handling;
- accessibility and clear user approval/review steps.

## Stage 3 — EVTE execution

For every ATO-provided scenario:
1. record scenario ID and specification version;
2. use only ATO test data and EVT credentials;
3. record code commit, build and configuration version;
4. record request and response with sensitive values redacted;
5. capture timestamps, correlation IDs and Product ID reference;
6. compare result with expected outcome;
7. log defect severity and owner;
8. retest after correction;
9. obtain internal reviewer sign-off;
10. retain evidence in the controlled evidence repository.

Do not reuse an EVT Product ID in production. Keep it confidential.

## Stage 4 — security and independent assurance

Before any production request:
- full CI checks pass on the exact release commit;
- no unresolved critical/high security findings;
- tenant isolation and RLS tests run against real PostgreSQL;
- external penetration test completed by a qualified assessor;
- OSF controls assessed against the DPO-confirmed category;
- data hosting, backup, disaster recovery, logging and monitoring evidence is complete;
- third-party connector due diligence and AI/cross-border data review completed;
- incident response exercise completed and findings closed or formally accepted.

## Stage 5 — ATO conformance / extended conformance

Follow the precise ATO instructions for the selected service and product. Do not infer that local unit tests replace ATO conformance. Record each ATO-issued scenario, result, issue and approval.

## Stage 6 — Production Verification Testing (PVT)

Proceed only when the ATO authorises the relevant PVT stage. Use the exact production Product ID and conditions supplied by the ATO. Submit only authorised, valid transactions and retain the ATO response, test evidence and DPO communications. PVT is not general permission for unrestricted production use.

## Stage 7 — production release gate

Release requires all of:
- DSP registration confirmed;
- OSF compliance outcome/letter received where required;
- product-specific conformance and PVT accepted;
- production Product ID and whitelist confirmation received;
- terms and conditions accepted;
- CAA/Software ID and client-authorisation workflow completed if applicable;
- approved production build and change record;
- monitoring, incident contacts, support and rollback plans active;
- customer-facing status wording reviewed for accuracy.

No live ATO lodgment feature should be enabled before the above gates are satisfied.
