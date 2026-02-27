# SOC 2 Type II Trust Services Criteria Mapping

**Document ID:** SOC2-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Compliance Lead
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This document maps ClearCompliance APGMS security controls to the AICPA SOC 2 Type II Trust Services Criteria (TSC). It demonstrates the design and operating effectiveness of controls relevant to Security, Availability, Processing Integrity, Confidentiality, and Privacy.

## 2. Scope

The SOC 2 boundary includes:
- ClearCompliance APGMS API Gateway and Webapp
- PostgreSQL database and data stores
- CI/CD pipeline and deployment infrastructure
- Supporting operational and governance processes

---

## 3. Trust Services Criteria Mapping

### CC1: Control Environment

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC1.1 | Commitment to integrity and ethical values | ISP-001 s5 (management commitment); s13 (enforcement) | ISP-001 |
| CC1.2 | Board exercises oversight responsibility | ISP approval; risk acceptance in RMF | ISP-001, RMF-001 |
| CC1.3 | Structure, reporting lines, authorities | CISO, Eng Lead, Ops Lead, Privacy Officer defined | ISP-001 s6 |
| CC1.4 | Commitment to competent individuals | Security awareness + secure coding training | ISP-001 s11 |
| CC1.5 | Accountability for internal controls | RBAC enforcement; audit logging; policy enforcement | RBAC, audit service |

### CC2: Communication and Information

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC2.1 | Obtains and uses relevant, quality information | Structured logging; hash-chained audit trail; audits | OBSERVABILITY.md, audit service |
| CC2.2 | Internal communication of objectives | ISP, SDLC, runbooks published; PR-based review | All governance docs |
| CC2.3 | External party communication | Privacy Policy; regulator notification templates | PP-001, IR runbook, SECURITY.md |

### CC3: Risk Assessment

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC3.1 | Specifies objectives with sufficient clarity | ISP s3 (security objectives); DECISIONS.md (scope) | ISP-001, DECISIONS.md |
| CC3.2 | Identifies and analyses risks | RMF with 10-risk register; threat models (baseline + APGMS) | RMF-001, threat models |
| CC3.3 | Considers potential for fraud | Insider threat; duplicate injection; audit tamper controls | THREAT_MODEL_APGMS.md |
| CC3.4 | Assesses changes impacting internal control | Conventional commits; CI gates; migration review | GIT_WORKFLOW.md, SDLC-001 |

### CC4: Monitoring Activities

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC4.1 | Ongoing and separate evaluations | 6-scanner CI; 2,834+ tests; quarterly risk review | security.yml, test suite, RMF-001 |
| CC4.2 | Timely communication of deficiencies | Vuln SLAs (Critical 24h, High 7d); escalation path | SDLC-001, IR runbook |

### CC5: Control Activities

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC5.1 | Control activities that mitigate risks | Defence-in-depth: 8 layers; Prisma middleware; RBAC | SA-001, ISP-001 s8 |
| CC5.2 | General controls over technology | Pre-commit hooks; CI/CD security gates; container scanning | Husky config, CI workflows |
| CC5.3 | Policies and procedures | ISP, SDLC, RMF, DRP, VMP, PP with review cycles | All governance docs |

### CC6: Logical and Physical Access Controls

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC6.1 | Logical access security software | RBAC (6 roles); `authorizeOrThrow()` on all routes | RBAC, route handlers |
| CC6.2 | Registers and authorises new users | User-org binding; role assignment by OWNER/ADMIN | Auth context, RBAC |
| CC6.3 | Authorises, modifies, or removes access | Token revocation; soft delete; role modification | RegulatorToken routes |
| CC6.4 | Restricts physical access | Cloud-hosted; provider responsibility | Physical Security Statement |
| CC6.5 | Discontinues protections on physical assets | N/A (SaaS) | -- |
| CC6.6 | Protection against external threats | TLS 1.3; CORS; rate limiting; headers; validation | SECURITY.md, security.yml |
| CC6.7 | Restricts transmission of information | CORS; regulator read-only; controlled API export | CORS config, regulator routes |
| CC6.8 | Prevents/detects unauthorised access | Audit logging; cross-tenant 404; rate limiting; IR | Audit service, IR runbook |

### CC7: System Operations

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC7.1 | Detection and monitoring procedures | Structured logging (Pino); correlation IDs; audit trail | OBSERVABILITY.md |
| CC7.2 | Monitors system components for anomalies | Audit log review; CI scanner alerts; Dependabot | Automated monitoring |
| CC7.3 | Evaluates security events for failures | IR Phase 1 (Detection & Triage); severity classification | IR runbook |
| CC7.4 | Responds to security incidents | 5-phase IR; compliance procedures; escalation path | IR runbook |
| CC7.5 | Recovery from incidents | Remediation; rollback; key rotation runbook | IR runbook, key-rotation.md |

### CC8: Change Management

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC8.1 | Manages changes to system components | Conventional commits; commitlint; CI gates; PR review; SemVer | GIT_WORKFLOW.md, SDLC-001 |

### CC9: Risk Mitigation

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC9.1 | Risk mitigation activities | Risk register (10 risks); treatment strategies | RMF-001 |
| CC9.2 | Vendor and partner risk management | VMP with assessment framework and monitoring | VMP-001 |

---

## 4. Additional Criteria

### Availability (A1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| A1.1 | Monitors and evaluates processing capacity | K8s resource limits; health check endpoints | Deployment guide |
| A1.2 | Environmental protections | Cloud provider responsibility; backup/restore procedures | Deployment guide, backup runbook |
| A1.3 | Tests recovery plan procedures | Backup restore verification documented | Backup runbook |

### Processing Integrity (PI1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| PI1.1 | QA procedures for accurate processing | Deterministic calcs; golden fixtures; integer cents; reconciliation | Tax tests, reconciliation service |
| PI1.2 | Input completeness and accuracy | Zod validation on all endpoints; idempotency keys | Contracts, idempotency service |
| PI1.3 | Processing completeness and accuracy | Hash-chained ledger; evidence checksums; balance recompute | Ledger service, evidence service |
| PI1.4 | Output completeness, accuracy, timeliness | Evidence packs with manifest + signatures; reconciliation check | Evidence service |
| PI1.5 | Storage of inputs, processing, outputs | 7-year retention; immutable audit; period archival; backups | DRP-001, Prisma middleware |

### Confidentiality (C1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| C1.1 | Identifies and maintains confidential information | 3-tier classification; PIA data inventory; ISP scheme | ISP-001 s7, PIA-001 s2 |
| C1.2 | Organisation disposes of confidential information to meet objectives | Data retention schedules; destruction procedures; cryptographic erasure | DRP-001 |

### Privacy (P1-P8)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| P1.1 | Organisation provides notice about privacy practices | Privacy Policy (PP-001) published | `docs/governance/privacy-policy.md` |
| P2.1 | Organisation communicates choices regarding collection, use, retention, and disposal | Privacy Policy Section 4 (purposes); Section 7 (retention) | PP-001 |
| P3.1 | Organisation collects personal information only for identified purposes | Data minimisation; only collect data for tax compliance (APP 3) | PP-001 Section 6.3 |
| P4.1 | Organisation limits the use of personal information | Purpose limitation; no marketing/profiling; no third-party sale | PP-001 Section 4 |
| P5.1 | Organisation retains personal information for only as long as necessary | Retention schedules per data class; destruction procedures | DRP-001 |
| P6.1 | Organisation provides individuals with access to their personal information | APP 12 access rights; API-based data access; data export process | PP-001 Section 8 |
| P7.1 | Organisation discloses personal information only as described in notice | Disclosure limited to ATO, cloud provider, law enforcement | PP-001 Section 5 |
| P8.1 | Organisation informs individuals about privacy incidents | NDB scheme compliance; breach notification process | PP-001 Section 9 |

---

## 5. Summary

| Category | Total Criteria | Fully Addressed | Partially | Gaps |
|----------|---------------|-----------------|-----------|------|
| CC1-CC9 Common Criteria | 28 | 27 | 1 | 0 |
| A1 Availability | 3 | 2 | 1 | 0 |
| PI1 Processing Integrity | 5 | 5 | 0 | 0 |
| C1 Confidentiality | 2 | 2 | 0 | 0 |
| P1-P8 Privacy | 8 | 8 | 0 | 0 |
| **Total** | **46** | **44** | **2** | **0** |

**Coverage: 44/46 fully addressed (96%); 2 partially addressed; 0 gaps**

Partial items:
- CC6.4: Physical access — cloud provider responsibility (Physical Security Statement documented (physical-security-statement.md))
- A1.2: Environmental protections — cloud provider responsibility

## 6. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Prepared | — | Compliance Lead | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*SOC 2 TSC Mapping v1.0 — ClearCompliance Pty Ltd*
*Document ID: SOC2-001*
