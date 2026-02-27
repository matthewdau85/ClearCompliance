# Acceptable Use Policy

**Document ID:** AUP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / HR
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This policy defines the acceptable and prohibited uses of ClearCompliance systems, data, and services for all personnel and authorised users. It protects the integrity, confidentiality, and availability of the APGMS platform and the client data it processes.

This policy supports:
- ATO DSP OSF Domain D3 (Information Security)
- ISO 27001 Annex A.5.10 (Acceptable Use of Information)
- SOC 2 CC1.4 (Accountability)

## 2. Scope

This policy applies to:
- All ClearCompliance employees, contractors, and consultants
- Client organisation users accessing the platform
- Regulators with granted access tokens
- Any individual with access to ClearCompliance systems

## 3. Acceptable Use

### 3.1 ClearCompliance Personnel

Personnel may use ClearCompliance systems to:
- Develop, test, and maintain the APGMS platform
- Respond to security incidents and support requests
- Perform authorised administrative operations
- Access documentation and internal resources for work purposes
- Run approved security testing in designated environments

### 3.2 Client Organisation Users

Client users may use the platform to:
- Manage compliance periods and tax obligations for their organisation
- Create and review ledger entries
- Generate and download evidence packs
- View audit logs for their organisation
- Manage organisation settings within their role permissions

### 3.3 Regulators

Regulators may use granted access to:
- View compliance periods for the scoped organisation
- Download evidence packs
- Review audit logs
- All access is read-only and audit-logged

## 4. Prohibited Use

The following activities are prohibited for all users:

### 4.1 Data and Access
- Accessing data belonging to other organisations (tenant boundary violation)
- Sharing authentication credentials or access tokens with unauthorised parties
- Attempting to bypass RBAC controls or escalate privileges
- Extracting data in bulk beyond normal operational use
- Retaining client data on personal devices or unapproved storage

### 4.2 System Integrity
- Modifying or attempting to modify audit logs or ledger entries outside of approved system processes
- Tampering with evidence packs or cryptographic signatures
- Disabling or bypassing security controls (rate limiting, input validation, CORS)
- Introducing malicious code, backdoors, or unauthorised software
- Running unauthorised security scans or penetration tests against production systems

### 4.3 Operational
- Using production systems for non-work-related purposes
- Sharing system documentation marked Internal or Confidential externally without authorisation
- Using ClearCompliance systems for activities that violate Australian law
- Circumventing pre-commit hooks or CI gates without documented justification and CISO approval
- Force-pushing to protected branches

### 4.4 Credentials and Secrets
- Committing secrets, API keys, or credentials to source control
- Storing production encryption keys on personal devices
- Sharing database connection strings or encryption keys via insecure channels (email, chat)
- Retaining cryptographic key material after role change or departure

## 5. Monitoring and Audit

ClearCompliance monitors system usage to ensure policy compliance:
- All API requests are logged with user identity, timestamp, and action
- Audit logs are hash-chained and immutable
- CI/CD pipeline activity is logged
- Code commits are attributed to named authors
- Regulator token usage is tracked (useCount, lastUsedAt)

Users should have no expectation of privacy when using ClearCompliance systems for work purposes.

## 6. Reporting

All users must report:
- Suspected security incidents or policy violations
- Unauthorised access or suspicious activity
- Lost or compromised credentials
- Vulnerabilities discovered in the platform

Reports should be directed to security@clearcompliance.example.com or via the incident response escalation path.

## 7. Enforcement

Violations of this policy may result in:
- Warning and mandatory security awareness refresher
- Temporary suspension of system access
- Permanent revocation of access
- Termination of employment or contract
- Legal action where warranted (particularly for data theft or intentional sabotage)

Enforcement action is proportional to the severity and intent of the violation.

## 8. Acknowledgement

All users must acknowledge this policy:
- Employees: during onboarding and annually thereafter
- Contractors: before system access is granted
- Client users: via platform terms of service
- Regulators: via token issuance terms

## 9. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Personnel Security Policy | PSP-001 |
| Privacy Policy | PP-001 |
| Incident Response Runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |

## 10. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | CISO | 2026-02-06 |
| Reviewed | — | HR | Pending |
| Reviewed | — | Legal | Pending |
| Approved | — | Executive | Pending |

---

*Acceptable Use Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: AUP-001*
