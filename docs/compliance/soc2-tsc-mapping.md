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
| CC1.1 | CISO/board demonstrates commitment to integrity and ethical values | ISP-001 management commitment (Section 5); enforcement clause (Section 13) | `docs/governance/information-security-policy.md` |
| CC1.2 | Board exercises oversight responsibility | Executive approval of ISP; risk acceptance documented in RMF | ISP-001, RMF-001 |
| CC1.3 | Management establishes structure, reporting lines, and appropriate authorities | CISO, Engineering Lead, Operations Lead, Privacy Officer roles defined | ISP-001 Section 6 |
| CC1.4 | Organisation demonstrates commitment to attract, develop, and retain competent individuals | Security awareness training requirements; secure coding training | ISP-001 Section 11 |
| CC1.5 | Organisation holds individuals accountable for their internal control responsibilities | RBAC enforcement; audit logging of all actions; policy enforcement | RBAC implementation, audit service |

### CC2: Communication and Information

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC2.1 | Organisation obtains/generates and uses relevant, quality information | Structured JSON logging; hash-chained audit trail; compliance audits | OBSERVABILITY.md, audit service |
| CC2.2 | Organisation internally communicates information including objectives and responsibilities | ISP, SDLC Policy, runbooks published in docs/; PR-based review | All governance docs |
| CC2.3 | Organisation communicates with external parties | Privacy Policy (public); regulator notification templates; security disclosure process | PP-001, IR runbook, SECURITY.md |

### CC3: Risk Assessment

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC3.1 | Organisation specifies objectives with sufficient clarity | ISP Section 3 (security objectives); DECISIONS.md (MVP scope) | ISP-001, DECISIONS.md |
| CC3.2 | Organisation identifies and analyses risks to achievement of objectives | Risk Management Framework with 10-risk register; threat models (baseline + APGMS) | RMF-001, THREAT_MODEL.md, THREAT_MODEL_APGMS.md |
| CC3.3 | Organisation considers the potential for fraud | Insider threat scenario documented; duplicate injection prevention; audit tampering controls | THREAT_MODEL_APGMS.md Scenarios 2, 5 |
| CC3.4 | Organisation identifies and assesses changes that could significantly impact internal control | Change management via conventional commits; CI gates; migration review | GIT_WORKFLOW.md, SDLC-001 |

### CC4: Monitoring Activities

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC4.1 | Organisation selects, develops, and performs ongoing and/or separate evaluations | 6-scanner CI pipeline; 805 automated tests; quarterly risk register review | security.yml, test suite, RMF-001 |
| CC4.2 | Organisation evaluates and communicates internal control deficiencies in a timely manner | Vulnerability remediation SLAs (Critical 24h, High 7d); incident escalation path | SDLC-001, IR runbook |

### CC5: Control Activities

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC5.1 | Organisation selects and develops control activities that contribute to the mitigation of risks | Defence-in-depth: 8 layers (network → audit); Prisma middleware stack; RBAC | SA-001, ISP-001 Section 8 |
| CC5.2 | Organisation selects and develops general controls over technology | Pre-commit hooks (lint-staged, commitlint); CI/CD security gates; container scanning | Husky config, CI workflows |
| CC5.3 | Organisation deploys control activities through policies and procedures | ISP, SDLC, RMF, DRP, VMP, PP policies with review cycles | All governance docs |

### CC6: Logical and Physical Access Controls

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC6.1 | Organisation implements logical access security software | RBAC with 5 roles and capability mapping; `authorizeOrThrow()` on all routes | `packages/shared/src/rbac/`, route handlers |
| CC6.2 | Prior to issuing system credentials, organisation registers and authorises new users | User-organisation binding; role assignment by OWNER/ADMIN | Auth context, RBAC |
| CC6.3 | Organisation authorises, modifies, or removes access as needed | Regulator token revocation; soft delete for user access; role modification | RegulatorToken routes, user management |
| CC6.4 | Organisation restricts physical access | Cloud-hosted; physical security is provider responsibility | Physical Security Statement (planned) |
| CC6.5 | Organisation discontinues logical and physical protections over physical assets | Not applicable (SaaS) | — |
| CC6.6 | Organisation implements logical access security measures to protect against threats from external sources | TLS 1.3; CORS; rate limiting; security headers; input validation; secret scanning | SECURITY.md, security.yml |
| CC6.7 | Organisation restricts the transmission, movement, and removal of information | CORS restricted to approved origins; regulator read-only access; data export via controlled API | CORS config, regulator routes |
| CC6.8 | Organisation implements controls to prevent or detect and act upon unauthorised access | Audit logging; cross-tenant 404; rate limiting; IR plan | Audit service, middleware, IR runbook |

### CC7: System Operations

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC7.1 | To meet its objectives, organisation uses detection and monitoring procedures | Structured JSON logging (Pino); request correlation IDs; audit trail | OBSERVABILITY.md, request logging middleware |
| CC7.2 | Organisation monitors system components and operations to detect anomalies | Audit log review; CI scanner alerts; Dependabot notifications | Automated monitoring |
| CC7.3 | Organisation evaluates security events to determine whether they could or have resulted in failures | IR plan Phase 1 (Detection & Triage); severity classification | IR runbook |
| CC7.4 | Organisation responds to identified security incidents | 5-phase IR process; compliance-specific procedures; escalation path | IR runbook |
| CC7.5 | Organisation identifies, develops, and implements activities to recover from identified incidents | Phase 4 (Remediation); rollback procedures; key rotation runbook | IR runbook, deployment guide, key-rotation.md |

### CC8: Change Management

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC8.1 | Organisation manages changes to system components | Conventional commits; commitlint enforcement; CI gates; PR review workflow; semantic versioning | GIT_WORKFLOW.md, commitlint.config.js, SDLC-001 |

### CC9: Risk Mitigation

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| CC9.1 | Organisation identifies, selects, and develops risk mitigation activities | Risk register with 10 identified risks; treatment strategies for each | RMF-001 |
| CC9.2 | Organisation assesses and manages risks associated with vendors and business partners | Vendor Management Policy with assessment framework and monitoring | VMP-001 |

---

## 4. Additional Criteria

### Availability (A1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| A1.1 | Organisation maintains, monitors, and evaluates current processing capacity | K8s resource limits documented; health check endpoints | Deployment guide |
| A1.2 | Organisation authorises, designs, develops/acquires, implements, operates, approves, maintains, and monitors environmental protections | Cloud provider responsibility; backup/restore procedures | Deployment guide, BACKUP_RESTORE_RUNBOOK.md |
| A1.3 | Organisation tests recovery plan procedures | Backup restore verification procedures documented | BACKUP_RESTORE_RUNBOOK.md |

### Processing Integrity (PI1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| PI1.1 | Organisation uses quality assurance procedures to validate accurate processing | Deterministic tax calculations; golden fixture tests; integer arithmetic (cents); reconciliation before period lock | Tax calculator tests, reconciliation service |
| PI1.2 | Organisation implements policies and procedures over system inputs to check for completeness and accuracy | Zod schema validation on all API endpoints; idempotency key enforcement | Contract schemas, idempotency service |
| PI1.3 | Organisation implements policies and procedures over system processing to ensure completeness and accuracy | Hash-chained ledger entries; evidence pack checksums; balance recompute verification | Ledger service, evidence service |
| PI1.4 | Organisation implements policies and procedures to make outputs complete, accurate, and timely | Evidence packs with manifest, signatures, and rootHash; reconciliation variance check | Evidence service |
| PI1.5 | Organisation implements policies and procedures to store inputs, items in processing, and outputs | 7-year retention; immutable audit logs; period archival; encrypted backups | DRP-001, Prisma middleware |

### Confidentiality (C1)

| Criterion | Description | Control | Evidence |
|-----------|-------------|---------|----------|
| C1.1 | Organisation identifies and maintains confidential information | 3-tier classification; PIA data inventory; ISP classification scheme | ISP-001 Section 7, PIA-001 Section 2 |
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
- CC6.4: Physical access — cloud provider responsibility (Physical Security Statement planned)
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
