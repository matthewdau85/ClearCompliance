# Incident Response Plan

## ClearCompliance Security and Operational Incident Response

**Document ID:** GOV-IR-001
**Version:** 1.20.0
**Effective Date:** 2026-02-13
**Review Cycle:** Annually

---

## 1. Purpose

This document defines the incident response procedures for security events, data integrity issues, compliance failures, and operational disruptions affecting the ClearCompliance platform.

## 2. Incident Classification

### 2.1 Severity Levels

| Level | Name | Definition | Response Time | Escalation |
|-------|------|-----------|---------------|------------|
| P0 | Critical | Data breach, cross-tenant data exposure, authentication bypass, financial calculation error affecting lodged BAS | Immediate (< 15 min) | Engineering Lead + CEO |
| P1 | High | Service outage, partial data integrity loss, privilege escalation, failed BAS lodgment | < 1 hour | Engineering Lead |
| P2 | Medium | Degraded performance, non-critical feature failure, single-user access issue | < 4 hours | On-call Engineer |
| P3 | Low | Minor UI defect, non-blocking issue, documentation gap | Next business day | Backlog |

### 2.2 Incident Categories

| Category | Examples | Default Severity |
|----------|----------|-----------------|
| **Security** | Authentication bypass, cross-tenant access, privilege escalation, credential exposure | P0-P1 |
| **Data Integrity** | Ledger corruption, incorrect calculation, audit log gap, snapshot hash mismatch | P0-P1 |
| **Compliance** | Incorrect tax withholding, BAS calculation error, regulatory deadline missed | P0 |
| **Availability** | API downtime, database unavailability, deployment failure | P1-P2 |
| **Operational** | Background job failure, connector sync error, notification delivery failure | P2-P3 |

## 3. Detection Mechanisms

### 3.1 Automated Detection

| Mechanism | What It Detects | Alert Channel |
|-----------|----------------|---------------|
| Privilege audit logging | Privilege-sensitive operations by unexpected roles | Structured log + Sentry |
| Tenant isolation middleware | Cross-tenant access attempts (throws and logs) | Error handler + Sentry |
| Immutability middleware | Attempted modification of ledger entries or audit logs | Error handler + Sentry |
| Health check endpoints | Service unavailability | ALB health check + CloudWatch |
| Error rate monitoring | Elevated 5xx error rates | CloudWatch Alarm |
| Version conflict detection | Concurrent modification attempts (409 responses) | Application logs |

### 3.2 Manual Detection

- User-reported data discrepancies
- Audit log review during compliance checks
- Reconciliation discrepancy alerts
- AI anomaly detection (Z-score on PAYGW rates and GST amounts)

## 4. Response Procedures

### 4.1 P0: Critical Incident

**Immediate Actions (0-15 minutes):**
1. Acknowledge the incident and notify the Engineering Lead
2. If data breach confirmed: isolate affected tenant(s) by revoking all active refresh tokens
3. If authentication bypass: deploy emergency patch or enable maintenance mode
4. If calculation error: identify affected periods and prevent further BAS lodgments

**Investigation (15-60 minutes):**
1. Collect audit logs for the affected time window
2. Identify the root cause using structured logs (userId, organisationId, requestId)
3. Determine the blast radius (number of affected organisations, periods, financial amounts)
4. Preserve evidence: export relevant audit log entries and period snapshots

**Remediation (1-24 hours):**
1. Deploy fix to production
2. If financial data affected: recalculate and notify affected organisations
3. If data breach: notify affected parties per Privacy Act 1988 and OAIC guidelines
4. Update the incident timeline document

**Post-Incident (24-72 hours):**
1. Conduct post-incident review
2. Document root cause, timeline, impact, and remediation
3. Create GitHub issues for any systemic improvements identified
4. Update relevant documentation (threat model, runbooks, test cases)
5. If regulatory notification required: prepare and submit within statutory timeframes

### 4.2 P1: High Severity Incident

1. Acknowledge within 1 hour
2. Assign investigation owner
3. Identify root cause and implement fix
4. Verify fix through automated tests
5. Deploy to production
6. Document in incident log

### 4.3 P2-P3: Medium/Low Severity

1. Log in issue tracker with appropriate labels
2. Prioritise in next sprint planning
3. Implement fix and verify through tests
4. Deploy in next release cycle

## 5. Communication

### 5.1 Internal Communication

| Audience | Channel | Timing |
|----------|---------|--------|
| Engineering team | Slack #incidents | Immediate |
| Engineering Lead | Phone/Slack DM | P0: Immediate, P1: < 1 hour |
| CEO | Phone | P0 only |
| All staff | Email summary | Post-resolution |

### 5.2 External Communication

| Audience | Channel | Timing |
|----------|---------|--------|
| Affected organisations | In-app notification + email | After root cause confirmed |
| ATO (if compliance impact) | Formal letter | Per statutory requirements |
| OAIC (if data breach) | Notifiable Data Breach report | Within 30 days per Privacy Act |

### 5.3 Communication Templates

**Internal Notification:**
> [SEVERITY] Incident detected in ClearCompliance at [TIME].
> Affected: [COMPONENT]. Status: [INVESTIGATING/CONTAINED/RESOLVED].
> Incident commander: [NAME].

**Regulator Notification:**
> Compliance incident notification per regulatory obligations.
> Date: [DATE]. Severity: [LEVEL].
> Summary: [DESCRIPTION].
> Impact assessment: [ASSESSMENT].
> Remediation status: [STATUS].

### 5.4 Escalation Path

1. On-call engineer → Engineering Lead (15 min no response)
2. Engineering Lead → CTO (P1/P2 incidents)
3. CTO → Legal/Compliance (data breach or regulatory impact)

## 6. Evidence Preservation

During any P0 or P1 incident, the following evidence must be preserved:

1. **Audit log entries** for the affected time window (immutable — cannot be deleted)
2. **Period snapshots** with cryptographic hashes for affected periods
3. **Application logs** from the API gateway for the incident timeframe
4. **Database state** at time of detection (if feasible, via point-in-time recovery)
5. **Request traces** using requestId correlation

The immutability of the AuditLog and LedgerEntry models ensures that evidence cannot be tampered with after the fact. Period snapshots provide cryptographic proof of the system state at the time of period locking.

## 7. Regulatory Reporting

### 7.1 ATO Notification

If a compliance incident results in incorrect tax withholding amounts, BAS figures, or lodgment data:

1. Calculate the financial impact across all affected organisations and periods
2. Prepare corrected calculations with supporting evidence
3. Assist affected organisations in lodging amended BAS if required
4. Retain all evidence for a minimum of 5 years per Taxation Administration Act 1953

### 7.2 OAIC Notification (Data Breach)

If a data breach meets the threshold for a Notifiable Data Breach under the Privacy Act 1988:

1. Assess whether the breach is likely to result in serious harm
2. Prepare the Notifiable Data Breach statement
3. Submit to the OAIC within 30 days of becoming aware
4. Notify affected individuals as soon as practicable

## 8. Post-Incident Review Template

Each P0 and P1 incident must produce a post-incident review document containing:

| Section | Content |
|---------|---------|
| Summary | One-paragraph description of what happened |
| Timeline | Minute-by-minute chronology from detection to resolution |
| Root Cause | Technical explanation of the underlying issue |
| Impact | Number of affected organisations, financial impact, data exposure scope |
| Detection | How the incident was detected and time to detection |
| Response | Actions taken and their effectiveness |
| Remediation | Fix deployed and verification evidence |
| Prevention | Systemic changes to prevent recurrence |
| Action Items | Specific tasks with owners and due dates |

## 9. Compliance-Specific Playbooks

### 9.1 Evidence Tampering Suspected

1. Immediately lock all OPEN periods for the affected organisation
2. Generate fresh evidence packs for comparison against existing packs
3. Verify existing packs using Ed25519 digital signatures
4. Compare SHA-256 checksums against the audit trail hash chain
5. Notify regulator if tampering is confirmed

### 9.2 Unauthorised Access

1. Revoke all active regulator tokens for the affected organisation
2. Review audit log entries for the affected organisation and time window
3. Rotate all cryptographic keys (see `docs/runbooks/key-rotation.md`)
4. Reset affected user sessions by revoking refresh tokens

### 9.3 Ledger Integrity Concern

1. Run reconciliation on all OPEN periods for the affected organisation
2. Verify ledger entry checksums against period snapshots
3. Check Prisma immutability middleware is operational (attempt test update, confirm rejection)
4. Compare computed balances against locked-period snapshots to identify discrepancies
