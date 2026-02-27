# Incident and Breach Response Plan

| Field              | Value                        |
|--------------------|------------------------------|
| **Document ID**    | IR-001                       |
| **Version**        | 2.0                          |
| **Classification** | Internal — Governance Policy |
| **Owner**          | CISO / Compliance Lead       |
| **Effective Date** | 2026-02-28                   |
| **Next Review**    | 2026-08-28                   |
| **Approved By**    | Executive Leadership (pending signatures) |
| **Legal Basis**    | Privacy Act 1988 Part IIIC (NDB scheme); Cyber Security Act 2024; DSPANZ SSAM Domain 9 |

> **Consolidation note:** This document merges the former Data Breach Response Plan (DBRP-001), Breach Notification Procedure (BNP-001), and Incident Response Plan (GOV-IR-001) into a single authoritative reference.

---

## 1. Purpose

This document defines the response procedures for all security events, data integrity issues, compliance failures, operational disruptions, and data breaches affecting the ClearCompliance platform and the personal information it holds. It ensures compliance with the Notifiable Data Breaches (NDB) scheme under Part IIIC of the Privacy Act 1988, mandatory cyber incident reporting under the Cyber Security Act 2024, DSPANZ SSAM Domain 9 breach reporting, and ATO DSP incident notification requirements.

## 2. Scope

This plan covers all incidents affecting:

- User account data (names, emails, roles)
- Financial data (ledger entries, BAS returns, payroll amounts, transactions, invoices)
- Government identifiers (ABNs, TFNs)
- Connector credentials (OAuth tokens, API keys)
- Authentication data (password hashes, MFA secrets, refresh tokens)
- Consumer Data Right (CDR) data received through accredited intermediaries
- Platform infrastructure (API gateway, database, connectors, desktop/mobile apps)

**Out of scope:** Incidents affecting only ClearCompliance's internal corporate systems where no customer or platform data is involved (handled under the general Information Security Policy ISP-001).

## 3. Definitions

| Term | Definition |
|------|------------|
| **Data Breach** | Unauthorised access to, disclosure of, loss of, or modification of personal or financial data, whether accidental or deliberate. |
| **Eligible Data Breach** | A data breach where unauthorised access/disclosure has occurred (or is likely), and a reasonable person would conclude it is likely to result in serious harm (s26WE Privacy Act 1988). |
| **Serious Harm** | Financial loss, identity theft, reputational damage, or other harm — assessed considering information type, sensitivity, protections, harm nature, and who obtained the information. |
| **Assessment Period** | 30 days from when the entity becomes aware of a breach or has reasonable grounds to suspect one. |
| **Platform Partner** | Third-party vendor whose API ClearCompliance integrates with (Xero, MYOB, Intuit, Square, Employment Hero, KeyPay, Reckon, banking aggregators). |
| **Incident Commander** | The person coordinating overall breach response. Defaults to CISO; escalates to CEO for P0 incidents. |

---

## 4. Incident Classification

### 4.1 Severity Levels

| Level | Name | Definition | Response Time | Escalation |
|-------|------|-----------|---------------|------------|
| **P0** | Critical | Data breach with exfiltration, cross-tenant exposure, authentication bypass, financial calculation error on lodged BAS, ransomware | Immediate (< 15 min) | Engineering Lead + CEO |
| **P1** | High | Suspected breach with indicators of compromise, service outage, privilege escalation, failed BAS lodgment | < 1 hour | Engineering Lead |
| **P2** | Medium | Anomaly detected, degraded performance, non-critical feature failure, single-user access issue | < 4 hours | On-call Engineer |
| **P3** | Low | False positive, minor policy violation with no data impact, UI defect, documentation gap | Next business day | Backlog |

### 4.2 Incident Categories

| Category | Examples | Default Severity |
|----------|----------|-----------------|
| **Security** | Authentication bypass, cross-tenant access, privilege escalation, credential exposure | P0–P1 |
| **Data Integrity** | Ledger corruption, incorrect calculation, audit log gap, snapshot hash mismatch | P0–P1 |
| **Compliance** | Incorrect tax withholding, BAS calculation error, regulatory deadline missed | P0 |
| **Availability** | API downtime, database unavailability, deployment failure | P1–P2 |
| **Operational** | Background job failure, connector sync error, notification delivery failure | P2–P3 |

### 4.3 Classification Criteria

When triaging, the Incident Commander must assess:

| Factor | Considerations |
|--------|---------------|
| **Data types affected** | Personal information, TFNs, bank details, financial records, CDR data. Higher sensitivity raises severity. |
| **Number of records** | Estimated count of individual records and distinct individuals affected. |
| **Blast radius** | Number of tenants, platform partners, and jurisdictions. Multi-tenant breaches are automatically P0. |
| **Ongoing vs. contained** | Whether the breach vector is still active. Active breaches are P0 until contained. |
| **Likelihood of serious harm** | Assessment against the OAIC serious harm test. |

---

## 5. Detection Mechanisms

### 5.1 Automated Detection

| Mechanism | What It Detects | Alert Channel |
|-----------|----------------|---------------|
| Privilege audit logging | Privilege-sensitive operations by unexpected roles | Structured log + Sentry |
| Tenant isolation middleware | Cross-tenant access attempts (throws and logs) | Error handler + Sentry |
| Immutability middleware | Attempted modification of ledger entries or audit logs | Error handler + Sentry |
| Health check endpoints | Service unavailability | ALB health check + CloudWatch |
| Error rate monitoring | Elevated 5xx error rates | CloudWatch Alarm |
| Version conflict detection | Concurrent modification attempts (409 responses) | Application logs |
| AWS GuardDuty / WAF / IDS | Infrastructure-level threats | CloudWatch + SNS |
| AI anomaly detection | Z-score outliers in PAYGW rates, GST amounts, transaction volumes | Application alerts |

### 5.2 Manual Detection

- User-reported data discrepancies or suspicious activity
- Audit log review during compliance checks
- Reconciliation discrepancy alerts
- Platform partner notifications of suspicious API activity
- Findings from penetration tests, code reviews, or compliance audits
- Third-party threat intelligence feeds or vulnerability disclosures

---

## 6. Response Procedures

### 6.1 P0: Critical Incident

**Immediate Actions (0–15 minutes):**
1. Acknowledge the incident and notify Engineering Lead + CEO
2. Assign Incident Commander; open dedicated incident channel
3. If data breach confirmed: isolate affected tenant(s) by revoking all active refresh tokens
4. If authentication bypass: deploy emergency patch or enable maintenance mode
5. If calculation error: identify affected periods and prevent further BAS lodgments
6. Create Incident record with status `BREACH_DETECTED`

**Investigation (15–60 minutes):**
1. Collect audit logs for the affected time window
2. Identify root cause using structured logs (userId, organisationId, requestId)
3. Determine blast radius (affected organisations, periods, financial amounts)
4. Preserve evidence: export audit log entries, period snapshots, network captures
5. Begin NDB assessment if personal information was accessed

**Remediation (1–24 hours):**
1. Deploy fix to production
2. If financial data affected: recalculate and notify affected organisations
3. If data breach: follow breach notification procedures (Section 7)
4. Force password reset for affected accounts if credentials compromised
5. Rotate all potentially compromised encryption keys
6. Update Incident status to `REMEDIATED`

**Post-Incident (24–72 hours):**
1. Conduct post-incident review (Section 10)
2. Document root cause, timeline, impact, and remediation
3. Create GitHub issues for systemic improvements
4. Update relevant documentation (threat model, runbooks, test cases)
5. Close Incident with final status `CLOSED`

### 6.2 P1: High Severity Incident

1. Acknowledge within 1 hour
2. Assign investigation owner
3. Identify root cause and implement fix
4. Verify fix through automated tests
5. Deploy to production
6. Document in incident log

### 6.3 P2–P3: Medium/Low Severity

1. Log in issue tracker with appropriate labels
2. Prioritise in next sprint planning
3. Implement fix and verify through tests
4. Deploy in next release cycle

---

## 7. Breach Notification

### 7.1 Notification Timeline

All timings measured from T+0 (moment of detection):

| Timeframe | Action | Responsible | Basis |
|-----------|--------|-------------|-------|
| **T+0** | Incident detected. Incident Commander assigned. | Security team | Internal |
| **T+1h** | Initial triage complete. Severity assigned. Containment initiated. | Incident Commander | Internal |
| **T+4h** | Preliminary assessment: scope, data types, affected tenants. NDB assessment commenced. | Incident Commander + Legal | s26WH Privacy Act |
| **T+24h** | Executive briefing (CEO, CTO, board chair for P0/P1). Legal engaged. | Incident Commander | Internal |
| **T+72h** | **OAIC notification** if Eligible Data Breach (via NDB form). | Compliance Lead / Legal | Part IIIC Privacy Act |
| **T+72h** | **Individual notification** if Eligible Data Breach. | Compliance Lead | s26WK Privacy Act |
| **T+72h** | **ASD/ACSC notification** if cyber security incident (via cyber.gov.au). | Compliance Lead | Cyber Security Act 2024 |
| **T+30 days** | **Platform partner notification** to all affected partners. | Compliance Lead / CTO | DSPANZ SSAM Domain 9 |
| **T+30 days** | **ATO DSP notification** if tax agent/taxpayer data affected. | Compliance Lead | ATO DSP requirements |

**Notes:**
- The 30-day maximum does not prevent earlier notification. Notify partners as soon as practicable.
- If assessed as NOT an Eligible Data Breach, document reasoning and retain for 5 years (s26WR).
- If new information changes severity or scope, the timeline resets for newly identified parties.

### 7.2 Notification Content

#### OAIC Notification (s26WK)

1. Identity and contact details of ClearCompliance (entity name, ABN, contact officer)
2. Description of the breach — what happened, how, when detected
3. Types of personal information involved
4. Number of affected individuals (exact count or best estimate)
5. Recommendations for affected individuals

#### Individual Notification

Written in plain language:
1. What happened — clear, non-technical description
2. What data was involved — specific types compromised
3. What ClearCompliance is doing — containment and remediation actions
4. What the individual should do — change passwords, enable MFA, monitor financial statements
5. Support resources — ClearCompliance support, IDCARE (1800 595 160), OAIC
6. Apology and commitment to preventing recurrence

#### Platform Partner Notification

1. Nature of the breach — technical description, timeline
2. Data types involved — platform-specific categories
3. Affected records and individuals — broken down by platform
4. Affected identifiers — tenant IDs, realm IDs, merchant IDs, API keys
5. Containment actions taken
6. Remediation steps and timeline
7. Contact information for coordination
8. Request for partner action (e.g., revoking app-level tokens)

#### ATO Notification

1. DSP registration details
2. Description of the incident
3. Tax data affected (TFNs, BAS data, PAYG withholding, STP records)
4. Number of affected tax agents and taxpayers
5. Containment and remediation actions
6. Steps to prevent recurrence

---

## 8. Platform-Specific Notification Procedures

### 8.1 Xero

| Item | Detail |
|------|--------|
| **Contact** | api@xero.com / Xero Partner Portal (Security Incident case) |
| **Required** | Xero tenant IDs, data types (invoices, contacts, bank transactions, payroll), timestamp range, OAuth2 client ID |
| **Action** | Revoke all affected OAuth2 tokens via Xero API |

### 8.2 MYOB

| Item | Detail |
|------|--------|
| **Contact** | apisupport@myob.com / MYOB Developer Portal |
| **Required** | API key / partner ID, affected company files, data types, timestamp range |
| **Action** | Revoke MYOB OAuth2 tokens |

### 8.3 Intuit / QuickBooks Online

| Item | Detail |
|------|--------|
| **Contact** | Intuit Developer Portal (Product: QBO, Category: Security) |
| **Required** | Realm IDs, data types, OAuth2 client ID, timestamp range |
| **Action** | Revoke all affected QBO OAuth2 tokens |

### 8.4 Square

| Item | Detail |
|------|--------|
| **Contact** | Square Developer support / Partner escalation |
| **Required** | Merchant IDs, data types, OAuth2 app ID, timestamp range |
| **Action** | Revoke all affected Square OAuth2 tokens |

### 8.5 Employment Hero

| Item | Detail |
|------|--------|
| **Contact** | Employment Hero developer portal / partner manager |
| **Required** | Business IDs, data types (employees, payroll, leave, super), API key, timestamp range |
| **Action** | Revoke API keys and OAuth tokens |

### 8.6 Banking / CDR

| Item | Detail |
|------|--------|
| **Contact** | Accredited intermediary (e.g., Basiq) incident reporting; ACCC CDR team (cdr@accc.gov.au) |
| **Required** | Affected bank accounts (de-identified), data types, intermediary reference IDs, timestamp range |
| **Action** | CDR breaches may trigger separate obligations under Competition and Consumer Act 2010 |

---

## 9. Containment Actions

### 9.1 Immediate (T+0 to T+1h)

1. **Revoke compromised OAuth tokens** via each platform's revocation endpoint
2. **Rotate encryption keys** — database encryption, JWT signing secrets, API keys
3. **Isolate affected systems** — stop affected ECS tasks, update security groups
4. **Preserve forensic evidence** — snapshot EBS volumes, export CloudWatch logs, preserve container images
5. **Activate incident channel** for real-time coordination

### 9.2 Short-Term (T+1h to T+24h)

1. **Force password reset** for all affected users
2. **Disable compromised integrations** until breach vector is patched
3. **Review access logs** — AuditLog entries, API gateway logs, database query logs
4. **Enable enhanced monitoring** — increased logging verbosity and alert sensitivity
5. **Engage external support** if warranted (incident response specialists, legal counsel)

### 9.3 Medium-Term (T+24h to T+14 days)

1. **Forensic investigation** — root cause, attack vector, dwell time, full data access scope
2. **Patch vulnerability** — develop, test, deploy fix
3. **Restore from clean backup** if integrity compromised (validate via ledger hash chain)
4. **Re-establish integrations** — new OAuth2 credentials, re-authorise, verify sync integrity
5. **Security review** — harden related systems, dependencies, access controls

---

## 10. Post-Incident Review

Each P0 and P1 incident must produce a review document within **14 calendar days** of closure:

| Section | Content |
|---------|---------|
| **Summary** | One-paragraph description |
| **Timeline** | Minute-by-minute chronology from detection to resolution |
| **Root Cause** | Technical explanation of the underlying issue |
| **Contributing Factors** | Secondary factors that increased severity or delayed detection |
| **Impact** | Affected organisations, financial impact, data exposure scope |
| **Detection** | How detected and time to detection |
| **Response** | Actions taken and effectiveness |
| **Remediation** | Fix deployed and verification evidence |
| **Lessons Learned** | What worked, what didn't, specific improvements |
| **Action Items** | Specific tasks with owners and due dates |

Following each P0 or P1 incident:
- Update this plan with lessons learned
- Update Information Security Policy (ISP-001) if control gaps identified
- Update Disaster Recovery/BCP (DR-001) if recovery procedures proved inadequate
- Re-certify affected platform integrations as required by partners
- Update DSPANZ SSAM self-assessment if material control changes made

---

## 11. Evidence Preservation

During any P0 or P1 incident:

1. **Audit log entries** for the affected time window (immutable — cannot be deleted)
2. **Period snapshots** with cryptographic hashes for affected periods
3. **Application logs** from the API gateway
4. **Database state** at time of detection (via point-in-time recovery)
5. **Request traces** using requestId correlation

The immutability of AuditLog and LedgerEntry models ensures evidence cannot be tampered with. Period snapshots provide cryptographic proof of system state at period locking.

---

## 12. Compliance-Specific Playbooks

### 12.1 Evidence Tampering Suspected

1. Immediately lock all OPEN periods for the affected organisation
2. Generate fresh evidence packs for comparison against existing packs
3. Verify existing packs using Ed25519 digital signatures
4. Compare SHA-256 checksums against the audit trail hash chain
5. Notify regulator if tampering is confirmed

### 12.2 Unauthorised Access

1. Revoke all active regulator tokens for the affected organisation
2. Review audit log entries for the affected organisation and time window
3. Rotate all cryptographic keys (see `docs/runbooks/key-rotation.md`)
4. Reset affected user sessions by revoking refresh tokens

### 12.3 Ledger Integrity Concern

1. Run reconciliation on all OPEN periods for the affected organisation
2. Verify ledger entry checksums against period snapshots
3. Check Prisma immutability middleware is operational (attempt test update, confirm rejection)
4. Compare computed balances against locked-period snapshots to identify discrepancies

---

## 13. Record Keeping

### 13.1 Incident Logging

All incidents are logged in ClearCompliance's immutable **AuditLog** system:
- Append-only (Prisma middleware enforces immutability)
- Entries: entityType (`INCIDENT`), action (`BREACH_DETECTED`, `BREACH_CONTAINED`, `BREACH_NOTIFIED`, `BREACH_CLOSED`), entityId, metadata (JSON), userId, organisationId, timestamp
- **Retention: 7 years** minimum (ATO requirements + Privacy Act)

### 13.2 Incident Reports

Filed in `docs/governance/incidents/` as `INCIDENT-YYYY-MM-DD-<short-description>.md`, following the post-incident review structure (Section 10).

### 13.3 Breach Register

Records: incident reference, date, severity, description, NDB assessment and reasoning, notifications issued (OAIC, individuals, platform partners, ATO), outcome, closure date. Satisfies s26WR (5-year retention for assessment records).

### 13.4 Incident Model Fields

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

### 13.5 Board Reporting

Quarterly incident summary: total incidents by severity, Eligible Data Breaches, MTTD/MTTC/MTTN metrics, trend analysis, outstanding remediation actions.

---

## 14. Testing and Drills

### 14.1 Tabletop Exercise (Annual — Q1)

- **Participants:** CISO, CTO, CEO, Legal, Customer Support, Engineering leads
- **Scenario:** Realistic breach scenario (rotated: credential theft, insider threat, supply chain attack, ransomware)
- **Next scheduled:** Q1 2027

### 14.2 Technical Drill (Semi-Annual — Q1, Q3)

Validates: token revocation for each platform, key rotation, system isolation, forensic preservation, backup restoration with hash chain verification, monitoring responsiveness.

- **Next scheduled:** Q3 2026

### 14.3 Notification Workflow Test (Annual — Q2)

Verifies: partner contact accuracy, OAIC submission access, ATO DSP reporting channel, internal escalation chain, notification template readiness.

- **Next scheduled:** Q2 2026

---

## 15. Communication

### 15.1 Internal

| Audience | Channel | Timing |
|----------|---------|--------|
| Engineering team | Slack #incidents | Immediate |
| Engineering Lead | Phone / Slack DM | P0: Immediate, P1: < 1 hour |
| CEO | Phone | P0 only |
| All staff | Email summary | Post-resolution |

### 15.2 External

| Audience | Channel | Timing |
|----------|---------|--------|
| Affected organisations | In-app notification + email | After root cause confirmed |
| ATO | Formal letter / DSP process | Per statutory requirements |
| OAIC | Notifiable Data Breach report | Within 72 hours (NDB) / 30 days (assessment period) |
| Platform partners | Direct contact per Section 8 | Within 30 days (DSPANZ SSAM) |

---

## Appendix A: Escalation Contacts

| Role | Primary | Backup |
|------|---------|--------|
| Incident Commander | CISO | CTO |
| Executive Sponsor | CEO | COO |
| Legal Counsel | General Counsel | External firm (on retainer) |
| Platform Relations | CTO | Head of Engineering |
| Customer Communications | Head of Support | Marketing Lead |
| Privacy Officer | Compliance Lead | CISO |
| Security Lead | security@clearcompliance.com.au | (< 1 hour response) |

## Appendix B: External Contacts

| Entity | Contact | Purpose |
|--------|---------|---------|
| OAIC | notifiabledatabreaches.gov.au | Eligible Data Breach notification |
| ATO DSP Program | ato.gov.au/dsp | Tax data incident reporting |
| ASD / ACSC | cyber.gov.au/report | Critical cyber incident reporting |
| ACCC CDR Team | cdr@accc.gov.au | CDR data breach notification |
| IDCARE | 1800 595 160 | Identity and cyber support for affected individuals |
| Xero | api@xero.com | Platform incident notification |
| MYOB | apisupport@myob.com | Platform incident notification |
| Intuit | developer.intuit.com | Platform incident notification |

## Appendix C: Regulatory References

| Reference | Description |
|-----------|-------------|
| Privacy Act 1988 (Cth), Part IIIC | Notifiable Data Breaches scheme |
| Privacy Act 1988 (Cth), s26WE | Eligible Data Breach threshold |
| Privacy Act 1988 (Cth), s26WH | Duty to assess suspected breaches |
| Privacy Act 1988 (Cth), s26WK | Notification content requirements |
| Privacy Act 1988 (Cth), s26WR | Assessment record-keeping (5 years) |
| Cyber Security Act 2024 | Mandatory cyber incident reporting |
| DSPANZ SSAM Domain 9 | Breach Reporting for software providers |
| ATO DSP Operational Framework | DSP incident notification |
| Competition and Consumer Act 2010, CDR Rules | Consumer Data Right breach obligations |
| Taxation Administration Act 1953 | Record retention (5 years minimum) |
| ISO/IEC 27001:2022, A.5.24–A.5.28 | Information security incident management |
| NIST SP 800-61 Rev. 2 | Computer Security Incident Handling Guide |

---

**Document Control:**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-13 | Engineering | Initial incident response plan |
| 1.1 | 2026-02-17 | CISO / Compliance Lead | Added breach notification procedure |
| 2.0 | 2026-02-28 | CISO / Compliance Lead | Consolidated from DBRP-001, BNP-001, GOV-IR-001 into single plan |

*Reviewed semi-annually or following any P0/P1 incident, whichever occurs first.*
