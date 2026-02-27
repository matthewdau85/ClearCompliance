# Personnel Security Policy

**Document ID:** PSP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** HR / CISO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This policy defines the security requirements for personnel throughout their lifecycle with ClearCompliance — from screening through onboarding, during employment, and at separation. It ensures that individuals with access to sensitive tax and payroll data are appropriately vetted and managed.

This policy supports:
- ATO DSP OSF Domain D2 (Personnel Security)
- ISO 27001 Annex A.6.1-A.6.6 (People Controls)
- SOC 2 CC1.4 (Competence and Accountability)

## 2. Scope

This policy applies to:
- Full-time and part-time employees
- Contractors, consultants, and temporary staff
- Third-party personnel with system access

## 3. Pre-Employment Screening

### 3.1 Background Checks

All personnel with access to ClearCompliance systems or client data must undergo:

| Check | Required For | Provider |
|-------|-------------|----------|
| Identity verification | All personnel | Government-issued ID |
| Right to work | All personnel | VEVO or equivalent |
| Criminal history check | All personnel | Australian Federal Police or state equivalent |
| Reference check (2 professional) | Employees and long-term contractors | Direct contact |
| Qualification verification | Where qualifications are required for role | Issuing institution |
| Financial background check | Personnel with access to financial data or encryption keys | Credit reporting agency |

### 3.2 Screening Frequency

- Initial screening: before system access is granted
- Rescreening: every 3 years, or upon role change to higher privilege level
- Contractor renewal: at each contract renewal

## 4. Onboarding

### 4.1 Security Onboarding Checklist

| Step | Responsibility | Timeline |
|------|---------------|----------|
| Background check completion | HR | Before start date |
| Sign confidentiality agreement / NDA | HR + Legal | Day 1 |
| Acknowledge Information Security Policy (ISP-001) | Employee + CISO | Day 1 |
| Acknowledge Acceptable Use Policy (AUP-001) | Employee + HR | Day 1 |
| Security awareness training | Employee | Within 30 days |
| Provision system access (role-appropriate) | Engineering Lead / Operations | Day 1-3 |
| Assign to organisation and role in RBAC | Engineering Lead | Day 1-3 |
| Issue equipment (if applicable) | IT | Day 1 |

### 4.2 Access Provisioning

- Access is provisioned based on the principle of least privilege
- New personnel receive the minimum RBAC role required for their function
- OWNER and ADMIN roles require explicit CISO approval
- Access to production systems requires Engineering Lead approval

## 5. During Employment

### 5.1 Security Awareness Training

| Training | Frequency | Audience | Content |
|----------|-----------|----------|---------|
| Security awareness | Annually | All personnel | OWASP Top 10, social engineering, data handling, incident reporting |
| Secure coding | Annually | Engineering team | Injection prevention, auth best practices, cryptographic controls |
| Privacy training | Annually | All personnel | APPs, data classification, data minimisation, breach reporting |
| Role-specific | On assignment | Privileged roles | Key rotation, incident command, regulator access management |

### 5.2 Performance and Compliance

- Policy violations are handled per ISP-001 Section 13 (Enforcement)
- Access reviews are conducted quarterly by CISO
- Personnel moving to higher-privilege roles undergo additional screening

### 5.3 Confidentiality Obligations

All personnel must:
- Maintain confidentiality of client data, system credentials, and internal documentation
- Not disclose Confidential or Internal information to unauthorised parties
- Return all company materials and revoke access upon separation
- Confidentiality obligations survive termination for 2 years (or as specified in agreement)

## 6. Role Changes

When personnel change roles within ClearCompliance:

1. **Access review:** Current access revoked; new access provisioned per new role
2. **Screening:** Additional screening if moving to higher-trust role
3. **Training:** Role-specific training for new responsibilities
4. **Documentation:** Role change recorded in HR system and audit trail

## 7. Separation (Offboarding)

### 7.1 Separation Checklist

| Step | Responsibility | Timeline |
|------|---------------|----------|
| Revoke all system access (RBAC, SSH keys, VPN) | Engineering Lead / Operations | Same day as separation |
| Revoke code repository access | Engineering Lead | Same day |
| Revoke CI/CD pipeline access | Engineering Lead | Same day |
| Collect company equipment | IT / HR | Same day |
| Rotate any shared credentials the person had access to | Operations Lead | Within 24 hours |
| Confirm return of all confidential materials | HR | Within 5 business days |
| Conduct exit security briefing (remind of confidentiality obligations) | CISO / HR | Last day |
| Update organisational records | HR | Within 5 business days |
| Audit log review for anomalous activity during notice period | Security Lead | Within 7 days |

### 7.2 Emergency Separation

For immediate terminations or suspected security incidents:
1. All system access revoked immediately (within 1 hour)
2. Active sessions terminated
3. All credentials the person had access to rotated
4. Audit log review conducted immediately
5. Devices seized and forensically preserved if investigation warranted

## 8. Contractor Management

| Requirement | Detail |
|-------------|--------|
| Screening | Same as employees (Section 3) |
| NDA | Signed before access granted |
| Access scope | Limited to specific project/system scope |
| Access duration | Time-limited; tied to contract term |
| Offboarding | Same checklist as employees; triggered at contract end |
| Monitoring | Activity reviewed monthly during engagement |

## 9. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Acceptable Use Policy | AUP-001 |
| Privacy Policy | PP-001 |
| Risk Management Framework | RMF-001 |
| Incident Response Runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |

## 10. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | HR / Security | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Reviewed | — | Legal | Pending |
| Approved | — | Executive | Pending |

---

*Personnel Security Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: PSP-001*
