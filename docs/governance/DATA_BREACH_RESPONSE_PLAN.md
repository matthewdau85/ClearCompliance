# Data Breach Response Plan

**Document ID:** DBRP-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Internal — Governance Policy
**Legal Basis:** Privacy Act 1988 Part IIIC (Notifiable Data Breaches scheme); Cyber Security Act 2024

---

## 1. Purpose

This document defines the response procedures for suspected or confirmed data breaches affecting personal information held by ClearCompliance. It ensures compliance with the Notifiable Data Breaches (NDB) scheme under Part IIIC of the Privacy Act 1988 and the mandatory cyber incident reporting obligations under the Cyber Security Act 2024.

## 2. Scope

This plan covers all personal information processed by ClearCompliance, including:

- User account data (names, emails, roles)
- Financial data (ledger entries, BAS returns, payroll amounts)
- Government identifiers (ABNs)
- Connector credentials (OAuth tokens, API keys)
- Authentication data (password hashes, MFA secrets, refresh tokens)

## 3. Definitions

- **Eligible Data Breach:** Unauthorised access to, or disclosure of, personal information that a reasonable person would conclude is likely to result in serious harm to affected individuals.
- **Serious Harm:** Financial loss, identity theft, damage to reputation, or other forms of harm considering the type of information, sensitivity, and protective measures.
- **Assessment Period:** 30 days from the date the entity becomes aware of a breach (or has reasonable grounds to suspect one).

## 4. Response Phases

### Phase 1 — Contain (Target: within 1 hour of detection)

| Step | Action | Responsible | Tools |
|---|---|---|---|
| 1.1 | Identify the breach vector (compromised account, vulnerability, insider) | Security Lead | SecurityAuditLog, access logs |
| 1.2 | Isolate affected systems (revoke tokens, disable accounts, block IPs) | Security Lead | Admin API, AWS console |
| 1.3 | Preserve evidence (snapshot logs, database state, network captures) | Security Lead | AWS backup, log export |
| 1.4 | Notify internal stakeholders (CEO, CTO, legal counsel) | Security Lead | Phone, encrypted email |
| 1.5 | Create Incident record with status `BREACH_DETECTED` | Security Lead | POST /v1/incidents |

### Phase 2 — Assess (Target: within 24 hours)

| Step | Action | Responsible |
|---|---|---|
| 2.1 | Determine what personal information was accessed or disclosed | Security Lead |
| 2.2 | Identify affected individuals (which organisations, how many users) | Security Lead |
| 2.3 | Assess likelihood of serious harm using NDB criteria | Privacy Officer / Legal |
| 2.4 | Document assessment reasoning and conclusion | Privacy Officer |
| 2.5 | Update Incident status to `BREACH_ASSESSED` | Security Lead |

**NDB Assessment Criteria:**
- Type of personal information involved
- Sensitivity of the information
- Whether information is protected by security measures (encryption)
- The nature of the harm that could result
- The persons who have obtained or could obtain the information
- Whether a remedial action has reduced the risk of harm

### Phase 3 — Notify (Target: within 72 hours; statutory limit: 30 days)

#### 3.1 OAIC Notification (if eligible breach)

Submit notification via the [OAIC Notifiable Data Breach form](https://www.oaic.gov.au/privacy/notifiable-data-breaches/report-a-data-breach):

- Identity of the reporting entity
- Description of the breach
- Type of personal information involved
- Recommendations for affected individuals
- Contact details for further information

Update Incident with `oaicNotifiedAt` timestamp and OAIC reference number.

#### 3.2 ASD Notification (Cyber Security Act 2024)

If the breach involves a cyber security incident:

- Report to ASD/ACSC within 72 hours via [cyber.gov.au](https://www.cyber.gov.au/report)
- Include: incident type, affected systems, scope, containment actions taken
- Update Incident with `asdReportedAt` timestamp and ASD reference number

#### 3.3 Individual Notification

Notify affected individuals as soon as practicable after OAIC notification:

- Clear description of the breach in plain language
- Type of personal information involved
- Recommended steps to protect themselves (change passwords, monitor accounts)
- Contact details for support
- Update Incident with `individualsNotifiedAt` timestamp

Notification via:
- Email to registered account email addresses (primary)
- In-app notification banner (secondary)
- Organisation owner notification (for multi-user organisations)

### Phase 4 — Remediate (Target: within 7 days)

| Step | Action | Responsible |
|---|---|---|
| 4.1 | Patch the vulnerability or close the breach vector | Engineering |
| 4.2 | Force password reset for affected accounts (if credentials compromised) | Engineering |
| 4.3 | Rotate all potentially compromised encryption keys | Engineering |
| 4.4 | Review and update access controls | Security Lead |
| 4.5 | Update Incident status to `REMEDIATED` | Security Lead |

### Phase 5 — Review (Target: within 30 days)

| Step | Action | Responsible |
|---|---|---|
| 5.1 | Conduct post-incident review (root cause analysis) | All |
| 5.2 | Document lessons learned | Security Lead |
| 5.3 | Update this response plan based on findings | Privacy Officer |
| 5.4 | Test updated controls | Engineering |
| 5.5 | Close Incident with final status `CLOSED` | Security Lead |

## 5. Incident Model Fields

The `Incident` model in the database includes the following breach-related fields:

| Field | Type | Purpose |
|---|---|---|
| `breachSeverity` | String? | LOW, MEDIUM, HIGH, CRITICAL |
| `oaicNotifiedAt` | DateTime? | Timestamp of OAIC notification |
| `oaicReferenceNumber` | String? | OAIC case reference |
| `asdReportedAt` | DateTime? | Timestamp of ASD/ACSC report |
| `asdReferenceNumber` | String? | ASD case reference |
| `individualsNotifiedAt` | DateTime? | Timestamp of individual notifications |
| `affectedOrganisationCount` | Int? | Number of affected tenants |
| `affectedUserCount` | Int? | Number of affected individuals |

## 6. Roles and Responsibilities

| Role | Responsibility |
|---|---|
| **Security Lead** | Detection, containment, evidence preservation, incident management |
| **Privacy Officer** | NDB assessment, OAIC notification, individual notification content |
| **Legal Counsel** | Legal advice on notification obligations, regulatory liaison |
| **CEO/CTO** | Executive decisions, external communications, resource allocation |
| **Engineering** | Technical remediation, patching, key rotation |

## 7. Testing

This plan is tested via:

- **Quarterly tabletop exercise:** Walk through a simulated breach scenario
- **Annual full simulation:** Test notification workflows end-to-end (using test systems)
- **After every real incident:** Review and update based on lessons learned

## 8. Contact Information

| Contact | Method | Response Time |
|---|---|---|
| Security Lead | [security@clearcompliance.com.au] | < 1 hour |
| OAIC | [oaic.gov.au/privacy/notifiable-data-breaches](https://www.oaic.gov.au/privacy/notifiable-data-breaches) | Statutory |
| ASD/ACSC | [cyber.gov.au/report](https://www.cyber.gov.au/report) | 72 hours |

---

**Approved by:** [Pending — requires CEO, CTO, and Privacy Officer signatures]
**Next Review:** August 2026 (6-monthly)
