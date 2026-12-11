# Product scope and acceptance requirements

| Control                   | Value                                                                       |
| ------------------------- | --------------------------------------------------------------------------- |
| Document ID               | CC-ORG-003                                                                  |
| Version                   | 1.0                                                                         |
| Prepared                  | 11 December 2026 (AEST)                                                     |
| Status                    | Operational draft; review-ready, not adopted or externally approved         |
| Classification            | Internal                                                                    |
| Accountable role          | Product owner; founder covers coordination until a role-holder is appointed |
| Approval / effective date | Pending; no approval or effective date is implied                           |
| Next review               | 11 January 2027, or material change sooner                                  |

## Permitted proof scope

Demonstrate manual business profiles, obligation entry, payment/buffer records, contact checks, matter/evidence organisation, source/version records and adviser review. Use synthetic data. Any risk indicator is a deterministic, explainable prototype requiring verification; it is not a prediction of enforcement or personalised tax advice.

## Product requirements

| Requirement        | Acceptance evidence                                                           |
| ------------------ | ----------------------------------------------------------------------------- |
| Tenant boundaries  | Negative tests show another organisation cannot read or mutate records        |
| Manual obligations | Type, amount, due date, status, source and author are retained                |
| Evidence records   | Linked object, provenance, sensitivity and history are visible                |
| Calculations       | Inputs, source/rule version, effective dates and result are reproducible      |
| Review workflow    | Draft, reviewer disposition and unresolved objections are separate            |
| Export             | Scope, exact version, limitations and integrity checks travel with the record |
| Accessibility      | Keyboard operation, labels, legibility and error recovery are tested          |
| Failure handling   | Missing data and unavailable integrations do not produce a false success      |

## Out of scope until separately approved

Live ATO/SBR transmission or lodgement, live money movement, regulated representation/advice, production customer data, public compliance badges and unsupported residency or certification claims. Inspect code and deployed configuration to establish containment; this policy alone does not enforce it.

## Feature maturity

Label each capability Proposed, Code present, Locally tested, CI verified, Independently reviewed, Staging verified or Released. Advancing requires dated evidence for the specific scope and commit. A working mock cannot advance an integration to Released. Define who can reverse a maturity label when evidence expires.

## Change intake

Each request identifies the user problem, intended audience, non-goals, data required, expected result, failure cases, dependencies and acceptance checks. Reject a feature whose legal/service boundary cannot be explained. The existing recovery freeze governs prioritisation before new implementation.
