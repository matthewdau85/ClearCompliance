# Security, privacy and assistive-tools control plan

| Control                   | Value                                                                               |
| ------------------------- | ----------------------------------------------------------------------------------- |
| Document ID               | CC-ORG-006                                                                          |
| Version                   | 1.0                                                                                 |
| Prepared                  | 11 December 2026 (AEST)                                                             |
| Status                    | Operational draft; review-ready, not adopted or externally approved                 |
| Classification            | Confidential                                                                        |
| Accountable role          | Security/privacy lead; founder covers coordination until a role-holder is appointed |
| Approval / effective date | Pending; no approval or effective date is implied                                   |
| Next review               | 11 January 2027, or material change sooner                                          |

## Current boundary

Only synthetic data is permitted in the proof workflow. Do not introduce customer records, TFNs, credentials, bank details or sensitive case material into development, logs, demonstrations or assistive tools and resources. Existing integrations and AI paths require a release-specific data-flow review; code presence is not permission to activate them.

## Minimum controls before a real-data pilot

| Area               | Evidence to collect                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| Identity/access    | Named accounts, least privilege, MFA and joiner/mover/leaver records                                        |
| Tenant isolation   | Negative read/write tests and actual database-control evidence                                              |
| Secrets            | Separate environment keys, storage, rotation, revocation and redacted logging                               |
| Data inventory     | Purpose, fields, lawful authority, collection notice, location, recipients and deletion/retention rationale |
| Suppliers/AI       | Provider, actual region/subprocessors, access terms, training/use settings and exit method                  |
| Software assurance | Dependencies, scans, review, vulnerability handling and verified release                                    |
| Recovery           | Restore test, incident contacts and access to recover without shared credentials                            |

## Privacy and service applicability

Do not assume a small-business privacy exemption covers all proposed handling. Record the actual entity, activities and data categories for qualified review. TFN handling has additional restrictions; the current proof does not need real TFNs. This is a review requirement, not a legal opinion. Sources are listed in the source register.

## Assistive tools and resources

Permitted: synthetic examples, public source discovery, drafting, code assistance and review preparation. Prohibited without explicit data authorisation: sending confidential/customer information to an unreviewed provider or claiming tool output is independent assurance. Human reviewers retain responsibility for decisions and factual claims. Record tool/provider, purpose, data category, result verification and any redaction.

## Access/retention procedure

Approve access for a named purpose and expiry; verify revocation on exit. Define retention by record category and actual obligation, not one blanket number. Preserve legal holds. Verify exports and deletion, including backups and supplier copies, before making an external promise. Production residency and security claims require deployed-environment evidence.
