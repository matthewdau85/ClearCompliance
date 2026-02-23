# Security Metrics Report

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** New document

**Document ID:** SMR-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document establishes the security metrics and measurement programme for ClearCompliance Pty Ltd in accordance with ISO/IEC 27001:2022 Clause 9.1 (Monitoring, measurement, analysis and evaluation). It defines what to measure, how to measure, when to measure, and who is responsible for analysis and reporting.

The metrics programme provides:
- Objective evidence of ISMS effectiveness for management review (MRR-001)
- Progress tracking against information security objectives (ISO-001)
- Early warning indicators for security posture degradation
- Input to risk assessment updates (QA-RA-001)

**Related documents:**
- Information Security Objectives (ISO-001) -- objectives these metrics support
- Management Review Records (MRR-001) -- quarterly reporting destination
- Risk Treatment Plan (RTP-001) -- treatment effectiveness monitoring
- Incident Response Plan (GOV-IR-001) -- incident metrics definitions
- Vulnerability Management Policy (VMP) -- vulnerability metrics definitions

---

## 2. Metrics Framework

### 2.1 Measurement Principles

| Principle | Description |
|-----------|-------------|
| **Relevance** | Each metric must map to an ISMS objective, risk, or control |
| **Accuracy** | Measurement methods must produce reliable, repeatable results |
| **Timeliness** | Metrics must be collected frequently enough to enable timely decisions |
| **Actionability** | Each metric must have defined thresholds that trigger specific responses |
| **Automation** | Prefer automated collection over manual processes where possible |

### 2.2 Reporting Cadence

| Report Type | Frequency | Audience | Content |
|-------------|-----------|----------|---------|
| **Operational dashboard** | Continuous (real-time) | Engineering team | Live vulnerability counts, uptime, error rates |
| **Monthly security report** | Monthly | CISO, Engineering Lead | All metrics with trend analysis |
| **Quarterly management report** | Quarterly | Executive Leadership | Summary metrics, objective progress, risk posture (input to MRR-001) |
| **Annual security report** | Annually | Executive Leadership, Board | Year-in-review, trend analysis, benchmark comparison |

### 2.3 Metric Classification

| Category | Description | Example |
|----------|-------------|---------|
| **Leading** | Predictive indicators of future security posture | Patch compliance rate, training completion |
| **Lagging** | Retrospective indicators of security events | Incident count, breach count |
| **Effectiveness** | Measures how well controls are performing | MFA adoption, tenant isolation test pass rate |
| **Compliance** | Measures adherence to policies and standards | Audit finding closure rate, policy review currency |

---

## 3. Metrics Catalogue

### 3.1 Vulnerability Management Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| VM-01 | **Open vulnerabilities by severity** | Count of unresolved vulnerabilities grouped by critical, high, medium, low | CodeQL, Snyk, Trivy, Grype, npm audit | Weekly | Engineering Lead | OBJ-002 |
| VM-02 | **Mean time to patch (critical)** | Average hours from critical vulnerability detection to production fix deployment | CI/CD pipeline timestamps; Dependabot alert timestamps | Per-incident | Engineering Lead | OBJ-004 |
| VM-03 | **Mean time to patch (high)** | Average hours from high vulnerability detection to production fix deployment | CI/CD pipeline timestamps; Dependabot alert timestamps | Per-incident | Engineering Lead | OBJ-004 |
| VM-04 | **Patch SLA compliance rate** | Percentage of vulnerabilities patched within SLA (critical: 24h, high: 7d, medium: 30d, low: 90d) | Vulnerability tracking system | Monthly | Engineering Lead | OBJ-002, OBJ-004 |
| VM-05 | **Dependency currency** | Percentage of direct dependencies at latest minor/patch version | npm outdated; Dependabot | Monthly | Engineering Lead | OBJ-002 |

### 3.2 Access Control Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| AC-01 | **MFA adoption rate** | Percentage of active user accounts with MFA enabled | User table query (mfaEnabled) | Monthly | Engineering Lead | OBJ-001 |
| AC-02 | **Failed login attempts** | Count of failed authentication attempts per period | Application logs; audit log | Weekly | CISO | OBJ-001 |
| AC-03 | **Privileged account count** | Number of accounts with OWNER or ADMIN role | User/OrgMember table query | Monthly | CISO | -- |
| AC-04 | **Inactive account count** | Number of accounts with no login in 90+ days | User table (lastLoginAt) | Monthly | CISO | -- |
| AC-05 | **Agent access grants active** | Count of active (non-expired) agent-client access grants | AgentClientAccess table query | Monthly | CISO | OBJ-006 |
| AC-06 | **RBAC policy violations** | Count of access attempts blocked by RBAC middleware | Application error logs (403 responses) | Weekly | CISO | OBJ-006 |

### 3.3 Incident Response Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| IR-01 | **Security incident count** | Total security incidents by severity (P0-P3) | Incident tracking | Monthly | CISO | -- |
| IR-02 | **Mean time to detect (MTTD)** | Average time from incident occurrence to detection | Incident records (timestamps) | Per-incident | CISO | -- |
| IR-03 | **Mean time to respond (MTTR)** | Average time from incident detection to initial response | Incident records (timestamps) | Per-incident | CISO | -- |
| IR-04 | **Mean time to resolve** | Average time from incident detection to full resolution | Incident records (timestamps) | Per-incident | CISO | -- |
| IR-05 | **Incident recurrence rate** | Percentage of incidents with same root cause as previous incident | Post-incident reviews | Quarterly | CISO | -- |

### 3.4 Compliance Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| CP-01 | **Audit finding closure rate** | Percentage of internal audit findings closed within SLA (major: 30d, minor: 60d) | IAP-001 corrective action register | Monthly | CISO | OBJ-010 |
| CP-02 | **Policy review currency** | Percentage of governance documents reviewed within their scheduled review period | Document review dates | Quarterly | CISO | -- |
| CP-03 | **Security training completion** | Percentage of personnel who completed annual security awareness training | ClearLearn progress tracking | Quarterly | CISO | OBJ-005 |
| CP-04 | **Risk treatment plan progress** | Percentage of treatment actions on schedule | RTP-001 action tracker | Monthly | CISO | -- |
| CP-05 | **Pen test finding closure rate** | Percentage of penetration test findings remediated within SLA | Pen test remediation tracker | Per-engagement | Engineering Lead | OBJ-008 |

### 3.5 Availability Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| AV-01 | **Platform uptime** | Percentage of time APGMS API and webapp are available, excluding planned maintenance | CloudWatch synthetic monitoring; ALB health checks | Monthly | Infrastructure Lead | OBJ-009 |
| AV-02 | **Backup success rate** | Percentage of scheduled database backups completed successfully | RDS backup events; CloudWatch | Monthly | Infrastructure Lead | OBJ-007 |
| AV-03 | **DR test completion** | Whether quarterly DR/BCP test was completed and targets met | DR test reports | Quarterly | Infrastructure Lead | OBJ-007 |
| AV-04 | **Achieved RTO** | Actual Recovery Time Objective achieved in most recent DR test | DR test report | Quarterly | Infrastructure Lead | OBJ-007 |
| AV-05 | **Achieved RPO** | Actual Recovery Point Objective achieved in most recent DR test | DR test report | Quarterly | Infrastructure Lead | OBJ-007 |

### 3.6 Data Protection Metrics

| ID | Metric | Description | Source | Frequency | Owner | Obj Ref |
|----|--------|-------------|--------|-----------|-------|---------|
| DP-01 | **Data breach count** | Number of confirmed data breaches (notifiable under NDB scheme) | Incident tracking | Monthly | CISO | OBJ-006 |
| DP-02 | **Cross-tenant isolation test pass rate** | Percentage of CI cross-tenant rejection tests passing | CI pipeline results | Per-build | Engineering Lead | OBJ-006 |
| DP-03 | **Tenant-scoped model coverage** | Number of models with tenant isolation middleware / total models requiring isolation | Prisma middleware configuration | Quarterly | Engineering Lead | OBJ-006 |
| DP-04 | **Evidence pack integrity verification** | Percentage of evidence packs passing signature verification in weekly integrity check | Scheduled verification job | Weekly | Engineering Lead | -- |
| DP-05 | **Audit trail continuity** | Percentage of daily hash chain verifications passing | Scheduled verification job | Daily | Engineering Lead | -- |

---

## 4. Dashboard Template

### 4.1 Monthly Security Dashboard

```
┌──────────────────────────────────────────────────────────────────────┐
│                   SECURITY METRICS DASHBOARD                         │
│                   Period: [MONTH YEAR]                                │
│                   Report Date: [DATE]                                 │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  VULNERABILITY MANAGEMENT          ACCESS CONTROL                    │
│  ┌─────────────────────────┐      ┌──────────────────────────────┐  │
│  │ Open Critical:  [  ]    │      │ MFA Adoption:    [  ]%       │  │
│  │ Open High:      [  ]    │      │ Failed Logins:   [  ]        │  │
│  │ Open Medium:    [  ]    │      │ Privileged Accts:[  ]        │  │
│  │ Open Low:       [  ]    │      │ Inactive Accts:  [  ]        │  │
│  │ MTTP Critical:  [  ]h   │      │ RBAC Violations: [  ]        │  │
│  │ Patch SLA %:    [  ]%   │      │ Agent Grants:    [  ]        │  │
│  └─────────────────────────┘      └──────────────────────────────┘  │
│                                                                      │
│  INCIDENT RESPONSE                 COMPLIANCE                        │
│  ┌─────────────────────────┐      ┌──────────────────────────────┐  │
│  │ Incidents (P0): [  ]    │      │ Audit Findings Open:  [  ]   │  │
│  │ Incidents (P1): [  ]    │      │ Finding Closure %:    [  ]%  │  │
│  │ Incidents (P2): [  ]    │      │ Policy Currency %:    [  ]%  │  │
│  │ MTTD:           [  ]h   │      │ Training Complete %:  [  ]%  │  │
│  │ MTTR:           [  ]h   │      │ Risk Treatment %:     [  ]%  │  │
│  └─────────────────────────┘      └──────────────────────────────┘  │
│                                                                      │
│  AVAILABILITY                      DATA PROTECTION                   │
│  ┌─────────────────────────┐      ┌──────────────────────────────┐  │
│  │ Uptime:         [  ]%   │      │ Data Breaches:        [  ]   │  │
│  │ Backup Success: [  ]%   │      │ Tenant Isolation:     [  ]%  │  │
│  │ DR Test:        [P/F]   │      │ Tenant Model Cover:   [  ]%  │  │
│  │ Last RTO:       [  ]h   │      │ Evidence Integrity:   [  ]%  │  │
│  │ Last RPO:       [  ]h   │      │ Audit Trail OK:       [  ]%  │  │
│  └─────────────────────────┘      └──────────────────────────────┘  │
│                                                                      │
│  TREND:  ▲ Improving  ─ Stable  ▼ Degrading                        │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 5. Current Baseline Values

The following table records the initial baseline measurement for each metric. Metrics marked "Baseline TBD" will be measured during the first full measurement cycle in Q2 2026.

| ID | Metric | Baseline Value | Baseline Date | Notes |
|----|--------|---------------|---------------|-------|
| VM-01 | Open vulnerabilities | Baseline TBD -- first measurement Q2 2026 | -- | CI pipeline scans active; aggregated reporting to be configured |
| VM-02 | MTTP (critical) | No incidents | 2026-02-24 | No critical vulnerabilities detected |
| VM-03 | MTTP (high) | No incidents | 2026-02-24 | No high vulnerabilities detected |
| VM-04 | Patch SLA compliance | Baseline TBD -- first measurement Q2 2026 | -- | |
| VM-05 | Dependency currency | Baseline TBD -- first measurement Q2 2026 | -- | Dependabot active |
| AC-01 | MFA adoption | 0% | 2026-02-24 | MFA not yet implemented |
| AC-02 | Failed login attempts | Baseline TBD -- first measurement Q2 2026 | -- | Production not yet live |
| AC-03 | Privileged accounts | Baseline TBD -- first measurement Q2 2026 | -- | |
| AC-04 | Inactive accounts | 0 | 2026-02-24 | No production accounts yet |
| AC-05 | Agent access grants | 0 | 2026-02-24 | No production agent grants yet |
| AC-06 | RBAC violations | Baseline TBD -- first measurement Q2 2026 | -- | |
| IR-01 | Security incidents | 0 | 2026-02-24 | No incidents reported |
| IR-02 | MTTD | No incidents | 2026-02-24 | |
| IR-03 | MTTR | No incidents | 2026-02-24 | |
| IR-04 | Mean time to resolve | No incidents | 2026-02-24 | |
| IR-05 | Recurrence rate | N/A | 2026-02-24 | |
| CP-01 | Audit finding closure | N/A | 2026-02-24 | No formal audits completed yet |
| CP-02 | Policy review currency | 100% | 2026-02-24 | All documents within review period |
| CP-03 | Training completion | Baseline TBD -- first measurement Q2 2026 | -- | ClearLearn exists; security course in development |
| CP-04 | Risk treatment progress | 100% (0 overdue) | 2026-02-24 | All treatment actions within planned timelines |
| CP-05 | Pen test closure | N/A | 2026-02-24 | No pen test conducted yet |
| AV-01 | Platform uptime | Baseline TBD -- first measurement Q2 2026 | -- | Production not yet live |
| AV-02 | Backup success | Baseline TBD -- first measurement Q2 2026 | -- | RDS backups configured |
| AV-03 | DR test completion | Not completed | 2026-02-24 | First test scheduled Q2 2026 |
| AV-04 | Achieved RTO | Not tested | 2026-02-24 | |
| AV-05 | Achieved RPO | Not tested | 2026-02-24 | |
| DP-01 | Data breaches | 0 | 2026-02-24 | No breaches |
| DP-02 | Tenant isolation tests | 100% pass | 2026-02-24 | 32 tenant-scoped models; CI-enforced |
| DP-03 | Tenant model coverage | 100% (32/32) | 2026-02-24 | All required models have isolation middleware |
| DP-04 | Evidence integrity | Baseline TBD -- first measurement Q2 2026 | -- | Verification job to be implemented |
| DP-05 | Audit trail continuity | Baseline TBD -- first measurement Q2 2026 | -- | Hash chain verification job to be implemented |

---

## 6. Thresholds and Escalation Triggers

### 6.1 Threshold Definitions

| Threshold Level | Colour | Meaning | Response |
|----------------|--------|---------|----------|
| **Green** | Normal | Metric within target range | Continue normal monitoring |
| **Amber** | Warning | Metric approaching threshold or trending negatively | Investigate root cause; add to next management review agenda |
| **Red** | Critical | Metric exceeds threshold or critical failure | Immediate escalation; corrective action required |

### 6.2 Metric Thresholds

| ID | Metric | Green | Amber | Red |
|----|--------|-------|-------|-----|
| VM-01 | Open critical vulns | 0 | 1+ for < 24h | 1+ for > 24h |
| VM-01 | Open high vulns | 0 | 1-3 within SLA | 4+ or any > 7 days |
| VM-04 | Patch SLA compliance | >= 95% | 80-94% | < 80% |
| AC-01 | MFA adoption | >= 95% | 80-94% | < 80% |
| AC-02 | Failed login attempts | < 50/day | 50-200/day | > 200/day (potential brute force) |
| IR-01 | P0/P1 incidents | 0 | 1 in quarter | 2+ in quarter |
| IR-03 | MTTR (P0) | < 1h | 1-4h | > 4h |
| CP-01 | Audit finding closure | >= 90% | 70-89% | < 70% |
| CP-03 | Training completion | >= 95% | 80-94% | < 80% |
| AV-01 | Platform uptime | >= 99.9% | 99.5-99.8% | < 99.5% |
| AV-02 | Backup success | 100% | 95-99% | < 95% |
| DP-01 | Data breaches | 0 | -- | 1+ (immediate P0 response) |
| DP-02 | Tenant isolation tests | 100% pass | -- | Any failure (immediate P0 response) |

### 6.3 Escalation Matrix

| Trigger | Initial Response | Escalation To | Timeframe |
|---------|-----------------|---------------|-----------|
| Any Red metric | CISO investigates | CEO / Executive Leadership | Within 4 hours |
| 3+ Amber metrics simultaneously | CISO reviews correlation | Management review agenda | Within 5 business days |
| Data breach confirmed (DP-01 > 0) | P0 incident response activation | CEO + OAIC notification assessment | Immediate |
| Tenant isolation test failure (DP-02 < 100%) | P0 incident response activation | CEO + Engineering Lead | Immediate |
| Platform uptime < 99% for any month | Infrastructure Lead root cause analysis | CISO + Engineering Lead | Within 24 hours |

---

## 7. Measurement Methods and Tooling

### 7.1 Automated Collection

| Source | Metrics Collected | Collection Method | Storage |
|--------|-------------------|-------------------|---------|
| CI/CD Pipeline (GitHub Actions) | VM-01 through VM-05 | Security scan job outputs; Dependabot API | GitHub Security tab; CI artifacts |
| Application Logs | AC-02, AC-06, IR-01 through IR-04 | Structured JSON logging; CloudWatch Logs Insights queries | CloudWatch Logs |
| Database Queries | AC-01, AC-03, AC-04, AC-05, DP-03 | Scheduled Prisma queries against User, OrgMember, AgentClientAccess tables | Metrics storage (TBD) |
| AWS CloudWatch | AV-01, AV-02 | CloudWatch metrics and alarms; synthetic canary | CloudWatch Metrics |
| ClearLearn Module | CP-03 | Progress tracking API queries | Application database |
| Scheduled Jobs | DP-04, DP-05 | Evidence verification job; hash chain verification job | Application logs |

### 7.2 Manual Collection

| Metric | Collection Method | Collected By | When |
|--------|-------------------|-------------|------|
| CP-01 | Review corrective action register against SLA dates | CISO | Monthly |
| CP-02 | Compare document effective/review dates against current date | CISO | Quarterly |
| CP-04 | Review RTP-001 action status against timeline | CISO | Monthly |
| CP-05 | Review pen test remediation tracker | Engineering Lead | Per-engagement |
| AV-03 through AV-05 | Conduct DR test and record results | Infrastructure Lead | Quarterly |
| IR-05 | Review post-incident reports for root cause patterns | CISO | Quarterly |

---

## 8. Reporting Templates

### 8.1 Monthly Report Structure

1. **Executive Summary** -- Overall security posture (Green/Amber/Red), key changes from previous month
2. **Metric Dashboard** -- Current values for all metrics with traffic light indicators
3. **Trend Analysis** -- 3-month rolling trends for key metrics (graphs where available)
4. **Threshold Breaches** -- Any Amber or Red metrics with root cause and response
5. **Objective Progress** -- Status update for each ISO-001 objective
6. **Notable Events** -- Security incidents, vulnerability disclosures, audit activities
7. **Recommendations** -- Proposed actions for CISO/management consideration

### 8.2 Quarterly Management Review Input

The quarterly report for MRR-001 includes:
1. All monthly report content for the quarter
2. Quarter-over-quarter trend comparison
3. Risk treatment plan progress summary
4. Internal audit results summary
5. Objective milestone tracking
6. Resource adequacy assessment
7. Recommendations for management decisions

---

## 9. Programme Governance

### 9.1 Roles and Responsibilities

| Role | Responsibilities |
|------|-----------------|
| **CISO** | Overall accountability for metrics programme; monthly reporting; threshold escalation; quarterly management review input; metric selection and target setting |
| **Engineering Lead** | Vulnerability management metrics collection; automated tooling maintenance; tenant isolation verification; remediation actions |
| **Infrastructure Lead** | Availability metrics collection; backup monitoring; DR test execution; infrastructure security metrics |
| **All personnel** | Report security events promptly; complete training; adhere to access policies |

### 9.2 Programme Review

The metrics programme itself is reviewed:
- **Semi-annually**: Review metric relevance, thresholds, and collection methods
- **After significant incidents**: Assess whether metrics provided adequate early warning
- **At management review**: Consider stakeholder feedback on reporting utility
- **At ISMS scope change**: Add or retire metrics for new/removed systems

---

## 10. Document Cross-References

| Document | ID | Relevance |
|----------|----|-----------|
| Information Security Objectives | ISO-001 | Objectives that metrics measure |
| Management Review Records | MRR-001 | Quarterly reporting destination |
| Risk Treatment Plan | RTP-001 | Treatment effectiveness monitoring |
| Risk Assessment | QA-RA-001 | Risk-aligned metric selection |
| Incident Response Plan | GOV-IR-001 | Incident metric definitions |
| Vulnerability Management Policy | VMP | Vulnerability SLA definitions |
| ISMS Scope Statement | ISMS-001 | Systems covered by metrics |

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| CISO / Security Lead | [INPUT REQUIRED: Name] | | 2026-02-24 |
| CEO / Managing Director | [INPUT REQUIRED: Name] | | 2026-02-24 |

---

*This document was prepared in accordance with ISO/IEC 27001:2022 Clause 9.1 and supports the ClearCompliance ISMS monitoring, measurement, analysis and evaluation programme.*
