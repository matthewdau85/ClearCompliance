# Risk Treatment Plan

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** RTP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This Risk Treatment Plan documents the decisions and actions taken to address information security risks identified in the ClearCompliance risk register (QA-RA-001). It is maintained in accordance with ISO/IEC 27001:2022 Clause 6.1.3 and the Risk Management Framework (RMF-001).

The plan specifies, for each identified risk, the chosen treatment option, the controls to be implemented, the responsible owner, implementation timeline, current status, and expected residual risk after treatment.

**Related documents:**
- Risk Management Framework (RMF-001) -- methodology and risk appetite
- Risk Assessment (QA-RA-001) -- full risk register with 15 identified risks
- Information Security Policy (ISP-001) -- overarching security objectives
- ISMS Scope Statement (ISMS-001) -- systems and processes in scope
- ISO 27001 Statement of Applicability (ISO-SOA-001) -- applicable Annex A controls

---

## 2. Treatment Options

In accordance with RMF-001 Section 5 and ISO 31000:2018, the following treatment options are available:

| Option | Description | When to Use | Approval Required |
|--------|-------------|-------------|-------------------|
| **Avoid** | Eliminate the risk by removing the threat source or discontinuing the activity | Risk exceeds appetite and no effective mitigation exists | Executive Leadership |
| **Transfer** | Share the risk with a third party (insurance, outsourcing, contractual allocation) | Risk can be more effectively managed by a specialist third party | CISO + Executive Leadership |
| **Mitigate** | Reduce the likelihood or impact of the risk through additional controls | Risk exceeds appetite but can be reduced to acceptable levels | CISO |
| **Accept** | Acknowledge and retain the risk without additional treatment | Risk is within appetite, or cost of treatment exceeds risk impact | See acceptance criteria below |

---

## 3. Risk Acceptance Criteria

As defined in RMF-001 Section 3 (Risk Appetite Statement):

| Residual Risk Level | Acceptance Authority | Conditions |
|---------------------|---------------------|------------|
| **Critical** | Not acceptable | Must be treated immediately; escalate to CEO |
| **High** | CEO / Managing Director | Requires formal written acceptance with business justification; time-bounded review (max 90 days) |
| **Medium** | CISO / Security Lead | Acceptable with documented treatment plan and timeline; reviewed quarterly |
| **Low** | Risk Owner | Acceptable; monitored through standard processes; reviewed annually |
| **Very Low** | Risk Owner | Acceptable; no additional action required; reviewed annually |

**Overriding principle:** No risk rated Critical or High may remain untreated without explicit executive acceptance documented in this plan.

---

## 4. Risk Treatment Plan Table

### 4.1 Security Risks

| Risk ID | Risk Description | Inherent Risk | Treatment Option | Control(s) | Owner | Timeline | Status | Residual Risk |
|---------|-----------------|---------------|-----------------|------------|-------|----------|--------|---------------|
| R-001 | Cross-tenant data exposure via Prisma middleware bypass | High | **Mitigate** | (1) Implement PostgreSQL Row Level Security (RLS) policies mirroring application-level tenant isolation on all 34 tenant-scoped models; (2) Add database-level integration tests validating RLS enforcement; (3) Conduct periodic cross-tenant penetration testing | Engineering Lead | Q2 2026 | Planned | Low |
| R-002 | JWT signing secret compromise enabling token forgery | High | **Mitigate** | (1) Implement automated JWT secret rotation via AWS Secrets Manager with dual-key overlap (15-minute grace period); (2) Add rotation monitoring with CloudWatch alerting on rotation failure; (3) Reduce access token lifetime from 15min to 10min | Engineering Lead | Q2 2026 | Planned | Low |
| R-003 | Authentication bypass allowing unauthorised API access | High | **Mitigate** | (1) Implement TOTP-based MFA for all user accounts; (2) Add WebAuthn support for elevated-privilege operations (BAS lodgment, org settings, agent access grants); (3) Implement token binding to client fingerprint; (4) Deploy rate limiting on authentication endpoints | Engineering Lead | Q2 2026 (TOTP), Q3 2026 (WebAuthn) | Implemented (TOTP + WebAuthn, v1.8.0+) | Low |
| R-009 | Privilege escalation from MEMBER to OWNER role | Medium | **Monitor** | (1) Quarterly RBAC matrix review; (2) Ensure SYSTEM role cannot be assigned via any user-facing flow; (3) Add automated RBAC regression tests checking role boundary enforcement; (4) Audit log monitoring for privilege-sensitive operations | CISO | Ongoing | Active | Low |
| R-012 | Agent access abuse beyond authorised scope | Medium | **Mitigate** | (1) Implement dual-approval for FULL agent access level grants (org owner + system confirmation); (2) Add agent activity reports visible to organisation owners; (3) Implement automatic access expiry notifications (7 days before expiry); (4) Add agent session audit trail | Product Lead | Q3 2026 | Planned | Low |
| R-013 | Dependency vulnerability exploitable in runtime | Medium | **Transfer + Monitor** | (1) Maintain Dependabot with auto-merge for safe patches; (2) Subscribe to security advisories for critical dependencies (fastify, prisma, jose, bcrypt); (3) Run npm audit in CI pipeline with build-fail on high/critical; (4) Evaluate SCA tool upgrade (Snyk to commercial tier) | Engineering Lead | Ongoing | Active | Low |

### 4.2 Data Integrity Risks

| Risk ID | Risk Description | Inherent Risk | Treatment Option | Control(s) | Owner | Timeline | Status | Residual Risk |
|---------|-----------------|---------------|-----------------|------------|-------|----------|--------|---------------|
| R-005 | Ledger data corruption via direct database modification | Medium | **Mitigate** | (1) Add PostgreSQL trigger to block UPDATE/DELETE on ledger_entry table at database level; (2) Add database-level constraint tests; (3) Implement database access audit logging via pgAudit extension | Engineering Lead | Q2 2026 | Planned | Very Low |
| R-006 | Audit trail gaps allowing unrecorded state changes | Medium | **Mitigate** | (1) Implement automated daily hash chain verification scheduled job; (2) Alert on chain break detection (P1 severity); (3) Add periodic audit completeness check comparing state-changing API calls to audit log entries | Engineering Lead | Q3 2026 | Planned | Very Low |
| R-007 | Evidence pack tampering undetected after generation | Medium | **Mitigate** | (1) Implement Ed25519 signing key rotation with key ID tracking in evidence pack headers; (2) Archive old public keys for historical verification; (3) Add scheduled evidence pack integrity verification job (weekly) | Engineering Lead | Q3 2026 | Planned | Very Low |
| R-011 | Concurrent modification causing data loss or inconsistency | Medium | **Accept** | (1) Existing optimistic locking via version field on Period model is effective; (2) HTTP 409 Conflict response prompts user retry; (3) Monitor conflict rate through application metrics | Product Lead | Accepted | Accepted | Low |

### 4.3 Compliance Risks

| Risk ID | Risk Description | Inherent Risk | Treatment Option | Control(s) | Owner | Timeline | Status | Residual Risk |
|---------|-----------------|---------------|-----------------|------------|-------|----------|--------|---------------|
| R-004 | Incorrect PAYGW/GST/FBT/Super calculations leading to ATO penalties | High | **Monitor** | (1) 381 coefficient tests against ATO NAT 1004 tables maintained annually; (2) Determinism tests (100-run consistency); (3) Boundary tests at threshold values; (4) Automated notification 30 days before financial year end for coefficient table updates; (5) Tax law sufficiency audit maintained (TAX_LAW_SUFFICIENCY_AUDIT) | Engineering Lead | Ongoing (annual review) | Active | Medium |
| R-010 | BAS lodged with incorrect field values due to mapping errors | Medium | **Mitigate** | (1) Implement BAS validation checksums against ATO field specifications; (2) Add pre-lodgment comparison report showing expected vs actual values; (3) Maintain BAS preparation/lodge role separation (BAS_PREPARE, BAS_LODGE); (4) Add reconciliation gate requiring balanced accounts before lodgment enabled | Engineering Lead | Q3 2026 | Planned | Low |
| R-015 | Regulatory non-compliance due to legislative changes | Medium | **Monitor** | (1) Subscribe to ATO digital service provider update notifications; (2) Engage compliance consultant for annual regulatory review; (3) Maintain legislative compliance audit document; (4) Monitor Privacy Act and Cyber Security Act amendments; (5) Annual review of statutory references in codebase | CISO | Ongoing (annual) | Active | Low |

### 4.4 Operational Risks

| Risk ID | Risk Description | Inherent Risk | Treatment Option | Control(s) | Owner | Timeline | Status | Residual Risk |
|---------|-----------------|---------------|-----------------|------------|-------|----------|--------|---------------|
| R-008 | Service unavailability during BAS lodgment deadline | Medium | **Mitigate** | (1) Deploy multi-region architecture with Route 53 failover to secondary region; (2) Implement SLA monitoring with automated alerting; (3) Maintain Multi-AZ RDS and ECS Fargate with auto-restart; (4) Define and publish SLA with filing-window availability targets | Infrastructure Lead | Q4 2026 (multi-region) | Planned | Low |
| R-014 | Backup failure or restoration failure causing data loss | Medium | **Mitigate** | (1) Implement quarterly automated backup restoration test to isolated environment; (2) Verify data integrity post-restore (row counts, hash chain continuity); (3) Add CloudWatch alarm on backup job failure; (4) Document and test PITR restoration procedure | Infrastructure Lead | Q3 2026 | Planned | Low |

---

## 5. Treatment Implementation Roadmap

### 5.1 Q2 2026 (April-June) -- High Priority

| Action ID | Risk(s) | Control | Owner | Target Date | Dependencies |
|-----------|---------|---------|-------|-------------|--------------|
| MA-001 | R-001 | PostgreSQL RLS policies for 34 tenant-scoped models | Engineering Lead | 30 Jun 2026 | Database migration; RLS policy design |
| MA-002 | R-002 | Automated JWT secret rotation with dual-key overlap | Engineering Lead | 30 Jun 2026 | AWS Secrets Manager rotation Lambda |
| MA-003 | R-003 | TOTP-based MFA implementation | Engineering Lead | 30 Jun 2026 | TOTP library selection; UI design |
| MA-004 | R-005 | PostgreSQL immutability trigger on ledger_entry | Engineering Lead | 30 Jun 2026 | Database migration |

### 5.2 Q3 2026 (July-September) -- Medium Priority

| Action ID | Risk(s) | Control | Owner | Target Date | Dependencies |
|-----------|---------|---------|-------|-------------|--------------|
| MA-005 | R-006 | Automated daily hash chain verification job | Engineering Lead | 30 Sep 2026 | Scheduled job infrastructure |
| MA-006 | R-007 | Ed25519 signing key rotation with key ID tracking | Engineering Lead | 30 Sep 2026 | Key management design |
| MA-008 | R-010 | BAS validation checksums and pre-lodgment report | Engineering Lead | 30 Sep 2026 | ATO field specification reference |
| MA-009 | R-012 | Dual-approval for FULL agent access grants | Product Lead | 30 Sep 2026 | Approval workflow design |
| MA-010 | R-014 | Quarterly automated backup restoration testing | Infrastructure Lead | 30 Sep 2026 | Isolated test environment |
| MA-011 | R-003 | WebAuthn support for elevated-privilege operations | Engineering Lead | 30 Sep 2026 | MA-003 (TOTP) complete |

### 5.3 Q4 2026 (October-December) -- Lower Priority

| Action ID | Risk(s) | Control | Owner | Target Date | Dependencies |
|-----------|---------|---------|-------|-------------|--------------|
| MA-007 | R-008 | Multi-region deployment with Route 53 failover | Infrastructure Lead | 31 Dec 2026 | Secondary region infrastructure |

### 5.4 Ongoing

| Action ID | Risk(s) | Control | Owner | Review Cadence |
|-----------|---------|---------|-------|----------------|
| MA-012 | R-004 | Annual coefficient table update and verification | Engineering Lead | Annual (before 1 July) |
| MA-013 | R-009 | RBAC matrix review and regression testing | CISO | Quarterly |
| MA-014 | R-013 | Dependency vulnerability monitoring and patching | Engineering Lead | Continuous (Dependabot) |
| MA-015 | R-015 | Regulatory change monitoring and compliance review | CISO | Annual + ad hoc |

---

## 6. Risk Acceptance Register

The following risks have been formally accepted at their current residual risk level:

| Risk ID | Risk Description | Residual Risk | Accepted By | Acceptance Date | Review Date | Justification |
|---------|-----------------|---------------|-------------|-----------------|-------------|---------------|
| R-011 | Concurrent modification data inconsistency | Low | CISO | 2026-02-24 | 2026-08-24 | Optimistic locking is effective; user retry on HTTP 409 is acceptable UX for expected concurrency levels; conflict rate to be monitored |

All other risks have active treatment plans and are not formally accepted at their current residual levels.

---

## 7. Monitoring and Review

### 7.1 Review Schedule

| Review Type | Frequency | Reviewer | Output |
|-------------|-----------|----------|--------|
| Treatment progress check | Monthly | CISO | Updated status in Section 4 |
| Risk re-assessment | Quarterly | CISO + Engineering Lead | Updated QA-RA-001; updated residual risk ratings |
| Management review input | Quarterly | CISO | Summary report for MRR-001 meeting |
| Full plan review | Semi-annually | CISO + Executive Leadership | Updated RTP-001 version |
| Post-incident review | After any P0/P1 incident | CISO | New risks added or existing risks re-rated |

### 7.2 Progress Tracking Metrics

| Metric | Target | Current | Measurement Method |
|--------|--------|---------|-------------------|
| Treatment actions on schedule | >= 90% | 100% (0 overdue) | Action due date vs actual completion |
| Critical/High residual risks | 0 | 0 | Risk register review |
| Risk acceptance register completeness | 100% | 100% | All accepted risks documented with justification |
| Treatment plan coverage | 100% of Medium+ risks | 100% | All Medium+ risks have documented treatment |

### 7.3 Escalation Triggers

The following conditions require immediate escalation to Executive Leadership:

1. Any risk re-rated to Critical or High residual
2. Treatment action overdue by more than 30 days with no approved extension
3. New risk identified with inherent rating of Critical
4. Security incident affecting a risk under active treatment
5. Treatment control found to be ineffective during audit or testing

---

## 8. Residual Risk Summary

### 8.1 Current State (Pre-Treatment Completion)

| Residual Risk Level | Count | Risk IDs |
|---------------------|-------|----------|
| Critical | 0 | -- |
| High | 0 | -- |
| Medium | 9 | R-001, R-002, R-003, R-004, R-008, R-010, R-012, R-013, R-014 |
| Low | 6 | R-005, R-006, R-007, R-009, R-011, R-015 |
| Very Low | 0 | -- |

### 8.2 Projected State (Post-Treatment Completion)

| Residual Risk Level | Count | Risk IDs |
|---------------------|-------|----------|
| Critical | 0 | -- |
| High | 0 | -- |
| Medium | 1 | R-004 (inherent to tax calculation complexity; ongoing monitoring) |
| Low | 9 | R-001, R-002, R-003, R-008, R-009, R-010, R-011, R-013, R-015 |
| Very Low | 5 | R-005, R-006, R-007, R-012, R-014 |

---

## 9. Document Cross-References

| Document | ID | Relevance |
|----------|----|-----------|
| Risk Management Framework | RMF-001 | Methodology, risk appetite, assessment scales |
| Risk Assessment | QA-RA-001 | Full risk register with 15 risks |
| Information Security Policy | ISP-001 | Security objectives guiding treatment priorities |
| ISMS Scope Statement | ISMS-001 | Systems and data in scope for risk treatment |
| Statement of Applicability | ISO-SOA-001 | Annex A controls selected for treatment |
| Management Review Records | MRR-001 | Quarterly review of treatment progress |
| Information Security Objectives | ISO-001 | Measurable targets aligned to treatment outcomes |
| Security Metrics Report | SMR-001 | Monitoring effectiveness of treatments |

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| CISO / Security Lead | [INPUT REQUIRED: Name] | | 2026-02-24 |
| CEO / Managing Director | [INPUT REQUIRED: Name] | | 2026-02-24 |

---

*This document was prepared in accordance with ISO/IEC 27001:2022 Clause 6.1.3 and the ClearCompliance Risk Management Framework (RMF-001).*
