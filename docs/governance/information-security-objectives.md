# Information Security Objectives

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** ISO-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the measurable information security objectives for ClearCompliance Pty Ltd in accordance with ISO/IEC 27001:2022 Clause 6.2. Each objective is formulated using the SMART framework (Specific, Measurable, Achievable, Relevant, Time-bound) and is aligned with the Information Security Policy (ISP-001) and the ISMS scope (ISMS-001).

These objectives provide the basis for:
- Measuring ISMS effectiveness (Clause 9.1)
- Management review inputs (Clause 9.3)
- Continual improvement decisions (Clause 10.1)

**Related documents:**
- Information Security Policy (ISP-001) -- Section 3: Information Security Objectives
- Risk Treatment Plan (RTP-001) -- treatment actions mapped to objectives
- Security Metrics Report (SMR-001) -- operational measurement programme
- Management Review Records (MRR-001) -- quarterly progress review

---

## 2. Objectives Framework

### 2.1 Alignment to ISP-001

The Information Security Policy (ISP-001, Section 3) establishes five strategic commitments. Each objective below maps to one or more of these commitments:

| ISP-001 Commitment | Code |
|--------------------|------|
| Protect client data (confidentiality) | C |
| Maintain data integrity | I |
| Ensure service availability | A |
| Comply with regulations | R |
| Continuously improve | CI |

### 2.2 Clause 6.2 Requirements

ISO 27001:2022 Clause 6.2 requires that information security objectives shall:
- (a) Be consistent with the information security policy
- (b) Be measurable (if practicable)
- (c) Take into account applicable information security requirements and risk assessment/treatment results
- (d) Be monitored
- (e) Be communicated
- (f) Be updated as appropriate
- (g) Be documented

For each objective, the organisation shall determine: what will be done, what resources will be required, who will be responsible, when it will be completed, and how the results will be evaluated.

---

## 3. Information Security Objectives

### OBJ-001: Enforce Multi-Factor Authentication for All Users

| Attribute | Detail |
|-----------|--------|
| **Description** | Implement and enforce multi-factor authentication (TOTP) for all user accounts accessing the APGMS platform, with WebAuthn support for elevated-privilege operations |
| **ISP-001 Alignment** | C (Protect client data) |
| **Risk Reference** | R-003 (Authentication bypass) |
| **KPI** | Percentage of active user accounts with MFA enabled |
| **Target Value** | 100% |
| **Baseline** | Available (TOTP-based MFA implemented v1.8.0) |
| **Measurement Method** | Query user accounts where mfaEnabled = true / total active accounts |
| **Measurement Frequency** | Monthly |
| **Owner** | Engineering Lead |
| **Resources Required** | TOTP library integration; authenticator app documentation; UI for MFA enrolment; WebAuthn API |
| **Deadline** | 30 September 2026 (TOTP by Q2, WebAuthn by Q3) |
| **Communication** | Release notes; user notification; ClearLearn security module update |

### OBJ-002: Maintain Zero Critical Vulnerabilities in Production

| Attribute | Detail |
|-----------|--------|
| **Description** | Ensure no known critical or high-severity vulnerabilities exist in production-deployed code, dependencies, or infrastructure for more than the defined SLA period |
| **ISP-001 Alignment** | C (Protect client data), CI (Continuously improve) |
| **Risk Reference** | R-013 (Dependency vulnerability) |
| **KPI** | Count of unresolved critical/high vulnerabilities exceeding SLA |
| **Target Value** | 0 |
| **Baseline** | Baseline TBD -- first comprehensive scan scheduled Q2 2026 |
| **Measurement Method** | Aggregate findings from CodeQL, Snyk, Trivy, Grype, npm audit; filter by severity critical/high; measure age against SLA (critical: 24h, high: 7 days) |
| **Measurement Frequency** | Weekly (automated), monthly (reported) |
| **Owner** | Engineering Lead |
| **Resources Required** | Existing CI/CD security pipeline; potential upgrade to Snyk commercial tier |
| **Deadline** | Ongoing (effective from Q2 2026 baseline) |
| **Communication** | Security metrics dashboard; quarterly management review |

### OBJ-003: Complete SOC 2 Type I Audit

| Attribute | Detail |
|-----------|--------|
| **Description** | Achieve SOC 2 Type I attestation covering Trust Services Criteria CC1-CC9, A1 (Availability), and C1 (Confidentiality) to demonstrate security posture to enterprise clients and partners |
| **ISP-001 Alignment** | R (Comply with regulations), CI (Continuously improve) |
| **Risk Reference** | General compliance maturity |
| **KPI** | SOC 2 Type I report issued with unqualified opinion |
| **Target Value** | Report issued |
| **Baseline** | Not started (readiness assessment in planning) |
| **Measurement Method** | Engagement milestone tracking: (1) Readiness assessment, (2) Gap remediation, (3) Audit fieldwork, (4) Report issuance |
| **Measurement Frequency** | Monthly milestone check |
| **Owner** | CISO |
| **Resources Required** | External audit firm engagement; [INPUT REQUIRED: Estimated SOC 2 audit budget]; internal preparation effort (estimated 120-160 hours) |
| **Deadline** | 30 September 2026 |
| **Communication** | Executive updates; client communications upon completion |

### OBJ-004: Reduce Mean Time to Patch Critical Vulnerabilities to Under 24 Hours

| Attribute | Detail |
|-----------|--------|
| **Description** | Establish and maintain the capability to identify, assess, and deploy patches for critical-severity vulnerabilities within 24 hours of disclosure or detection |
| **ISP-001 Alignment** | C (Protect client data), CI (Continuously improve) |
| **Risk Reference** | R-013 (Dependency vulnerability) |
| **KPI** | Mean time from vulnerability detection to production patch deployment (critical severity) |
| **Target Value** | < 24 hours |
| **Baseline** | Baseline TBD -- no critical vulnerabilities detected to date |
| **Measurement Method** | Track timestamp of vulnerability detection (Dependabot alert, scan finding) vs timestamp of production deployment containing fix |
| **Measurement Frequency** | Per-incident; aggregated monthly |
| **Owner** | Engineering Lead |
| **Resources Required** | Emergency change management process (GOV-CM-001); CI/CD pipeline capable of rapid deployment; on-call rotation |
| **Deadline** | Ongoing (capability in place by Q2 2026) |
| **Communication** | Incident post-mortem; quarterly management review |

### OBJ-005: Complete Annual Security Awareness Training for All Personnel

| Attribute | Detail |
|-----------|--------|
| **Description** | Ensure 100% of ClearCompliance personnel (employees, contractors with system access) complete security awareness training annually, covering phishing, data handling, incident reporting, and secure development |
| **ISP-001 Alignment** | C (Protect client data), R (Comply with regulations) |
| **Risk Reference** | General human factor risk |
| **KPI** | Percentage of personnel who completed security training within the calendar year |
| **Target Value** | 100% |
| **Baseline** | ClearLearn module exists with 20 courses (62 lessons); formal security training programme not yet established |
| **Measurement Method** | ClearLearn progress tracking: count of personnel with completed security course / total personnel with system access |
| **Measurement Frequency** | Quarterly |
| **Owner** | CISO |
| **Resources Required** | ClearLearn security-specific course development; training content updates; completion tracking |
| **Deadline** | 31 December 2026 (first annual cycle completion) |
| **Communication** | Training reminders; completion certificates; management review input |

### OBJ-006: Achieve Zero Cross-Tenant Data Leaks

| Attribute | Detail |
|-----------|--------|
| **Description** | Maintain absolute tenant isolation ensuring no organisation can access, view, or modify data belonging to another organisation through any application pathway |
| **ISP-001 Alignment** | C (Protect client data), I (Maintain data integrity) |
| **Risk Reference** | R-001 (Cross-tenant data exposure) |
| **KPI** | Number of confirmed cross-tenant data exposure incidents |
| **Target Value** | 0 |
| **Baseline** | 0 incidents (34 tenant-scoped models with Prisma middleware enforcement; CI cross-tenant rejection tests) |
| **Measurement Method** | (1) Incident tracking for any cross-tenant exposure; (2) CI test suite pass rate for tenant isolation tests; (3) Penetration test findings related to tenant isolation |
| **Measurement Frequency** | Continuous (CI); quarterly (pen test if applicable) |
| **Owner** | Engineering Lead |
| **Resources Required** | Existing Prisma middleware; PostgreSQL RLS implementation (MA-001); penetration testing engagement |
| **Deadline** | Ongoing (RLS implementation by Q2 2026 provides defence-in-depth) |
| **Communication** | Immediate P0 incident response if breached; quarterly management review |

### OBJ-007: Achieve Production Recovery Targets (RTO < 4h, RPO < 1h)

| Attribute | Detail |
|-----------|--------|
| **Description** | Maintain the capability to recover the APGMS platform to full operational status within 4 hours (RTO) with no more than 1 hour of data loss (RPO), validated through regular DR testing |
| **ISP-001 Alignment** | A (Ensure service availability) |
| **Risk Reference** | R-008 (Service unavailability), R-014 (Backup failure) |
| **KPI** | (1) Achieved RTO in DR test; (2) Achieved RPO in DR test; (3) DR test completion rate |
| **Target Value** | RTO < 4h; RPO < 1h; 100% of scheduled DR tests completed |
| **Baseline** | DR/BCP plan documented (DRBCP-001); RDS automated backups with PITR enabled; no DR test conducted yet |
| **Measurement Method** | Quarterly DR test: simulate failure, execute recovery, measure actual RTO and RPO; compare to targets |
| **Measurement Frequency** | Quarterly (DR test); continuously (backup monitoring) |
| **Owner** | Infrastructure Lead |
| **Resources Required** | Isolated DR test environment; quarterly test time allocation (estimated 4-8 hours per test); automated backup restoration script |
| **Deadline** | First DR test by 30 June 2026; quarterly thereafter |
| **Communication** | DR test report; quarterly management review; DRBCP-001 updates |

### OBJ-008: Remediate Penetration Test Findings Within SLA

| Attribute | Detail |
|-----------|--------|
| **Description** | Ensure all findings from penetration testing engagements are remediated within defined SLA periods based on severity: critical (7 days), high (14 days), medium (30 days), low (90 days) |
| **ISP-001 Alignment** | C (Protect client data), CI (Continuously improve) |
| **Risk Reference** | General vulnerability management |
| **KPI** | Percentage of pen test findings remediated within SLA |
| **Target Value** | 100% |
| **Baseline** | No penetration test conducted yet (first engagement planned Q2/Q3 2026) |
| **Measurement Method** | Track finding date, severity, remediation date; calculate SLA adherence per finding |
| **Measurement Frequency** | Per-engagement; aggregated annually |
| **Owner** | Engineering Lead |
| **Resources Required** | Penetration testing engagement; [INPUT REQUIRED: Estimated penetration testing budget]; remediation sprint capacity |
| **Deadline** | First pen test by 30 September 2026; annual thereafter |
| **Communication** | Pen test report (redacted) to management review; remediation progress tracked in risk treatment plan |

### OBJ-009: Achieve 99.9% Platform Availability Outside Maintenance Windows

| Attribute | Detail |
|-----------|--------|
| **Description** | Maintain APGMS platform availability at or above 99.9% measured monthly, excluding planned maintenance windows communicated at least 48 hours in advance |
| **ISP-001 Alignment** | A (Ensure service availability) |
| **Risk Reference** | R-008 (Service unavailability) |
| **KPI** | Monthly uptime percentage |
| **Target Value** | >= 99.9% (maximum ~43 minutes unplanned downtime per month) |
| **Baseline** | Baseline TBD -- production deployment not yet live; health check endpoints implemented |
| **Measurement Method** | AWS CloudWatch synthetic monitoring; ALB health check success rate; (total minutes - unplanned downtime minutes) / total minutes |
| **Measurement Frequency** | Monthly |
| **Owner** | Infrastructure Lead |
| **Resources Required** | CloudWatch synthetic canary; uptime monitoring tool; incident tracking for downtime events |
| **Deadline** | Monitoring in place by Q2 2026; target effective from production launch |
| **Communication** | Monthly availability report; quarterly management review; SLA reporting to clients |

### OBJ-010: Complete Internal Audit Programme Covering All ISO 27001 Clauses

| Attribute | Detail |
|-----------|--------|
| **Description** | Execute the internal audit programme (IAP-001) to audit all ISO 27001:2022 clauses and applicable Annex A controls within a rolling 3-year cycle, with Year 1 (2026) completing a minimum of 4 audit cycles |
| **ISP-001 Alignment** | R (Comply with regulations), CI (Continuously improve) |
| **Risk Reference** | General compliance assurance |
| **KPI** | (1) Percentage of scheduled audits completed; (2) Percentage of audit findings closed within SLA |
| **Target Value** | (1) 100% of scheduled audits; (2) >= 90% of findings closed within SLA |
| **Baseline** | No formal internal audits conducted; ad-hoc compliance audits documented in docs/audit/ |
| **Measurement Method** | Audit completion tracking per IAP-001 schedule; finding closure tracking per corrective action register |
| **Measurement Frequency** | Quarterly (audit completion); monthly (finding closure) |
| **Owner** | CISO |
| **Resources Required** | Internal audit time allocation (estimated 40 hours per quarterly cycle); external auditor for independence where required; [INPUT REQUIRED: External audit resource budget for Year 1] |
| **Deadline** | Q1 2026 audit by 31 Mar 2026; subsequent quarters per IAP-001 schedule |
| **Communication** | Audit reports distributed to management; findings tracked in MRR-001 action register |

---

## 4. Objectives Summary Matrix

| ID | Objective | KPI | Target | Deadline | Owner | ISP-001 |
|----|-----------|-----|--------|----------|-------|---------|
| OBJ-001 | 100% MFA enforcement | MFA adoption % | 100% | Q3 2026 | Engineering Lead | C |
| OBJ-002 | Zero critical vulns in production | Unresolved critical/high count | 0 | Ongoing | Engineering Lead | C, CI |
| OBJ-003 | SOC 2 Type I completion | Report issued | Issued | Q3 2026 | CISO | R, CI |
| OBJ-004 | MTTP critical vulns < 24h | Mean time to patch (hours) | < 24 | Ongoing | Engineering Lead | C, CI |
| OBJ-005 | 100% security training completion | Training completion % | 100% | Q4 2026 | CISO | C, R |
| OBJ-006 | Zero cross-tenant data leaks | Incident count | 0 | Ongoing | Engineering Lead | C, I |
| OBJ-007 | RTO < 4h / RPO < 1h | DR test results | Met | Q2 2026 | Infrastructure Lead | A |
| OBJ-008 | Pen test findings within SLA | SLA adherence % | 100% | Q3 2026 | Engineering Lead | C, CI |
| OBJ-009 | 99.9% platform availability | Monthly uptime % | >= 99.9% | Ongoing | Infrastructure Lead | A |
| OBJ-010 | Complete audit programme | Audits completed % | 100% | Rolling | CISO | R, CI |

---

## 5. Progress Tracking

### 5.1 Current Progress (as of 24 February 2026)

| ID | Objective | Status | Progress | On Track |
|----|-----------|--------|----------|----------|
| OBJ-001 | 100% MFA enforcement | Implemented | TOTP-based MFA implemented (v1.8.0+); adoption tracking pending production launch | Yes |
| OBJ-002 | Zero critical vulns | Planning | Baseline measurement pending | Yes (Q2 target) |
| OBJ-003 | SOC 2 Type I | Planning | Readiness assessment being scoped | Yes |
| OBJ-004 | MTTP < 24h | Planning | Emergency change process defined in GOV-CM-001 | Yes |
| OBJ-005 | 100% security training | In progress | ClearLearn module exists; security-specific content in development | Yes |
| OBJ-006 | Zero cross-tenant leaks | Active | 0 incidents; 34 models isolated; CI tests passing | Yes |
| OBJ-007 | RTO < 4h / RPO < 1h | Planning | DR/BCP plan documented; first test to be scheduled | Yes |
| OBJ-008 | Pen test within SLA | Not started | First engagement to be procured | Yes (Q2/Q3 target) |
| OBJ-009 | 99.9% availability | Planning | Health checks implemented; monitoring to be configured | Yes |
| OBJ-010 | Audit programme complete | Starting | IAP-001 established; Q1 audit scope defined | Yes |

### 5.2 Quarterly Review Log

| Quarter | Review Date | Reviewer | Changes Made |
|---------|------------|----------|--------------|
| Q1 2026 | 2026-02-24 | CISO | Initial objectives established |
| Q2 2026 | | | |
| Q3 2026 | | | |
| Q4 2026 | | | |

---

## 6. Objectives Governance

### 6.1 Modification Process

Changes to information security objectives require:
1. Documented justification for the change
2. Impact assessment on related risk treatment plans and metrics
3. Approval by CISO (minor changes) or Executive Leadership (new objectives, target changes)
4. Update to this document and communication to affected owners
5. Notification at next management review (MRR-001)

### 6.2 Retirement Criteria

An objective may be retired when:
- The target has been consistently met for 4 consecutive quarters
- The underlying risk has been reduced to Very Low and accepted
- The objective is superseded by a more specific or ambitious objective
- The ISMS scope changes rendering the objective no longer applicable

Retired objectives are moved to Appendix B with retirement date and justification.

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| CISO / Security Lead | [INPUT REQUIRED: Name] | | 2026-02-24 |
| CEO / Managing Director | [INPUT REQUIRED: Name] | | 2026-02-24 |

## Appendix B: Retired Objectives

*No objectives have been retired. This section will be populated when objectives are superseded or consistently met.*

---

*This document was prepared in accordance with ISO/IEC 27001:2022 Clause 6.2 and supports the ClearCompliance ISMS objectives programme.*
