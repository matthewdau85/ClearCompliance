# DSP OSF Evidence Register — Aegis by ClearCompliance

**Assessment date:** 30 November 2026  
**Assessment basis:** ATO published DSP requirements and repository review.  
**Status:** Pre-submission gap register. Not an ATO assessment or a completed questionnaire.

## Status definitions

- **Verified:** current artefact or test has been inspected and supports the claim.
- **Partial:** some implementation or documentation exists, but the full control/evidence is incomplete.
- **Gap:** not implemented or evidence absent.
- **DPO decision:** applicability/category requires confirmation by the ATO.
- **Owner declaration:** operational fact requiring the applicant to verify and sign.

A policy draft is not evidence that a control is operating. A repository file or CI run does not prove production deployment, hosting region, operational monitoring, personnel checks or external certification.

## Control register

| ATO control | Required evidence | Current assessment | Evidence to assemble / action |
|---|---|---|---|
| Audit logging (12 months minimum) | Policy, event schema, retention configuration, sample logs, access/privilege events, export and integrity tests | **Partial / revalidate** | Demonstrate actor, tenant, role, event, timestamp, outcome, source/session and privileged actions; retention and deletion protection; redacted samples |
| Authentication / MFA | MFA for all in-scope users and staff in DSP-controlled SaaS; unique accounts; no shared logins; remember-me under 24 hours | **Gap / critical revalidation** | Enforce MFA for all roles, staff and customers; prohibit bypass; test account recovery, session expiry and privileged access; supply screenshots/config/tests |
| Security certification / assessment | Category-appropriate independent certification or accepted self-assessment | **Gap / DPO decision** | Obtain category confirmation; choose accepted framework; perform documented assessment; independent certification where required |
| Data hosting | Primary, backup, disaster recovery, telemetry, support and subprocessors' regions; onshore by default for DSP-controlled hosting | **Unverified** | Obtain provider attestations and actual deployed-region evidence; map every copy/backup/log/AI processor; ask DPO about offshore exceptions |
| Encryption key management | Approved algorithm policy; key lifecycle and PKI; generation, storage, rotation, revocation, recovery and destruction evidence | **Partial / critical revalidation** | Separate TFN, connector and application keys; KMS/HSM-backed production keys; no source/default/fallback secrets; rotation/recovery tests |
| Encryption at rest | Database, disk, object storage, backups, queues, logs, exports and secrets coverage | **Partial / unverified in deployed environment** | Collect cloud configuration, provider evidence and test results for each data store |
| Encryption in transit | TLS 1.3 minimum for ATO-facing connections; certificate validation and downgrade protection | **Unverified in deployed environment** | Verify all ATO-facing and relevant external endpoints; collect TLS scan/config output; confirm proxy/CDN/service mesh settings |
| Entity validation | Validate genuine business identity and need to access ATO APIs | **Gap / design required** | ABN lookup/ABR verification, entity status, contact verification, role/authority evidence, revalidation, exceptions and audit trail |
| Personnel security | Hiring, screening, confidentiality, training, access review, termination including contractors | **Partial / owner evidence required** | Complete sole-trader and contractor access policy; document actual people with access, screening, training and offboarding |
| Security monitoring | Network/infrastructure, application and transaction monitoring | **Partial / operational evidence absent** | Alert inventory, coverage map, vulnerability scans, SIEM/Sentry configuration, on-call/escalation runbooks and incident exercise |
| Supply chain | Complete provider/subprocessor and dependency map | **Partial / incomplete** | List cloud, database, hosting, email, analytics, AI, observability, CI/CD, identity, support, payment, connector providers, regions and purposes |
| Third-party add-ons | Security due diligence for each API add-on | **Gap / connector-by-connector** | Provider register, scopes, DPA/terms, region, security review, breach notice, revocation, retention and deletion process |
| Governance / risk | Approved policies, owners, risk register, review and change management | **Partial** | Adopt policies; assign real owner; approve and date; maintain annual and change-triggered reviews |
| Privacy / AI | Privacy impact assessment, cross-border disclosure, minimisation, retention and AI processor controls | **Gap / critical** | Map all data flows; prohibit sending tax/payroll/identity/TFN data to unapproved AI providers; establish Australian hosting/transfer position and user notice |
| Tenant isolation | RLS, application-level organisation scoping, negative tests, database role restrictions | **Critical gap identified in source audit** | Close all fail-open policies, enforce tenant-qualified writes, test with real PostgreSQL and prove cross-tenant denial |
| Incident and breach response | Approved plan, contact tree, evidence preservation, notification decision tree, tabletop exercise | **Partial** | Confirm actual contacts and response windows; run tabletop; retain minutes and remediation |
| Secure SDLC / vulnerability management | CI, dependency and secret scanning, code review, threat model, penetration test | **Partial** | Restore full green CI; resolve SARIF/scanning gaps; qualified external penetration test; remediate findings |
| Connector lifecycle | OAuth PKCE/state, scoped credentials, tenant binding, webhook verification, revocation, monitoring | **Partial / critical** | Review all connector paths, tenant-qualified writes, OAuth callback replay/state, secrets, scopes, webhook signatures and test failures |

## Required evidence folder structure

Use this structure for the submission evidence set. Store redacted copies only in the ATO submission bundle.

| ID | Evidence item | Minimum contents |
|---|---|---|
| E01 | Applicant identity | Current ABR extract, legal name/ABN/status, business-name evidence |
| E02 | Product overview | Product scope, users, control model, deployment diagram |
| E03 | Data-flow and hosting | Data classification, data-flow, region and subprocessor maps |
| E04 | Security governance | Approved information security policy, risk register, roles |
| E05 | Audit logging | Policy, event schema, 12-month retention proof, redacted sample |
| E06 | Authentication | MFA policy, unique-login evidence, screenshots, tests |
| E07 | Cryptography | Encryption policy, key lifecycle, TLS and at-rest evidence |
| E08 | Entity validation | ABN/entity and authority validation design, sample audit trail |
| E09 | Personnel | Screening, confidentiality, training, access and termination procedures |
| E10 | Monitoring | Monitoring coverage, alert catalogue, scan reports, incident exercise |
| E11 | Supply chain | Provider/subprocessor register, dependency/SBOM, contracts/assurance |
| E12 | Third-party add-ons | Connector-by-connector security assessments |
| E13 | Certification/self-assessment | Category-relevant framework assessment or certificate and remediation plan |
| E14 | Testing | Unit/integration/security/tenant tests, external penetration report |
| E15 | Incident response | Approved plan, exercise record, contact/escalation tree |
| E16 | Privacy | PIA, privacy notice, retention/deletion, cross-border/AI assessment |
| E17 | EVTE | ATO test scenarios, request/response records, defect and retest log |
| E18 | PVT/conformance | ATO-directed test evidence and written outcome |
| E19 | Product IDs / authorisation | EVT and production Product ID records; CAA/Software ID evidence if applicable |
| E20 | Governance approvals | Signed policy approvals, owner declarations, review dates |

## Submission rule

Do not mark a control compliant until the implementation and evidence are both available and reviewed. Where the ATO category or control applicability is unclear, mark **DPO decision** and seek clarification rather than assuming the least demanding category.
