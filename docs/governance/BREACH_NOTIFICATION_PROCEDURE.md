# Breach Notification and Response Procedure

| Field              | Value                        |
|--------------------|------------------------------|
| **Document ID**    | BNP-001                      |
| **Version**        | 1.0                          |
| **Classification** | External                     |
| **Owner**          | CISO / Compliance Lead       |
| **Effective Date** | 2026-02-17                   |
| **Next Review**    | 2026-08-17                   |
| **Approved By**    | Executive Leadership         |

---

## 1. Purpose

This document defines ClearCompliance's mandatory breach notification and response procedures. It ensures the organisation meets its obligations under:

- **DSPANZ SSAM Domain 9** (Breach Reporting) -- requiring notification to platform partners within 30 days of a confirmed data breach.
- **OAIC Notifiable Data Breach (NDB) scheme** under Part IIIC of the Privacy Act 1988 (Cth) -- requiring notification to the Australian Information Commissioner and affected individuals within 72 hours of an Eligible Data Breach assessment.
- **ATO Digital Service Provider (DSP)** incident notification requirements -- requiring notification to the ATO when tax agent or taxpayer data held under DSP obligations is compromised.
- **Platform partner agreements** with Xero, MYOB, Intuit, Square, Employment Hero, and banking/CDR data holders -- each imposing contractual notification obligations.

This procedure applies to all personnel, contractors, and third-party service providers who handle data on behalf of ClearCompliance or its customers.

---

## 2. Scope

This procedure covers all security incidents that affect, or have the potential to affect, customer data received from or processed on behalf of integrated platforms and their end users. Specifically, this includes:

- Personal information (names, email addresses, phone numbers, tax file numbers, bank account details) ingested via platform APIs.
- Financial data (transactions, invoices, payroll records, BAS lodgement data, superannuation records) synchronised from accounting, payroll, and banking integrations.
- Authentication credentials (OAuth tokens, API keys, refresh tokens) stored for platform connectivity.
- Metadata and audit trails that could identify individuals or reveal the nature of their financial affairs.
- Any data subject to the Consumer Data Right (CDR) regime received through accredited intermediaries.

Out of scope: incidents affecting only ClearCompliance's internal corporate systems where no customer or platform data is involved. Such incidents are handled under the general Information Security Policy (ISP-001).

---

## 3. Definitions

| Term | Definition |
|------|------------|
| **Data Breach** | Unauthorised access to, unauthorised disclosure of, loss of, or unauthorised modification of personal or financial data held by ClearCompliance, whether accidental or deliberate. |
| **Eligible Data Breach** | A data breach where: (a) there is unauthorised access to, or unauthorised disclosure of, personal information, or information is lost in circumstances where unauthorised access or disclosure is likely to occur; and (b) a reasonable person would conclude that the access or disclosure would be likely to result in serious harm to any of the individuals to whom the information relates. This is the threshold that triggers mandatory notification under the OAIC NDB scheme (s26WE Privacy Act 1988). |
| **Platform Partner** | Any third-party software vendor or data holder whose API ClearCompliance integrates with, including but not limited to: Xero, MYOB, Intuit (QuickBooks Online), Square, Employment Hero, KeyPay, Reckon, and banking aggregators (e.g., Basiq). |
| **Affected Individual** | Any natural person whose personal information or financial data was, or is reasonably believed to have been, compromised as a result of a data breach. |
| **Incident Commander** | The designated person who assumes overall coordination of the breach response. Defaults to the CISO; escalates to CEO for P1 incidents. |
| **Containment** | Actions taken to limit the scope and impact of a breach, including isolating affected systems, revoking credentials, and blocking unauthorised access. |
| **Remediation** | Actions taken to address the root cause of a breach and restore systems to a secure state. |
| **Serious Harm** | As defined by the OAIC, includes physical, psychological, emotional, financial, and reputational harm. Factors considered include the type of information, sensitivity, protections in place, the nature of the harm, and the entity that obtained the information. |

---

## 4. Detection and Classification

### 4.1 Severity Levels

| Level | Name | Description | Example | Response SLA |
|-------|------|-------------|---------|--------------|
| **P1** | Critical | Active, confirmed breach with data exfiltration or ongoing unauthorised access. | Attacker has exfiltrated customer financial records; ransomware encrypting production database. | Immediate -- all-hands response. |
| **P2** | High | Suspected breach with strong indicators of compromise but exfiltration not yet confirmed. | Unusual API call pattern detected from a compromised OAuth token; unauthorised login to admin panel. | Response within 1 hour. |
| **P3** | Medium | Anomaly detected that could indicate a breach but may have benign explanations. | AI z-score anomaly flagged on PAYGW rate deviation; failed login attempts from unexpected geography. | Response within 4 hours. |
| **P4** | Low | Investigated and determined to be a false positive, or a minor policy violation with no data impact. | Automated scanner false positive; employee accessed data within their authorised scope but triggered an alert. | Response within 24 hours. |

### 4.2 Detection Sources

Breaches and potential incidents may be detected through any of the following channels:

1. **Automated monitoring alerts** -- Infrastructure monitoring (CloudWatch, GuardDuty), application-level health checks, and WAF/IDS alerts.
2. **Security audit logs** -- Immutable AuditLog entries recording all data access, modifications, and administrative actions. Anomalous patterns are flagged for review.
3. **AI anomaly detection** -- ClearCompliance's built-in z-score analysis engine, which identifies statistical outliers in PAYGW rates, GST amounts, and transaction volumes across periods.
4. **User reports** -- Customer support tickets, direct reports from end users, or reports from internal staff who observe suspicious activity.
5. **Platform partner notifications** -- Alerts from Xero, MYOB, Intuit, or other partners indicating suspicious activity associated with ClearCompliance's API credentials or connected tenants.
6. **Third-party intelligence** -- Threat intelligence feeds, vulnerability disclosures (CVEs), or notifications from security researchers.
7. **Routine security assessments** -- Findings from penetration testing, code reviews, or compliance audits.

### 4.3 Classification Criteria

When triaging a potential incident, the Incident Commander must assess and document:

| Factor | Considerations |
|--------|---------------|
| **Data types affected** | Personal information, TFNs, bank account details, financial records, health information, CDR data. Higher sensitivity raises severity. |
| **Number of records** | Estimated count of individual records and distinct individuals affected. |
| **Blast radius** | Number of organisations (tenants), platform partners, and geographic jurisdictions involved. Multi-tenant breaches are automatically P1. |
| **Ongoing vs. contained** | Whether the breach vector is still active or has been isolated. Active breaches are P1 until contained. |
| **Likelihood of serious harm** | Assessment against the OAIC's serious harm test, considering the nature of the data, protections in place (encryption at rest/in transit), and the likely recipient of the data. |

---

## 5. Notification Timeline

The following timeline governs all breach notification obligations. Timings are measured from T+0, the moment the incident is first detected.

| Timeframe | Action | Responsible Party | Regulatory Basis |
|-----------|--------|-------------------|------------------|
| **T+0** | Incident detected. Security team activated. Incident Commander assigned. Incident channel opened. | Security team / On-call engineer | Internal policy |
| **T+1h** | Initial triage complete. Severity level assigned (P1--P4). Containment actions initiated for P1/P2. | Incident Commander | Internal policy |
| **T+4h** | Preliminary assessment documented: scope, data types, affected tenants, containment status. Decision on whether the breach is an Eligible Data Breach commenced. | Incident Commander + Legal | s26WH Privacy Act (reasonable steps to assess) |
| **T+24h** | Internal executive notification. CEO, CTO, and board chair briefed for P1/P2 incidents. Legal counsel engaged. | Incident Commander | Internal policy |
| **T+72h** | **OAIC notification** submitted if the breach is assessed as an Eligible Data Breach under s26WE of the Privacy Act 1988. Notification made via the OAIC's Notifiable Data Breaches form. | Compliance Lead / Legal | Part IIIC Privacy Act 1988 |
| **T+72h** | **Notification to affected individuals** if the breach is an Eligible Data Breach. Notification delivered via email (or other appropriate channel) containing all elements specified in Section 6. | Compliance Lead | s26WK Privacy Act 1988 |
| **T+30 days** | **Platform partner notification** to all affected platform partners. Notification must include the details specified in Section 7. This satisfies DSPANZ SSAM Domain 9 requirements. | Compliance Lead / CTO | DSPANZ SSAM Domain 9 |
| **T+30 days** | **ATO DSP notification** if tax agent data, taxpayer data, or ATO-sourced information was affected. Notification via the ATO's DSP incident reporting process. | Compliance Lead | ATO DSP Program requirements |

**Important notes:**

- The 30-day maximum for DSPANZ SSAM and ATO notification does not prevent earlier notification. ClearCompliance will notify platform partners as soon as practicable after confirming the breach scope.
- If a breach is assessed as NOT an Eligible Data Breach, the assessment and reasoning must be documented and retained for five years per s26WR of the Privacy Act.
- If new information emerges that changes the severity or scope, the timeline resets for newly identified affected parties and platforms.

---

## 6. Notification Content

All breach notifications, regardless of recipient, must contain the following information (tailored to the audience):

### 6.1 Notification to the OAIC

As required by s26WK of the Privacy Act 1988:

1. **Identity and contact details** of ClearCompliance (entity name, ABN, contact officer, phone, email).
2. **Description of the breach** -- what happened, how it occurred, and when it was detected.
3. **Types of personal information involved** -- categories of data (e.g., names, TFNs, bank details, financial records).
4. **Number of affected individuals** -- exact count or best estimate with methodology.
5. **Recommendations for affected individuals** -- steps individuals should take to protect themselves (e.g., monitor bank accounts, change passwords, contact IDCARE).

### 6.2 Notification to Affected Individuals

Must be written in plain language and include:

1. **What happened** -- a clear, non-technical description of the breach.
2. **What data was involved** -- specific types of their data that were compromised.
3. **What ClearCompliance is doing** -- containment and remediation actions taken.
4. **What the individual should do** -- actionable recommendations (e.g., change passwords, enable MFA, monitor financial statements, contact their bank).
5. **Support resources** -- contact details for ClearCompliance's support team, IDCARE (1800 595 160), and the OAIC.
6. **Apology and commitment** -- acknowledgement of the impact and commitment to preventing recurrence.

### 6.3 Notification to Platform Partners

Must include:

1. **Nature of the breach** -- technical description of the incident vector and timeline.
2. **Types of data involved** -- platform-specific data categories (e.g., Xero tenant financial data, QBO realm transaction data).
3. **Number of affected records and individuals** -- broken down by platform where possible.
4. **Affected identifiers** -- tenant IDs, realm IDs, merchant IDs, business IDs, or API keys as applicable (see Section 7).
5. **Containment actions taken** -- specific technical steps (token revocation, system isolation, key rotation).
6. **Remediation steps** -- root cause fix, security enhancements, timeline for completion.
7. **Contact information** -- designated incident contact at ClearCompliance for ongoing coordination.
8. **Request for partner action** -- any actions required from the platform partner (e.g., revoking app-level tokens, notifying their affected users).

### 6.4 Notification to the ATO

Must include:

1. **DSP registration details** -- ClearCompliance's DSP identifier and registered business details.
2. **Description of the incident** -- nature, scope, and timeline.
3. **Tax data affected** -- types of ATO-sourced or tax-related data compromised (e.g., TFNs, BAS data, PAYG withholding, STP records).
4. **Number of affected tax agents and taxpayers**.
5. **Containment and remediation actions**.
6. **Steps taken to prevent recurrence**.

---

## 7. Platform-Specific Notification Procedures

### 7.1 Xero

| Item | Detail |
|------|--------|
| **Primary contact** | api@xero.com |
| **Secondary contact** | Xero Partner Portal -- raise a support case under "Security Incident" |
| **Required information** | Xero tenant IDs affected, Xero-specific data types (invoices, contacts, bank transactions, payroll), timestamp range of exposure, OAuth2 client ID |
| **Token revocation** | Immediately revoke all affected Xero OAuth2 access and refresh tokens via the Xero API. Request Xero to revoke app-level consent if warranted. |

### 7.2 MYOB

| Item | Detail |
|------|--------|
| **Primary contact** | apisupport@myob.com |
| **Secondary contact** | MYOB Developer Portal support channel |
| **Required information** | API key / developer partner ID, affected company files, data types compromised (accounts, contacts, payroll, tax codes), timestamp range |
| **Token revocation** | Revoke MYOB OAuth2 tokens. Request MYOB to invalidate app-level credentials if the breach involves ClearCompliance's own API keys. |

### 7.3 Intuit / QuickBooks Online

| Item | Detail |
|------|--------|
| **Primary contact** | Intuit Developer Portal -- open support ticket (Product: QuickBooks Online, Category: Security) |
| **Secondary contact** | Intuit security team via developer portal escalation |
| **Required information** | Realm IDs affected, data types (invoices, customers, employees, payroll, tax), OAuth2 client ID, timestamp range of exposure |
| **Token revocation** | Revoke all affected QBO OAuth2 tokens via the Intuit API. Request Intuit to revoke app-level access if warranted. |

### 7.4 Square

| Item | Detail |
|------|--------|
| **Primary contact** | Square Developer Forums or developer support channel |
| **Secondary contact** | Square Partner support escalation |
| **Required information** | Merchant IDs affected, data types (payments, customers, catalogue items), OAuth2 application ID, timestamp range |
| **Token revocation** | Revoke all affected Square OAuth2 tokens. |

### 7.5 Employment Hero

| Item | Detail |
|------|--------|
| **Primary contact** | Employment Hero developer portal support |
| **Secondary contact** | Employment Hero partner manager (if assigned) |
| **Required information** | Business IDs affected, data types (employees, payroll, leave, super), API key identifier, timestamp range |
| **Token revocation** | Revoke API keys and OAuth tokens for affected integrations. |

### 7.6 Banking / Consumer Data Right (CDR)

| Item | Detail |
|------|--------|
| **Primary contact** | Accredited intermediary (e.g., Basiq) -- notify via their incident reporting process |
| **Regulatory contact** | ACCC CDR team (if CDR data is involved) via cdr@accc.gov.au |
| **Required information** | Affected bank accounts (de-identified where possible), data types (transactions, balances, account details), intermediary reference IDs, timestamp range |
| **Additional obligations** | CDR data breaches may trigger separate notification requirements under the Competition and Consumer Act 2010 (CDR Rules). Engage legal counsel to assess. |

---

## 8. Containment Actions

### 8.1 Immediate (T+0 to T+1h)

These actions are taken as soon as a P1 or P2 incident is confirmed:

1. **Revoke compromised OAuth tokens** -- Programmatically revoke all OAuth2 access and refresh tokens for affected platform integrations via each platform's revocation endpoint.
2. **Rotate encryption keys** -- Rotate any encryption keys that may have been exposed, including database encryption keys, JWT signing secrets, and API keys.
3. **Isolate affected systems** -- Network-isolate compromised hosts or containers. In AWS ECS, stop affected tasks and update security groups to block inbound/outbound traffic.
4. **Preserve forensic evidence** -- Snapshot affected EBS volumes, export CloudWatch logs, and preserve container images before any remediation changes.
5. **Activate incident channel** -- Establish a dedicated communication channel (e.g., Slack incident channel) for real-time coordination.

### 8.2 Short-Term (T+1h to T+24h)

1. **Force password reset** -- Require all affected users to reset their ClearCompliance passwords on next login.
2. **Disable compromised integrations** -- Temporarily disable all connector instances for affected platform integrations until the breach vector is confirmed and patched.
3. **Review access logs** -- Analyse AuditLog entries, API gateway access logs, and database query logs to determine the full scope of unauthorised access.
4. **Enable enhanced monitoring** -- Increase logging verbosity and alert sensitivity on affected systems and adjacent infrastructure.
5. **Engage external support** -- If warranted by severity, engage external incident response specialists and/or legal counsel.

### 8.3 Medium-Term (T+24h to T+14 days)

1. **Forensic investigation** -- Conduct a thorough forensic analysis to determine root cause, attack vector, dwell time, and full extent of data access.
2. **Patch vulnerability** -- Develop, test, and deploy a fix for the vulnerability that enabled the breach.
3. **Restore from clean backup** -- If data integrity is compromised, restore affected databases from the most recent verified-clean backup. Validate data integrity using ClearCompliance's deterministic ledger verification (SHA-256 hash chain).
4. **Re-establish integrations** -- Generate new OAuth2 credentials and API keys, re-authorise platform connections, and verify data synchronisation integrity.
5. **Conduct security review** -- Review and harden related systems, dependencies, and access controls to prevent similar incidents.

---

## 9. Post-Incident

### 9.1 Root Cause Analysis

A formal root cause analysis (RCA) must be completed within **14 calendar days** of incident closure. The RCA document must include:

1. **Timeline** -- Detailed chronological account of the incident from initial compromise through detection, containment, and remediation.
2. **Root cause** -- The underlying vulnerability, misconfiguration, or process failure that enabled the breach.
3. **Contributing factors** -- Any secondary factors that increased the severity or delayed detection/response.
4. **Impact assessment** -- Final count of affected records, individuals, tenants, and platform partners.
5. **Remediation actions** -- All technical and procedural changes implemented.
6. **Lessons learned** -- What worked well, what did not, and specific improvements for future incidents.
7. **Action items** -- Assigned tasks with owners and deadlines for all follow-up work.

### 9.2 Plan Updates

Following each P1 or P2 incident:

- Update this Breach Notification Procedure with lessons learned.
- Update the Information Security Policy (ISP-001) if control gaps were identified.
- Update the Disaster Recovery and BCP (DR-001) if recovery procedures proved inadequate.
- Update the Vulnerability Management Policy if detection or patching gaps contributed.

### 9.3 Platform Re-Certification

- Re-certify affected platform integrations by completing any partner-required security assessments or audits.
- Provide post-incident reports to platform partners as requested.
- Re-apply for marketplace listing if listing was suspended during the incident.

### 9.4 DSPANZ SSAM Self-Assessment Update

If the incident resulted in material changes to security controls, update the DSPANZ SSAM self-assessment to reflect:

- New or modified controls implemented.
- Changes to the risk register.
- Updated evidence of control effectiveness.

---

## 10. Record Keeping

### 10.1 Incident Logging

All security incidents, regardless of severity, are logged in ClearCompliance's immutable **AuditLog** system:

- AuditLog entries are append-only (Prisma middleware enforces immutability -- updates and deletes are blocked).
- Entries include: entityType (`INCIDENT`), action (`BREACH_DETECTED`, `BREACH_CONTAINED`, `BREACH_NOTIFIED`, `BREACH_CLOSED`), entityId (incident reference), metadata (JSON with full incident details), userId, organisationId, and timestamp.
- **Retention period: 7 years** minimum, consistent with ATO record-keeping requirements and the Privacy Act.

### 10.2 Incident Reports

Formal incident reports are filed in the `docs/governance/incidents/` directory with the naming convention:

```
INCIDENT-YYYY-MM-DD-<short-description>.md
```

Each report follows the RCA structure defined in Section 9.1 and is version-controlled in the repository.

### 10.3 Breach Register

A breach register is maintained that records, at minimum:

- Incident reference number and date.
- Severity level (P1--P4).
- Description of the breach.
- Whether it was assessed as an Eligible Data Breach (and reasoning).
- Notifications issued (OAIC, individuals, platform partners, ATO).
- Outcome and closure date.

This register satisfies the record-keeping obligation under s26WR of the Privacy Act 1988 (assessment records must be retained for 5 years after assessment is completed).

### 10.4 Board Reporting

A **quarterly incident summary** is prepared for the board/directors, covering:

- Total incidents by severity level.
- Eligible Data Breaches (if any) and notification status.
- Key metrics: mean time to detect (MTTD), mean time to contain (MTTC), mean time to notify (MTTN).
- Trend analysis and risk outlook.
- Status of outstanding remediation actions from prior incidents.

---

## 11. Testing and Drills

### 11.1 Tabletop Exercise (Annual)

A scenario-based tabletop exercise is conducted **annually** to test the organisation's breach response capability:

- **Participants**: CISO, CTO, CEO, Legal, Customer Support, Engineering leads.
- **Scenario**: A realistic breach scenario involving platform data compromise (rotated annually across P1 scenarios: credential theft, insider threat, supply chain attack, ransomware).
- **Outputs**: Assessment of decision-making, communication effectiveness, and notification timeliness. Action items for procedure improvements.
- **Scheduling**: Q1 each calendar year. Next scheduled: Q1 2027.

### 11.2 Technical Drill (Semi-Annual)

A hands-on technical drill is conducted **every six months** to validate:

- Token revocation procedures for each platform integration.
- Encryption key rotation processes.
- System isolation and forensic preservation procedures.
- Backup restoration and data integrity verification (ledger hash chain validation).
- Monitoring and alerting responsiveness.

**Scheduling**: Q1 and Q3 each calendar year. Next scheduled: Q3 2026.

### 11.3 Notification Workflow Test (Annual)

An annual test of the notification workflow to verify:

- **Contact information accuracy** -- Confirm that email addresses, portal URLs, and support channels for all platform partners (Xero, MYOB, Intuit, Square, Employment Hero, banking intermediaries) are current and operational.
- **OAIC submission process** -- Verify access to the OAIC Notifiable Data Breaches online form and that designated personnel have appropriate credentials.
- **ATO DSP reporting channel** -- Confirm the ATO incident reporting process is understood and accessible.
- **Internal communication** -- Test the incident escalation chain and confirm all personnel in the response team have current contact details.
- **Template readiness** -- Verify that notification templates (OAIC, individual, platform partner, ATO) are up to date and pre-approved by Legal.

**Scheduling**: Q2 each calendar year. Next scheduled: Q2 2026.

---

## Appendix A: Escalation Contacts

| Role | Primary Contact | Backup Contact |
|------|----------------|----------------|
| Incident Commander | CISO | CTO |
| Executive Sponsor | CEO | COO |
| Legal Counsel | General Counsel | External firm (on retainer) |
| Platform Relations | CTO | Head of Engineering |
| Customer Communications | Head of Support | Marketing Lead |
| Privacy Officer | Compliance Lead | CISO |

---

## Appendix B: External Contacts

| Entity | Contact | Purpose |
|--------|---------|---------|
| OAIC | notifiabledatabreaches.gov.au | Eligible Data Breach notification |
| ATO DSP Program | ato.gov.au/dsp | Tax data incident reporting |
| ACCC CDR Team | cdr@accc.gov.au | CDR data breach notification |
| IDCARE | 1800 595 160 | Identity and cyber support for affected individuals |
| Xero API Security | api@xero.com | Platform incident notification |
| MYOB API Support | apisupport@myob.com | Platform incident notification |
| Intuit Developer | developer.intuit.com | Platform incident notification |
| ACSC (ASD) | cyber.gov.au/report | Critical cyber incident reporting |

---

## Appendix C: Regulatory References

| Reference | Description |
|-----------|-------------|
| Privacy Act 1988 (Cth), Part IIIC | Notifiable Data Breaches scheme |
| Privacy Act 1988 (Cth), s26WE | Eligible Data Breach threshold |
| Privacy Act 1988 (Cth), s26WH | Duty to assess suspected breaches |
| Privacy Act 1988 (Cth), s26WK | Content of notification to individuals |
| Privacy Act 1988 (Cth), s26WR | Record-keeping for assessments (5 years) |
| DSPANZ SSAM Domain 9 | Breach Reporting obligations for software providers |
| ATO DSP Operational Framework | Incident notification for digital service providers |
| Competition and Consumer Act 2010, CDR Rules | Consumer Data Right breach obligations |
| ISO/IEC 27001:2022, A.5.24--A.5.28 | Information security incident management controls |
| NIST SP 800-61 Rev. 2 | Computer Security Incident Handling Guide |

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-17 | CISO / Compliance Lead | Initial release |

---

*This document is reviewed semi-annually or following any P1/P2 incident, whichever occurs first. The next scheduled review is 2026-08-17.*
