# SOC 2 Type I Readiness Assessment

| Field | Value |
|---|---|
| **Document ID** | SOC2-RA-001 |
| **Version** | 1.0 |
| **Date** | 28 February 2026 |
| **Classification** | Confidential |
| **Owner** | Compliance Lead |
| **Status** | Planned (B5) |
| **Review Cycle** | Quarterly or prior to audit engagement |

---

## 1. Purpose

This document assesses ClearCompliance's readiness for a SOC 2 Type I (point-in-time) audit against the AICPA Trust Services Criteria (TSC). It maps existing platform controls to each criterion, identifies evidence gaps, and provides a remediation roadmap to achieve audit-ready status.

A SOC 2 Type I report evaluates whether controls are suitably designed and implemented as of a specific date. This assessment precedes the formal auditor engagement and guides preparation work.

---

## 2. SOC 2 Trust Services Criteria Overview

The AICPA Trust Services Criteria comprise five categories:

| Category | Code | Focus | Relevance to ClearCompliance |
|---|---|---|---|
| **Security** (Common Criteria) | CC1-CC9 | Core security controls | Foundation for all other categories |
| **Availability** | A1 | System uptime and recovery | SLA commitments; filing window availability |
| **Processing Integrity** | PI1 | Accurate, timely processing | Tax calculation correctness; BAS accuracy |
| **Confidentiality** | C1 | Protection of confidential data | Financial records; connector credentials; TFNs |
| **Privacy** | P1-P8 | Personal information handling | Employee PII; TFNs per Privacy Act 1988 |

---

## 3. Trust Services Criteria Mapping

### CC1: Control Environment

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC1.1 | Commitment to integrity and ethical values | Information Security Policy (ISP-001) s5; management commitment statement | `docs/governance/information-security-policy.md` |
| CC1.2 | Board exercises oversight responsibility | ISP approval; risk acceptance in RMF-001 | `docs/governance/risk-management-framework.md` |
| CC1.3 | Structure, reporting lines, authorities | CISO, Engineering Lead, Ops Lead, Privacy Officer defined; CODEOWNERS file enforces code ownership | `CODEOWNERS`, ISP-001 s6 |
| CC1.4 | Commitment to competent individuals | Security awareness training programme; secure coding guidelines | `docs/governance/security-awareness-training.md`, `docs/governance/secure-sdlc-policy.md` |
| CC1.5 | Accountability for internal controls | RBAC engine (6 roles, 49 actions); `authorizeOrThrow()` on all routes; commitlint enforcement | `apps/api-gateway/src/middleware/rbac.ts`, `.commitlintrc.json` |

**Evidence Status:** Exists
**Gaps:** None identified. Governance documents are comprehensive and current.

### CC2: Communication and Information

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC2.1 | Obtains/uses relevant quality information | Structured logging (Pino); hash-chained audit trail; immutable `AuditLog` model | `apps/api-gateway/src/services/auditLogService.ts` |
| CC2.2 | Internal communication of objectives | ISP, SDLC, runbooks published in repository; PR-based code review | All governance docs; `CONTRIBUTING.md` |
| CC2.3 | External party communication | Privacy Policy (PP-001); regulator notification templates; `SECURITY.md` vulnerability disclosure | `docs/governance/privacy-policy.md`, `SECURITY.md` |

**Evidence Status:** Exists
**Gaps:** Slack notification integration is documented but not yet operational in production. Remediation: configure Slack webhook for deployment and incident notifications.

### CC3: Risk Assessment

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC3.1 | Specifies objectives with sufficient clarity | ISP s3 (security objectives); architectural decisions log | `docs/governance/information-security-policy.md`, `docs/governance/DECISIONS.md` |
| CC3.2 | Identifies and analyses risks | Risk Management Framework with risk register; threat models (baseline + APGMS-specific) | `docs/governance/risk-management-framework.md`, `docs/architecture/trust-boundaries.md` |
| CC3.3 | Considers potential for fraud | Insider threat modelling; duplicate injection controls; audit tamper prevention (immutable AuditLog) | `docs/architecture/trust-boundaries.md`, Prisma immutability middleware |
| CC3.4 | Assesses changes impacting internal control | Conventional commits; CI gates (6 workflows); migration review process | `docs/operations/GIT_WORKFLOW.md`, `.github/workflows/` |

**Evidence Status:** Exists
**Gaps:** 22 persona assessments completed; Privacy Impact Assessment (PIA) prepared but requires formal sign-off (A7 dependency).

### CC4: Monitoring Activities

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC4.1 | Ongoing and separate evaluations | 6-scanner CI pipeline (CodeQL SAST, Snyk SCA, Trivy container, ESLint security, npm audit, secret scanning); 2,834 automated tests across 163 test files; quarterly risk review scheduled | `.github/workflows/security.yml`, test suite |
| CC4.2 | Timely communication of deficiencies | Vulnerability SLAs (Critical 24h, High 7d, Medium 30d, Low 90d); Dependabot active on npm/Docker/Actions; escalation path defined in incident response plan | `docs/governance/vulnerability-management-policy.md`, `docs/governance/incident-response.md` |

**Evidence Status:** Exists
**Gaps:** AI anomaly detection (z-score on PAYGW rates, GST amounts) is implemented but monitoring dashboards for operational metrics are not yet deployed to CloudWatch. Remediation: deploy CloudWatch dashboards as part of production launch.

### CC5: Control Activities

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC5.1 | Control activities that mitigate risks | Defence-in-depth: 8 layers (rate limiting, auth, RBAC, tenant isolation, input validation, encryption, immutability, audit); Prisma middleware stack (3 layers) | `docs/governance/security-architecture.md`, `apps/api-gateway/src/plugins/prisma.ts` |
| CC5.2 | General controls over technology | Pre-commit hooks (Husky + commitlint); CI/CD security gates (6 workflows); container image scanning (Trivy) | `.husky/`, `.github/workflows/` |
| CC5.3 | Policies and procedures | ISP, SDLC, RMF, DRP, VMP, PP all documented with defined review cycles | `docs/governance/` directory (40+ policy documents) |

**Evidence Status:** Exists
**Gaps:** None identified. Control activities are well-documented and technically enforced.

### CC6: Logical and Physical Access Controls

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC6.1 | Logical access security software | RBAC (6 roles: OWNER, ADMIN, MEMBER, AGENT, REGULATOR_READONLY, BILLING); `authorizeOrThrow()` guard on all 156 business routes | `apps/api-gateway/src/middleware/rbac.ts` |
| CC6.2 | Registers and authorises new users | User-organisation binding at signup; role assignment by OWNER/ADMIN only; MFA support (TOTP + WebAuthn) | `apps/api-gateway/src/routes/auth.ts`, `apps/api-gateway/src/routes/mfa.ts` |
| CC6.3 | Authorises, modifies, or removes access | JWT access tokens (15-minute expiry); refresh token revocation; soft delete for user deactivation; session timeout (30 minutes) | `apps/api-gateway/src/services/authService.ts` |
| CC6.4 | Restricts physical access | Cloud-hosted (AWS ap-southeast-2); physical security is AWS responsibility | `docs/governance/physical-security-statement.md` |
| CC6.5 | Discontinues protections on physical assets | N/A (SaaS -- no on-premises assets) | -- |
| CC6.6 | Protection against external threats | TLS 1.2+; CORS; rate limiting (4 tiers); security headers (CSP, HSTS, X-Frame-Options); input validation (Zod schemas); AES-256-GCM encryption at rest | `apps/api-gateway/src/plugins/security.ts`, `packages/shared/src/utils/encryption.ts` |
| CC6.7 | Restricts transmission of information | CORS origin restriction; regulator read-only access (12 actions only); controlled API export | CORS config, regulator routes |
| CC6.8 | Prevents/detects unauthorised access | Immutable audit logging; cross-tenant 404 masking; rate limiting; incident response plan | Audit service, `docs/governance/incident-response.md` |

**Evidence Status:** Exists
**Gaps:** MFA is implemented but not enforced for all users (optional). Remediation: consider MFA enforcement policy for OWNER and ADMIN roles.

### CC7: System Operations

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC7.1 | Detection and monitoring procedures | Structured logging (Pino); correlation IDs on all requests; immutable audit trail | Application logs, audit service |
| CC7.2 | Monitors system components for anomalies | Audit log review; CI scanner alerts; Dependabot dependency monitoring; AI anomaly detection (z-score analysis) | `docs/governance/vulnerability-management-policy.md` |
| CC7.3 | Evaluates security events for failures | Incident response Phase 1 (Detection and Triage); severity classification (P0-P3) | `docs/governance/incident-response.md` |
| CC7.4 | Responds to security incidents | 5-phase incident response; compliance notification procedures; escalation path; breach notification per NDB scheme | `docs/governance/incident-response.md`, `docs/governance/BREACH_NOTIFICATION_PROCEDURE.md` |
| CC7.5 | Recovery from incidents | BCP/DR plan (DRBCP-001): RTO 4h standard, 1h filing windows; RPO 1h; key rotation runbook; database PITR | `docs/governance/disaster-recovery-bcp.md`, `docs/operations/failure-recovery.md` |

**Evidence Status:** Exists
**Gaps:** DR test has not yet been executed (test plan documented in `docs/operations/dr-testing-plan.md`). Remediation: execute DR test before audit engagement; record results.

### CC8: Change Management

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC8.1 | Manages changes to system components | Git-based versioning; conventional commits with commitlint; semantic versioning (v1.0.0-rc1 through v1.41.0); CI gates prevent merge without passing tests; release workflow triggered on tag push | `docs/operations/GIT_WORKFLOW.md`, `.github/workflows/release.yml` |

**Evidence Status:** Exists
**Gaps:** None identified. Change management is fully automated and auditable.

### CC9: Risk Mitigation

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| CC9.1 | Risk mitigation activities | Risk register with treatment strategies; risk treatment plan | `docs/governance/risk-management-framework.md`, `docs/governance/risk-treatment-plan.md` |
| CC9.2 | Vendor and partner risk management | Vendor management policy with assessment framework; supplier security assessments; sub-processor list maintained | `docs/governance/vendor-management-policy.md`, `docs/governance/supplier-security-assessments.md`, `docs/compliance/sub-processor-list.md` |

**Evidence Status:** Exists
**Gaps:** Penetration test not yet executed (process documented in `docs/governance/penetration-testing-process.md`). Remediation: engage pen test firm before audit (A5 dependency).

---

### Additional Criteria

### A1: Availability

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| A1.1 | Monitors/evaluates processing capacity | SLO definitions (SLO-001): 99.9% availability, <200ms p95 latency for writes, <500ms p95 for reads; ECS Fargate auto-scaling; health check endpoints (`/health`, `/health/ready`) | `docs/operations/SLO_DEFINITIONS.md` |
| A1.2 | Environmental protections | AWS shared responsibility; RDS Multi-AZ; automated backups with PITR; 90-day daily / 365-day monthly retention | `docs/governance/disaster-recovery-bcp.md` |
| A1.3 | Tests recovery plan procedures | DR testing plan documented; bi-annual test schedule (February and August) | `docs/operations/dr-testing-plan.md` |

**Evidence Status:** Partial
**Gaps:** DR test not yet executed. SLOs defined but no production uptime data collected yet (pre-launch). Remediation: execute DR test; collect 30 days of uptime metrics post-launch.

### PI1: Processing Integrity

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| PI1.1 | QA procedures for accurate processing | Deterministic tax calculators; 5 tax year plugins (au-2021 through au-2025) with 9 tax types each; golden fixture tests; integer cents arithmetic | `packages/plugins/`, tax calculation test suites |
| PI1.2 | Input completeness and accuracy | Zod schema validation on all 156 business endpoints; idempotency keys on all mutations (8-128 chars, 24h TTL) | `packages/shared/src/contracts/validators/`, idempotency service |
| PI1.3 | Processing completeness and accuracy | Hash-chained immutable ledger; Ed25519 evidence pack signatures; SHA-256 checksums; balance recomputation | Ledger service, evidence service |
| PI1.4 | Output completeness and accuracy | Evidence packs with manifest + digital signatures; reconciliation checks; BAS field verification against NAT 1004 | Evidence service, reconciliation service |
| PI1.5 | Storage of inputs, processing, outputs | 7-year retention (TAA 1953 s.262A); immutable audit log; period archival (OPEN -> LOCKED -> ARCHIVED); automated backups | `docs/governance/data-retention-policy.md`, Prisma middleware |

**Evidence Status:** Exists
**Gaps:** 2,834 tests provide strong coverage. ATO rates/rules verification documented. No gaps identified.

### C1: Confidentiality

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| C1.1 | Identifies/maintains confidential information | 3-tier data classification (RESTRICTED, CONFIDENTIAL, INTERNAL, PUBLIC); PIA data inventory; connector credentials encrypted with AES-256-GCM | `docs/architecture/trust-boundaries.md` (Section 4), `docs/compliance/privacy-impact-assessment.md` |
| C1.2 | Disposes of confidential information | Data retention schedules per DRP-001; cryptographic erasure for encrypted data; soft delete with eventual hard purge | `docs/governance/data-retention-policy.md` |

**Evidence Status:** Exists
**Gaps:** None identified. Encryption and classification are comprehensive.

### P1: Privacy

| Criterion | Description | Platform Control | Evidence |
|---|---|---|---|
| P1.1 | Notice about privacy practices | Privacy Policy (PP-001) published; covers all 13 Australian Privacy Principles (APPs) | `docs/governance/privacy-policy.md` |
| P2.1 | Choices regarding collection, use, retention | PP-001 Section 4 (purposes); Section 7 (retention); opt-in consent model | `docs/governance/privacy-policy.md` |
| P3.1 | Collects only for identified purposes | Data minimisation enforced; only collect data required for tax compliance (APP 3) | PP-001, PIA-001 |
| P4.1 | Limits use of personal information | Purpose limitation; no marketing or profiling; no third-party data sale | PP-001 Section 4 |
| P5.1 | Retains only as long as necessary | Retention schedules per data class; 7 years for tax records, 90 days for session data | `docs/governance/data-retention-policy.md` |
| P6.1 | Provides individuals access to their data | APP 12 access rights; API-based data access; data export capability | PP-001 Section 8, DSAR procedure |
| P7.1 | Discloses only as described in notice | Disclosure limited to ATO (regulatory), cloud provider (operational), law enforcement (legal) | PP-001 Section 5 |
| P8.1 | Informs individuals about privacy incidents | NDB (Notifiable Data Breach) scheme compliance; breach notification procedure | `docs/governance/BREACH_NOTIFICATION_PROCEDURE.md`, `docs/governance/DATA_BREACH_RESPONSE_PLAN.md` |

**Evidence Status:** Exists
**Gaps:** PIA prepared but requires formal sign-off. DSAR (Data Subject Access Request) procedure documented but not yet tested with a real request.

---

## 4. Evidence Inventory

| Document | Location | Status | Last Updated |
|---|---|---|---|
| Information Security Policy (ISP-001) | `docs/governance/information-security-policy.md` | Current | 2026-02-06 |
| Risk Management Framework (RMF-001) | `docs/governance/risk-management-framework.md` | Current | 2026-02-06 |
| Risk Treatment Plan | `docs/governance/risk-treatment-plan.md` | Current | 2026-02-06 |
| Incident Response Plan | `docs/governance/incident-response.md` | Current | 2026-02-06 |
| Breach Notification Procedure | `docs/governance/BREACH_NOTIFICATION_PROCEDURE.md` | Current | 2026-02-24 |
| Disaster Recovery / BCP (DRBCP-001) | `docs/governance/disaster-recovery-bcp.md` | Current | 2026-02-06 |
| DR Testing Plan | `docs/operations/dr-testing-plan.md` | Current (test pending) | 2026-02-24 |
| Privacy Policy (PP-001) | `docs/governance/privacy-policy.md` | Current | 2026-02-06 |
| Privacy Impact Assessment (PIA) | `docs/compliance/privacy-impact-assessment.md` | Pending sign-off | 2026-02-06 |
| Data Retention Policy (DRP-001) | `docs/governance/data-retention-policy.md` | Current | 2026-02-06 |
| Data Handling Policy | `docs/compliance/DATA_HANDLING_POLICY.md` | Current | 2026-02-24 |
| Vendor Management Policy (VMP-001) | `docs/governance/vendor-management-policy.md` | Current | 2026-02-06 |
| Supplier Security Assessments | `docs/governance/supplier-security-assessments.md` | Current | 2026-02-06 |
| Secure SDLC Policy (SDLC-001) | `docs/governance/secure-sdlc-policy.md` | Current | 2026-02-06 |
| Vulnerability Management Policy | `docs/governance/vulnerability-management-policy.md` | Current | 2026-02-06 |
| Penetration Testing Process | `docs/governance/penetration-testing-process.md` | Ready (test pending) | 2026-02-06 |
| Change Management | `docs/governance/change-management.md` | Current | 2026-02-06 |
| Access Control Policy | `docs/governance/access-policy.md` | Current | 2026-02-06 |
| Cryptographic Controls Policy | `docs/governance/cryptographic-controls-policy.md` | Current | 2026-02-06 |
| Physical Security Statement | `docs/governance/physical-security-statement.md` | Current | 2026-02-06 |
| Security Architecture | `docs/governance/security-architecture.md` | Current | 2026-02-06 |
| Trust Boundaries (ARCH-TB-001) | `docs/architecture/trust-boundaries.md` | Current | 2026-02-13 |
| SOC 2 TSC Mapping (SOC2-001) | `docs/compliance/soc2-tsc-mapping.md` | Current | 2026-02-06 |
| SOC 2 System Description | `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` | Current | 2026-02-24 |
| ISO 27001 Statement of Applicability | `docs/compliance/iso27001-soa.md` | Current | 2026-02-06 |
| ISO 27001 Gap Assessment | `docs/compliance/iso27001-gap-assessment.md` | Current | 2026-02-06 |
| SLO Definitions (SLO-001) | `docs/operations/SLO_DEFINITIONS.md` | Current | 2026-02-27 |
| AWS Deployment Architecture | `docs/operations/AWS_DEPLOYMENT_ARCHITECTURE.md` | Current | 2026-02-18 |
| AWS Production Architecture | `docs/operations/AWS_PRODUCTION_ARCHITECTURE.md` | Current | 2026-02-17 |
| Legislative Compliance Audit | `docs/compliance/LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md` | Current | 2026-02-24 |
| ATO Compliance Audit | `docs/compliance/ATO_COMPLIANCE_AUDIT_2025-26.md` | Current | 2026-02-24 |
| Data Sovereignty Assessment | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` | Current | 2026-02-24 |

---

## 5. Pre-Audit Checklist

### Governance and Policies

| # | Item | Status | Notes |
|---|---|---|---|
| 1 | Information security policy approved | Yes | ISP-001, effective 2026-02-06 |
| 2 | Risk assessment current (within 12 months) | Yes | RMF-001, effective 2026-02-06 |
| 3 | Risk treatment plan documented | Yes | Risk treatment plan linked to RMF-001 |
| 4 | Incident response plan documented | Yes | 5-phase IR plan |
| 5 | Incident response plan tested | Partial | Plan documented, tabletop exercise pending |
| 6 | Change management process documented | Yes | Conventional commits, CI gates, release workflow |
| 7 | Vendor management policy documented | Yes | VMP-001 with assessment framework |
| 8 | Data retention policy documented | Yes | DRP-001 with per-class schedules |
| 9 | Privacy policy published | Yes | PP-001 covers all 13 APPs |
| 10 | Acceptable use policy documented | Yes | `docs/governance/acceptable-use-policy.md` |

### Technical Controls

| # | Item | Status | Notes |
|---|---|---|---|
| 11 | Authentication mechanisms documented | Yes | JWT (15min) + refresh (7d), MFA (TOTP + WebAuthn) |
| 12 | MFA available for all users | Yes | Implemented but not enforced |
| 13 | MFA enforced for privileged users | No | Recommended: enforce for OWNER and ADMIN roles |
| 14 | Encryption at rest documented | Yes | AES-256-GCM; KMS migration planned (KMS-001) |
| 15 | Encryption in transit documented | Yes | TLS 1.2+ mandatory; HSTS preload |
| 16 | Network architecture documented | Yes | Trust boundaries doc (6 boundaries) |
| 17 | Vulnerability scanning automated | Yes | 6-scanner CI pipeline |
| 18 | Penetration test completed | No | Process documented; engagement pending (A5) |
| 19 | Security monitoring and alerting configured | Partial | Logging in place; CloudWatch dashboards pending |
| 20 | Container image scanning | Yes | Trivy in CI pipeline |

### Operations

| # | Item | Status | Notes |
|---|---|---|---|
| 21 | Backup procedures documented | Yes | RDS automated backups, PITR, 90d/365d retention |
| 22 | DR plan documented | Yes | DRBCP-001 (RTO 4h, RPO 1h) |
| 23 | DR test executed and recorded | No | Test plan ready; execution pending |
| 24 | Availability monitoring operational | Partial | Health checks implemented; uptime dashboards pending |
| 25 | SLOs defined | Yes | SLO-001 (99.9% availability, latency targets) |
| 26 | Change management records available | Yes | Git commit history with conventional commits |
| 27 | Incident response records available | Partial | No production incidents yet (pre-launch) |

### Data Integrity

| # | Item | Status | Notes |
|---|---|---|---|
| 28 | Tax calculation verification | Yes | 2,834 tests; golden fixtures; NAT 1004 coefficients |
| 29 | Audit log integrity verification | Yes | Hash-chained, immutable (Prisma middleware blocks updates/deletes) |
| 30 | Ledger balance reconciliation | Yes | Reconciliation service; balance recomputation |
| 31 | Input validation documentation | Yes | Zod schemas on all endpoints |
| 32 | PIA completed and signed | Partial | PIA prepared; formal sign-off pending |

### Summary

| Status | Count | Percentage |
|---|---|---|
| **Yes** | 23 | 72% |
| **Partial** | 6 | 19% |
| **No** | 3 | 9% |
| **Total** | 32 | 100% |

---

## 6. Gap Analysis and Remediation

### Critical Path Items (Must Complete Before Audit)

| # | Gap | TSC | Effort | Dependency | Priority |
|---|---|---|---|---|---|
| G1 | Penetration test not executed | CC9.1, CC4.1 | 2-4 weeks (external engagement) | A5 -- pen test firm selection | P0 |
| G2 | DR test not executed | CC7.5, A1.3 | 1-2 days (internal) | Staging environment available | P0 |
| G3 | PIA formal sign-off | CC3.2, P1-P8 | 1 week (review + approval) | A7 -- Privacy Officer review | P0 |

### High Priority Items

| # | Gap | TSC | Effort | Dependency | Priority |
|---|---|---|---|---|---|
| G4 | MFA enforcement for OWNER/ADMIN roles | CC6.2, CC6.3 | 2-3 days (code change) | None | P1 |
| G5 | CloudWatch monitoring dashboards | CC4.1, A1.1 | 3-5 days (Terraform + dashboards) | AWS production deployment | P1 |
| G6 | Incident response tabletop exercise | CC7.3, CC7.4 | 1 day (workshop) | Team availability | P1 |
| G7 | Supplier security assessments completed | CC9.2 | 2-4 weeks (external) | B13 -- supplier engagement | P1 |

### Lower Priority Items

| # | Gap | TSC | Effort | Dependency | Priority |
|---|---|---|---|---|---|
| G8 | Slack notification integration | CC2.2 | 1-2 days | Slack workspace configured | P2 |
| G9 | 30 days production uptime data | A1.1 | 30 days (passive collection) | Production launch | P2 |
| G10 | DSAR procedure test run | P6.1 | 1 day | Test data with PII | P2 |

---

## 7. Recommended Auditors

The following Australian firms have SOC 2 audit experience relevant to SaaS platforms:

| Firm | Strengths | Estimated Cost | Notes |
|---|---|---|---|
| **BDO Australia** | Strong mid-market practice; SOC 2 + ISO 27001 experience; Australian regulatory context | $25-35K (Type I) | Good fit for startup/scale-up; reasonable timelines |
| **Grant Thornton Australia** | Cloud-native SaaS experience; APAC presence; dual ISO/SOC capabilities | $30-40K (Type I) | Well-regarded in fintech compliance |
| **PKF Australia** | Cost-effective; growing cybersecurity practice; Australian SME focus | $20-30K (Type I) | Good value; may have longer lead times |
| **Deloitte Australia** | Tier-1 brand recognition; extensive SOC 2 practice; global network | $35-50K (Type I) | Premium pricing; strong for enterprise sales credibility |

**Selection criteria:**
- Licensed CPA firm with AICPA SOC 2 attestation authority
- Experience with SaaS / cloud-native platforms on AWS
- Understanding of Australian regulatory context (ATO, Privacy Act, APPs)
- Ability to conduct remote assessment
- Reasonable timeline (2-3 months for Type I)
- References from comparable engagements (tax/compliance software)

---

## 8. Engagement Timeline

### Type I (Point-in-Time Assessment)

| Phase | Duration | Activities | Responsible |
|---|---|---|---|
| **Pre-engagement** | 4-6 weeks | Close G1-G3 gaps; execute DR test; complete pen test; PIA sign-off | Engineering, Compliance |
| **Auditor selection** | 2-3 weeks | RFP to 2-3 firms; reference checks; scope agreement | Compliance Lead |
| **Readiness review** | 2 weeks | Internal walkthrough with auditor checklist; evidence packaging | Compliance Lead, Engineering |
| **Type I fieldwork** | 3-4 weeks | Auditor testing and interviews; evidence sampling; control evaluation | Auditor, all teams |
| **Draft review** | 1-2 weeks | Review draft report; management response to findings | Compliance Lead, Executive |
| **Final report** | 1 week | Final SOC 2 Type I report issued | Auditor |
| **Total** | **12-18 weeks** | | |

### Type II (Observation Period)

Following a successful Type I:

| Phase | Duration | Activities |
|---|---|---|
| **Observation period** | 6-12 months | Continuous control operation; evidence collection; metrics gathering |
| **Type II fieldwork** | 4-6 weeks | Auditor testing over observation period; sample-based evaluation |
| **Reporting** | 2-4 weeks | Draft review, management response, final report |
| **Total** | **8-14 months** | |

---

## 9. Budget Estimate

| Item | Estimated Cost | Notes |
|---|---|---|
| **Penetration test** | $8,000 - $15,000 | Scope: API + webapp; external firm |
| **SOC 2 Type I audit** | $20,000 - $40,000 | Varies by auditor and scope |
| **SOC 2 Type II audit** | $30,000 - $60,000 | Includes 6-month observation period |
| **Internal preparation effort** | 80-120 hours | Gap closure, evidence preparation, interviews |
| **Monitoring tooling (CloudWatch)** | ~$50/month | Dashboards, alarms, log insights |
| **Total (through Type I)** | **$28,000 - $55,000** | |
| **Total (through Type II)** | **$58,000 - $115,000** | |

---

## 10. Critical Path Dependencies

```
                    PIA Sign-off (A7)
                         |
                         v
Pen Test (A5) ----> Gap Closure ----> Auditor Selection ----> Type I Fieldwork
     |                   ^                                          |
     |                   |                                          v
     +----> DR Test      +---- Supplier Assessments (B13)    Type I Report
                                                                    |
                                                                    v
                                                           Type II Observation
                                                                    |
                                                                    v
                                                           Type II Report
```

**Critical path items before auditor engagement:**

1. **A5 -- Penetration test results**: Most auditors require recent pen test results (within 12 months). Engage firm immediately.
2. **A7 -- PIA sign-off**: Privacy criteria (P1-P8) require a completed, signed PIA.
3. **B13 -- Supplier assessments**: CC9.2 requires evidence of vendor risk management. Complete assessments for AWS, Anthropic, and banking integrations.
4. **DR test execution**: CC7.5 and A1.3 require evidence of tested recovery procedures.

---

## 11. Compliance Mapping Summary

| Category | Total Criteria | Fully Addressed | Partial | Missing |
|---|---|---|---|---|
| CC1-CC9 (Common Criteria) | 28 | 26 | 2 | 0 |
| A1 (Availability) | 3 | 1 | 2 | 0 |
| PI1 (Processing Integrity) | 5 | 5 | 0 | 0 |
| C1 (Confidentiality) | 2 | 2 | 0 | 0 |
| P1-P8 (Privacy) | 8 | 7 | 1 | 0 |
| **Total** | **46** | **41** | **5** | **0** |

**Overall readiness: 41/46 fully addressed (89%); 5 partially addressed; 0 gaps.**

The 5 partial items are all remediable within the pre-engagement timeline (4-6 weeks). No fundamental architectural gaps exist.

---

## 12. Auditor Selection Criteria

- Licensed CPA firm with SOC 2 experience
- Experience with SaaS / cloud-native platforms
- Understanding of Australian regulatory context (ATO, Privacy Act)
- Ability to conduct remote assessment
- Reasonable timeline (3-6 months for Type II observation period)
- References from comparable engagements

---

## 13. Engagement Timeline

| Phase | Duration | Activities |
|-------|----------|-----------|
| Pre-Audit Remediation | 4-6 weeks | Address 5 partial items, formalise evidence |
| Auditor Selection | 2-4 weeks | RFP, evaluate proposals, engage |
| Type I Fieldwork | 4-6 weeks | Auditor testing and interviews |
| Type I Report | 2-4 weeks | Draft review, management response, final report |
| Type II Observation | 6-12 months | Continuous control operation and evidence collection |
| Type II Fieldwork | 4-6 weeks | Auditor testing over observation period |
| Type II Report | 2-4 weeks | Final Type II report |

**Estimated budget:** AU$20-40K for Type I; AU$30-60K for Type II (includes auditor fees).

---

## 14. Related Documents

- `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` -- SOC 2 system description (SSD-001)
- `docs/compliance/iso27001-soa.md` -- ISO 27001 Statement of Applicability
- `docs/compliance/iso27001-gap-assessment.md` -- ISO 27001 gap assessment
- `docs/governance/information-security-policy.md` -- ISP-001
- `docs/governance/risk-management-framework.md` -- RMF-001
- `docs/governance/disaster-recovery-bcp.md` -- DRBCP-001
- `docs/governance/privacy-policy.md` -- PP-001
- `docs/governance/data-retention-policy.md` -- DRP-001
- `docs/governance/penetration-testing-process.md` -- Pen test process
- `docs/operations/SLO_DEFINITIONS.md` -- SLO-001
- `docs/architecture/trust-boundaries.md` -- ARCH-TB-001

> **Note:** This document consolidates the former SOC2-001 (TSC mapping) and SOC 2 engagement plan. The TSC mapping is fully integrated into Section 3.

---

## 15. Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-02-28 | Compliance Lead | Initial readiness assessment |
| 1.1 | 2026-02-28 | Compliance Lead | Absorbed TSC mapping (SOC2-001) and engagement plan; added auditor criteria and timeline |

---

*SOC 2 Type I Readiness Assessment v1.1 -- ClearCompliance Pty Ltd*
*Document ID: SOC2-RA-001*
