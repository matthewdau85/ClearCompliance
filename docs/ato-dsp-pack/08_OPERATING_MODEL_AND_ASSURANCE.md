# 08 — Ongoing DSP operating model and assurance

**Status:** Operating model to be implemented and evidenced before production.

## 1. Governance and accountability

A sole-trader applicant may initially have one principal operator, but the ATO's requirements still need to be met. Do not invent executive roles, a CISO, privacy officer, support team or independent oversight that does not exist.

Record actual people and responsibilities. Where one person performs multiple roles, identify the conflict and add compensating review (for example, an external security assessor or independent approval for production changes).

| Responsibility | Named owner | Evidence |
|---|---|---|
| DSP applicant / principal authority | Matthew Donovan (verify portal registration) | ABR, myID/RAM, DPO registration |
| Product owner | [Assign] | Product scope and roadmap |
| Security control owner | [Assign actual person/contractor] | OSF control register and review records |
| Privacy/data owner | [Assign actual person/adviser] | PIA, data inventory and privacy notices |
| Engineering/release owner | [Assign] | Change approvals, CI and release records |
| Incident coordinator | [Assign] | Incident plan and exercise |
| Customer support | [Assign actual process/person] | Support channel, SLA and incident escalation |
| Independent assurance | [External assessor to be engaged] | Engagement, report and remediation retest |

## 2. Required operational procedures

| Procedure | Minimum operating evidence |
|---|---|
| Access provisioning | Approved request, unique user identity, role, MFA, tenant and authority |
| Access review | Periodic review of privileged users, service accounts, OAuth scopes and dormant accounts |
| Offboarding | Access revoked promptly; tokens/sessions/certificates revoked; devices and assets returned |
| Security monitoring | Alert review, incident ticket, triage, escalation, closure and lessons learned |
| Vulnerability management | Dependency/SAST/DAST/container scan results, severity, owner, SLA, patch and retest |
| Change management | Change request, risk assessment, review, test, approval, deployment and rollback evidence |
| Backup and recovery | Backup success, encryption, access control, restore tests and recovery objectives |
| Incident response | Triage, containment, evidence preservation, legal/privacy assessment, customer and regulator notifications as required |
| Supplier management | Due diligence, contract, region, access, breach notice, periodic review and exit |
| Customer support | Identity verification, case audit trail, escalation and no unnecessary exposure of taxpayer data |
| Data retention/deletion | Retention schedule, legal hold, deletion workflow, backup expiry and deletion evidence |
| ATO relationship management | Named DPO contact, portal ticket log, change notification and annual review calendar |

## 3. Incident and breach response

The incident plan must cover:
- suspected credential compromise, product ID exposure or machine-credential misuse;
- cross-tenant data exposure;
- unauthorised ATO transaction or duplicate lodgment;
- payroll, TFN, bank or tax data disclosure;
- AI provider or subprocessor breach;
- supplier outage or compromise;
- integrity failure in calculation or message generation;
- denial of service and loss of availability.

The runbook must identify immediate containment steps, who can disable connectors and ATO transmission, evidence preservation, customer communications, privacy/legal assessment, any applicable NDB notification and DPO notification expectations. Do not invent a universal notification deadline: apply the law, contract and ATO terms relevant to the event and seek legal advice where required.

Conduct a tabletop exercise before production and at least annually thereafter; retain scenario, attendees, decisions, timing, gaps and corrective actions.

## 4. Change and notification triggers

Review and, where required, notify the DPO before or promptly after changes to:
- legal applicant/entity, ABN, ownership or business name;
- product name, functionality, service scope or ATO service actions;
- hosting provider, hosting region, backups or disaster recovery;
- AI model/provider, data sent, inference location or retention;
- third-party add-ons, suppliers, gateways or SSP arrangements;
- authentication/authorisation, identity validation or certificate lifecycle;
- data volumes approaching or crossing the 10,000-record threshold;
- major architecture changes, mergers, acquisitions or white-labelling;
- material security incident or significant control failure.

The ATO requires provider details to remain accurate and its terms require true and correct information. Confirm the specific notification mechanism and timing with the DPO.

## 5. Annual assurance cycle

At least annually, and whenever a material change occurs:
1. confirm legal entity, ABN, product and service scope;
2. confirm OSF category and API risk ratings remain accurate;
3. review all OSF controls and supporting evidence;
4. revalidate hosting regions and subprocessors;
5. review users, privileged access and MFA;
6. test key rotation, backups, restore and incident response;
7. review vulnerabilities, penetration test findings and remediation;
8. test connector scopes, revocation, tenant isolation and webhook security;
9. review AI data processing and privacy impact;
10. confirm ATO specifications, taxonomy and validation rules are current;
11. review PVT/production service health, errors and reconciliation;
12. submit any required annual review material and close DPO actions.

## 6. Records and retention

Maintain a controlled evidence register for:
- registration and DPO correspondence;
- product/service IDs (store actual secrets separately);
- ATO specifications and version history;
- conformance/self-certification results;
- OSF questionnaire and DPO feedback;
- PVT evidence and production approvals;
- customer authority/consent records;
- access and audit logs;
- incident, vulnerability and change records;
- supplier/subprocessor assessments;
- annual reviews and product changes.

The ATO's published DSP requirements specify a minimum 12-month retention for audit logs for relevant categories. Other tax, corporate, privacy and employment records may have different retention requirements. Use a record-by-record schedule; do not assume one retention period applies to all data.

## 7. Suspension and kill-switch policy

The product must be able to disable:
- ATO outbound transmission by service;
- an individual provider connector;
- a compromised tenant or user;
- AI data egress;
- a compromised machine credential/product ID.

A disable action must not delete evidence needed to investigate or reconcile in-flight transactions. The system must show pending/unknown states clearly and provide a controlled reconciliation path before any retry.
