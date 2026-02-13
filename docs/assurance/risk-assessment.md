# Risk Assessment

| Field | Value |
|-------|-------|
| **Document ID** | QA-RA-001 |
| **Version** | 1.10.0 |
| **Date** | 2026-02-13 |
| **Classification** | Internal -- Regulator Distributable |
| **Author** | ClearCompliance Engineering |
| **Review Cadence** | Quarterly (next review: 2026-05-13) |
| **Risk Methodology** | Likelihood x Impact (ISO 31000:2018 aligned) |
| **Applicable Standards** | SOC 2 Type II, ISO 27001:2022, ISO 31000:2018 |

---

## 1. Executive Summary

This document presents the comprehensive risk assessment for ClearCompliance v1.10.0. It identifies, analyses, evaluates, and proposes treatment for risks across five categories: Security, Data Integrity, Compliance, Operational, and Regulatory. The assessment follows ISO 31000:2018 methodology, rating each risk by Likelihood and Impact to produce a composite Risk Score.

**Total risks identified: 15**
- Critical/High residual risk: 0
- Medium residual risk: 9
- Low residual risk: 6

All risks have documented mitigation controls in place. No risks are unmitigated. Treatment plans are assigned for all Medium and above residual risks.

---

## 2. Scope and Context

### 2.1 Scope

This risk assessment covers:

- The ClearCompliance application platform (API gateway, web application, shared packages)
- Data processing and storage (PostgreSQL via Prisma ORM)
- Authentication and authorisation subsystems
- Tax calculation engines and BAS workflows
- Cryptographic operations (signing, encryption, hashing)
- Infrastructure architecture (AWS ECS Fargate, RDS, VPC)
- Third-party integrations (Anthropic AI, connector adapters)
- Operational procedures (deployment, backup, incident response)

### 2.2 Context

ClearCompliance is a multi-tenant financial compliance platform operating under Australian tax law. It processes sensitive taxpayer data, performs ATO-regulated calculations, and prepares Business Activity Statements. The platform must maintain:

- **Confidentiality**: Taxpayer data isolated per tenant, encrypted at rest and in transit
- **Integrity**: Tax calculations deterministic and auditable, ledger entries immutable
- **Availability**: Service uptime sufficient for quarterly BAS lodgement deadlines

### 2.3 Stakeholders

| Stakeholder | Interest | Risk Tolerance |
|-------------|----------|---------------|
| Taxpayers | Data privacy, calculation accuracy | Very Low (regulated) |
| Tax Agents | Platform reliability, compliance correctness | Low |
| Regulators (ATO) | Statutory compliance, audit trail integrity | Very Low |
| Organisation Owners | Data security, operational continuity | Low |
| Engineering Team | System maintainability, deployment safety | Medium |

---

## 3. Risk Rating Methodology

### 3.1 Likelihood Scale

| Rating | Description | Probability | Frequency |
|--------|------------|-------------|-----------|
| Very Low | Unlikely to occur | < 5% | Less than once per 5 years |
| Low | Could occur but not expected | 5-20% | Once per 1-5 years |
| Medium | Reasonably possible | 20-50% | Once per 6-12 months |
| High | Likely to occur | 50-80% | Once per 1-6 months |
| Very High | Expected to occur | > 80% | Multiple times per month |

### 3.2 Impact Scale

| Rating | Description | Financial | Reputational | Regulatory |
|--------|------------|-----------|-------------|------------|
| Negligible | Minimal effect | < $1K | No notice | No action |
| Low | Minor effect, easily recoverable | $1K-$10K | Limited notice | Advisory |
| Medium | Moderate effect, recoverable with effort | $10K-$100K | Moderate notice | Investigation |
| High | Significant effect, recovery difficult | $100K-$1M | Significant damage | Enforcement action |
| Critical | Severe effect, potentially unrecoverable | > $1M | Severe damage | Licence revocation |

### 3.3 Risk Score Matrix

```
                        I M P A C T
                 Negligible  Low  Medium  High  Critical
L   Very High  |   Medium  | High | High |V.High|V.High|
I   High       |    Low    |Medium| High | High |V.High|
K   Medium     |    Low    | Low  |Medium| High | High |
E   Low        |   V.Low   | Low  | Low  |Medium| High |
L   Very Low   |   V.Low   |V.Low | Low  | Low  |Medium|
I
H
O
O
D
```

---

## 4. Risk Register

### 4.1 Security Risks

#### R-001: Cross-Tenant Data Exposure

| Attribute | Value |
|-----------|-------|
| **ID** | R-001 |
| **Category** | Security |
| **Description** | A user in Organisation A gains unauthorised access to data belonging to Organisation B through a query that bypasses tenant isolation |
| **Threat Agent** | Malicious insider, compromised account |
| **Likelihood** | Low |
| **Impact** | Critical |
| **Inherent Risk** | High |
| **Existing Controls** | Prisma middleware auto-injects `organisationId` on all queries for 23 tenant-scoped models; AsyncLocalStorage propagates tenant context from authentication; cross-tenant rejection tests in CI |
| **Residual Risk** | Medium |
| **Residual Justification** | Application-level enforcement is comprehensive but no database-level Row Level Security (RLS) exists as defence-in-depth. A Prisma middleware bypass (e.g., raw query) could theoretically leak data |
| **Treatment** | Mitigate: Implement PostgreSQL RLS policies mirroring application-level isolation |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q2 |

#### R-002: JWT Secret Compromise

| Attribute | Value |
|-----------|-------|
| **ID** | R-002 |
| **Category** | Security |
| **Description** | The JWT signing secret is exposed, allowing an attacker to forge valid access tokens for any user and organisation |
| **Threat Agent** | External attacker, supply chain compromise |
| **Likelihood** | Low |
| **Impact** | Critical |
| **Inherent Risk** | High |
| **Existing Controls** | 32+ character secret; stored in AWS Secrets Manager (not in code or environment files); access restricted to ECS task execution role |
| **Residual Risk** | Medium |
| **Residual Justification** | Manual rotation process; no automated key overlap period. A compromised secret remains valid until manually rotated |
| **Treatment** | Mitigate: Implement automated JWT secret rotation with dual-key overlap period (old key valid for 15 minutes after rotation) |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q2 |

#### R-003: Authentication Bypass

| Attribute | Value |
|-----------|-------|
| **ID** | R-003 |
| **Category** | Security |
| **Description** | An attacker bypasses authentication to access protected API endpoints without valid credentials |
| **Threat Agent** | External attacker |
| **Likelihood** | Low |
| **Impact** | Critical |
| **Inherent Risk** | High |
| **Existing Controls** | JWT mandatory in production (header-based auth disabled when NODE_ENV=production); public paths explicitly whitelisted; expired/malformed tokens rejected; security tests in CI |
| **Residual Risk** | Medium |
| **Residual Justification** | Token theft via XSS remains a theoretical vector, mitigated by Content Security Policy headers but not eliminated |
| **Treatment** | Mitigate: Implement MFA (TOTP + WebAuthn) for elevated-privilege operations; add token binding to client fingerprint |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q2 |

#### R-009: Privilege Escalation

| Attribute | Value |
|-----------|-------|
| **ID** | R-009 |
| **Category** | Security |
| **Description** | A user with limited privileges (e.g., MEMBER) gains access to actions reserved for higher-privilege roles (e.g., OWNER) |
| **Threat Agent** | Malicious insider |
| **Likelihood** | Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | Static RBAC matrix compiled at build time (no dynamic privilege grants); 94 actions mapped to 6 roles; OWNER-only restrictions enforced for ORG_SETTINGS_MANAGE; privilege checks in middleware |
| **Residual Risk** | Low |
| **Residual Justification** | SYSTEM role exists for internal operations; compromise of SYSTEM role would grant full access. SYSTEM role has no login credentials and is only used internally |
| **Treatment** | Monitor: Regular review of RBAC matrix; ensure SYSTEM role cannot be assigned through any user-facing flow |
| **Owner** | Security Team |
| **Target Date** | Ongoing |

#### R-012: Agent Access Abuse

| Attribute | Value |
|-----------|-------|
| **ID** | R-012 |
| **Category** | Security |
| **Description** | An agent (tax agent, BAS agent) granted client access exceeds their authorised scope, accessing or modifying data beyond their access level |
| **Threat Agent** | Authorised agent acting beyond scope |
| **Likelihood** | Medium |
| **Impact** | Medium |
| **Inherent Risk** | Medium |
| **Existing Controls** | AgentClientAccess model with defined access levels (READ_ONLY, PREPARE, FULL); expiry dates enforced; revocation capability; all agent actions recorded in AuditLog |
| **Residual Risk** | Medium |
| **Residual Justification** | Trust in access level assignment by organisation owner; no secondary approval required |
| **Treatment** | Mitigate: Implement dual-approval for FULL access level grants; add agent activity reports for organisation owners |
| **Owner** | Product Team |
| **Target Date** | 2026-Q3 |

#### R-013: Dependency Vulnerability

| Attribute | Value |
|-----------|-------|
| **ID** | R-013 |
| **Category** | Security |
| **Description** | A third-party npm package contains a security vulnerability that is exploitable in the ClearCompliance runtime context |
| **Threat Agent** | Supply chain attacker, vulnerable dependency |
| **Likelihood** | Medium |
| **Impact** | Medium |
| **Inherent Risk** | Medium |
| **Existing Controls** | Dependabot monitors all dependencies; npm audit runs in CI pipeline; major version updates reviewed and closed with comment; patches auto-merged where safe |
| **Residual Risk** | Medium |
| **Residual Justification** | Zero-day vulnerabilities in dependencies cannot be prevented; detection depends on advisory database latency |
| **Treatment** | Transfer: Vendor security responsibility; Monitor: Subscribe to security advisories for critical dependencies |
| **Owner** | Engineering Team |
| **Target Date** | Ongoing |

### 4.2 Data Integrity Risks

#### R-005: Ledger Data Corruption

| Attribute | Value |
|-----------|-------|
| **ID** | R-005 |
| **Category** | Data Integrity |
| **Description** | Ledger entries are modified or deleted after creation, breaking the append-only audit trail and rendering financial records unreliable |
| **Threat Agent** | Software bug, malicious database administrator |
| **Likelihood** | Very Low |
| **Impact** | Critical |
| **Inherent Risk** | Medium |
| **Existing Controls** | Prisma immutability middleware blocks UPDATE and DELETE operations on LedgerEntry model; no application-level code path can modify existing entries; soft delete not applied to LedgerEntry |
| **Residual Risk** | Low |
| **Residual Justification** | Direct database access (bypassing application) could modify records. No database-level triggers or constraints enforce immutability |
| **Treatment** | Mitigate: Add PostgreSQL trigger to prevent UPDATE/DELETE on ledger_entry table at database level |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q2 |

#### R-006: Audit Trail Gap

| Attribute | Value |
|-----------|-------|
| **ID** | R-006 |
| **Category** | Data Integrity |
| **Description** | Gaps in the audit trail allow state-changing operations to occur without being recorded, undermining forensic analysis and regulatory compliance |
| **Threat Agent** | Software bug, system failure |
| **Likelihood** | Very Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | Immutable AuditLog model (UPDATE/DELETE blocked by middleware); all state-changing API operations create audit entries; hash chain linking sequential entries for tamper detection |
| **Residual Risk** | Low |
| **Residual Justification** | Hash chain verification is currently a manual process; automated periodic verification would detect gaps faster |
| **Treatment** | Mitigate: Implement automated periodic hash chain verification job (daily) with alert on chain break |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q3 |

#### R-007: Evidence Pack Tampering

| Attribute | Value |
|-----------|-------|
| **ID** | R-007 |
| **Category** | Data Integrity |
| **Description** | A cryptographically signed evidence pack is tampered with after generation, and the tampering is not detected |
| **Threat Agent** | Malicious insider, external attacker with storage access |
| **Likelihood** | Very Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | Ed25519 digital signatures on evidence packs; SHA-256 content checksums; signature verification API endpoint; signing key stored in AWS Secrets Manager |
| **Residual Risk** | Low |
| **Residual Justification** | Compromise of the Ed25519 signing key would allow creation of forged evidence packs. Key rotation is manual |
| **Treatment** | Mitigate: Implement signing key rotation with key ID tracking; archive old public keys for historical verification |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q3 |

#### R-011: Concurrent Modification

| Attribute | Value |
|-----------|-------|
| **ID** | R-011 |
| **Category** | Data Integrity |
| **Description** | Two users concurrently modify the same resource (e.g., period, BAS preparation), causing data loss or inconsistency |
| **Threat Agent** | Concurrent legitimate users |
| **Likelihood** | Medium |
| **Impact** | Medium |
| **Inherent Risk** | Medium |
| **Existing Controls** | Optimistic locking via `version` field on Period model; version checked and incremented atomically on mutation; HTTP 409 Conflict (VersionConflictError) returned on stale version; client prompted to retry |
| **Residual Risk** | Low |
| **Residual Justification** | Users must manually retry on conflict; no automatic merge or resolution |
| **Treatment** | Accept: User retry on conflict is acceptable UX for the expected concurrency level; monitor conflict rate |
| **Owner** | Product Team |
| **Target Date** | Accepted |

### 4.3 Compliance Risks

#### R-004: Incorrect Tax Calculation

| Attribute | Value |
|-----------|-------|
| **ID** | R-004 |
| **Category** | Compliance |
| **Description** | The platform produces incorrect PAYGW withholding, GST, FBT, or Super Guarantee calculations, leading to incorrect BAS lodgement and potential ATO penalties for clients |
| **Threat Agent** | Software bug, outdated coefficient tables |
| **Likelihood** | Low |
| **Impact** | Critical |
| **Inherent Risk** | High |
| **Existing Controls** | 381 coefficient tests against ATO-published NAT 1004 tables; determinism tests (100-run consistency); boundary tests at exact thresholds; Medicare Levy phase-in calculations verified; FBT gross-up rates (Type 1: 2.0802, Type 2: 1.8868) verified |
| **Residual Risk** | Medium |
| **Residual Justification** | New financial year coefficient tables require manual update; delay in updating could produce incorrect calculations for the new period |
| **Treatment** | Monitor: Annual coefficient table update process documented in operations runbook; automated notification 30 days before financial year end |
| **Owner** | Engineering Team |
| **Target Date** | Ongoing (annual review) |

#### R-010: BAS Lodgement Error

| Attribute | Value |
|-----------|-------|
| **ID** | R-010 |
| **Category** | Compliance |
| **Description** | A Business Activity Statement is lodged with the ATO containing incorrect field values due to mapping errors between ledger entries and BAS fields |
| **Threat Agent** | Software bug, data entry error |
| **Likelihood** | Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | BAS field mapping with full source entry traceability; reconciliation gate requiring balanced accounts before lodgement; BAS preparation review workflow (PREPARE then LODGE as separate actions with separate RBAC) |
| **Residual Risk** | Medium |
| **Residual Justification** | ATO API integration not yet live; lodgement is currently manual or via export. Live API integration adds additional failure modes |
| **Treatment** | Mitigate: Implement BAS validation checksums against ATO field specifications; add pre-lodgement comparison report |
| **Owner** | Engineering Team |
| **Target Date** | 2026-Q3 |

#### R-015: Regulatory Non-Compliance

| Attribute | Value |
|-----------|-------|
| **ID** | R-015 |
| **Category** | Regulatory |
| **Description** | Changes to Australian tax law, ATO requirements, or privacy legislation render the platform non-compliant |
| **Threat Agent** | Regulatory change |
| **Likelihood** | Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | Statutory references documented throughout codebase; 5-year data retention policy; tax calculation compliance verified against ATO publications; annual review process |
| **Residual Risk** | Medium |
| **Residual Justification** | No formal compliance audit completed by external party; reliance on internal monitoring of regulatory changes |
| **Treatment** | Monitor: Subscribe to ATO digital service provider updates; engage compliance consultant for annual review |
| **Owner** | Compliance Team |
| **Target Date** | Ongoing (annual review) |

### 4.4 Operational Risks

#### R-008: Service Unavailability

| Attribute | Value |
|-----------|-------|
| **ID** | R-008 |
| **Category** | Operational |
| **Description** | The platform becomes unavailable during a critical period (e.g., BAS lodgement deadline), preventing clients from preparing or lodging statements |
| **Threat Agent** | Infrastructure failure, deployment error, DDoS |
| **Likelihood** | Medium |
| **Impact** | Medium |
| **Inherent Risk** | Medium |
| **Existing Controls** | ECS Fargate with auto-restart on task failure; Multi-AZ RDS for database availability; health check endpoints (`/health`, `/health/ready`) for load balancer routing; structured logging for rapid diagnosis |
| **Residual Risk** | Medium |
| **Residual Justification** | Single-region deployment (ap-southeast-2); region-wide AWS outage would cause complete unavailability |
| **Treatment** | Mitigate: Planned multi-region deployment with Route 53 failover; implement SLA monitoring with automated alerting |
| **Owner** | Infrastructure Team |
| **Target Date** | 2026-Q4 |

#### R-014: Backup Failure

| Attribute | Value |
|-----------|-------|
| **ID** | R-014 |
| **Category** | Operational |
| **Description** | Database backups fail silently or restoration from backup fails, resulting in data loss during a recovery scenario |
| **Threat Agent** | Infrastructure misconfiguration, AWS service degradation |
| **Likelihood** | Low |
| **Impact** | High |
| **Inherent Risk** | Medium |
| **Existing Controls** | RDS automated backups with 35-day retention; point-in-time recovery (PITR) enabled; backup completion logged by AWS CloudWatch |
| **Residual Risk** | Medium |
| **Residual Justification** | Recovery testing is not automated; no regular restore-from-backup drill |
| **Treatment** | Mitigate: Implement quarterly automated backup restoration test to isolated environment; verify data integrity post-restore |
| **Owner** | Infrastructure Team |
| **Target Date** | 2026-Q3 |

---

## 5. Risk Heat Map

### 5.1 Inherent Risk Heat Map (Before Controls)

The following table shows the distribution of risks by Likelihood and Impact before mitigating controls are applied.

```
                        I M P A C T
                 Negligible  Low    Medium   High    Critical
            +----------+--------+--------+--------+----------+
 Very High  |          |        |        |        |          |
            +----------+--------+--------+--------+----------+
 High       |          |        |        |        |          |
            +----------+--------+--------+--------+----------+
 Medium     |          |        | R-011  | R-008  |          |
            |          |        | R-012  | R-014  |          |
            |          |        | R-013  |        |          |
            +----------+--------+--------+--------+----------+
 Low        |          |        |        | R-009  | R-001    |
            |          |        |        | R-010  | R-002    |
            |          |        |        | R-015  | R-003    |
            |          |        |        |        | R-004    |
            +----------+--------+--------+--------+----------+
 Very Low   |          |        |        | R-006  | R-005    |
            |          |        |        | R-007  |          |
            +----------+--------+--------+--------+----------+
```

### 5.2 Residual Risk Heat Map (After Controls)

The following table shows the distribution of risks after mitigating controls are applied.

```
                        I M P A C T
                 Negligible  Low    Medium   High    Critical
            +----------+--------+--------+--------+----------+
 Very High  |          |        |        |        |          |
            +----------+--------+--------+--------+----------+
 High       |          |        |        |        |          |
            +----------+--------+--------+--------+----------+
 Medium     |          |        | R-012  |        |          |
            |          |        | R-013  |        |          |
            +----------+--------+--------+--------+----------+
 Low        |          |        | R-009  | R-004  | R-001    |
            |          |        | R-011  | R-008  | R-002    |
            |          |        |        | R-010  | R-003    |
            |          |        |        | R-014  |          |
            |          |        |        | R-015  |          |
            +----------+--------+--------+--------+----------+
 Very Low   |          |        | R-005  | R-006  |          |
            |          |        |        | R-007  |          |
            +----------+--------+--------+--------+----------+
```

### 5.3 Risk Movement Summary

| Risk ID | Inherent Score | Residual Score | Movement |
|---------|---------------|----------------|----------|
| R-001 | High | Medium | Reduced by 1 level |
| R-002 | High | Medium | Reduced by 1 level |
| R-003 | High | Medium | Reduced by 1 level |
| R-004 | High | Medium | Reduced by 1 level |
| R-005 | Medium | Low | Reduced by 1 level |
| R-006 | Medium | Low | Reduced by 1 level |
| R-007 | Medium | Low | Reduced by 1 level |
| R-008 | Medium | Medium | Unchanged (controls reduce likelihood, not impact) |
| R-009 | Medium | Low | Reduced by 1 level |
| R-010 | Medium | Medium | Unchanged (ATO API integration pending) |
| R-011 | Medium | Low | Reduced by 1 level |
| R-012 | Medium | Medium | Unchanged (process control, not technical) |
| R-013 | Medium | Medium | Unchanged (inherent to dependency model) |
| R-014 | Medium | Medium | Unchanged (testing not automated) |
| R-015 | Medium | Medium | Unchanged (regulatory monitoring ongoing) |

---

## 6. Risk Treatment Plan

### 6.1 Treatment Strategy Summary

| Strategy | Risk IDs | Description |
|----------|----------|-------------|
| **Accept** | R-011 | Risk accepted as residual level is Low and user retry is acceptable UX |
| **Mitigate** | R-001, R-002, R-003, R-005, R-006, R-007, R-008, R-010, R-012, R-014 | Technical or process controls to reduce risk |
| **Transfer** | R-013 | Partially transferred to dependency vendors via their security practices |
| **Monitor** | R-004, R-009, R-015 | Ongoing monitoring with periodic review |

### 6.2 Mitigation Actions

| Action ID | Risk ID | Action | Priority | Owner | Target | Status |
|-----------|---------|--------|----------|-------|--------|--------|
| MA-001 | R-001 | Implement PostgreSQL Row Level Security (RLS) policies | High | Engineering | 2026-Q2 | Planned |
| MA-002 | R-002 | Implement automated JWT secret rotation with dual-key overlap | High | Engineering | 2026-Q2 | Planned |
| MA-003 | R-003 | Implement MFA (TOTP + WebAuthn) for elevated operations | High | Engineering | 2026-Q2 | Planned |
| MA-004 | R-005 | Add PostgreSQL trigger to enforce ledger immutability at database level | Medium | Engineering | 2026-Q2 | Planned |
| MA-005 | R-006 | Implement automated daily hash chain verification with alerting | Medium | Engineering | 2026-Q3 | Planned |
| MA-006 | R-007 | Implement Ed25519 signing key rotation with key ID tracking | Medium | Engineering | 2026-Q3 | Planned |
| MA-007 | R-008 | Deploy multi-region architecture with Route 53 failover | Medium | Infrastructure | 2026-Q4 | Planned |
| MA-008 | R-010 | Implement BAS validation checksums and pre-lodgement comparison | Medium | Engineering | 2026-Q3 | Planned |
| MA-009 | R-012 | Implement dual-approval for FULL agent access grants | Low | Product | 2026-Q3 | Planned |
| MA-010 | R-014 | Implement quarterly automated backup restoration tests | Medium | Infrastructure | 2026-Q3 | Planned |

### 6.3 Mitigation Timeline

```
2026-Q1 (Current)        2026-Q2              2026-Q3              2026-Q4
   |                        |                    |                    |
   |-- Risk Assessment      |                    |                    |
   |   (this document)      |                    |                    |
   |                        |-- MA-001 (RLS)     |                    |
   |                        |-- MA-002 (JWT rot) |                    |
   |                        |-- MA-003 (MFA)     |                    |
   |                        |-- MA-004 (DB imm.) |                    |
   |                        |                    |-- MA-005 (Hash)    |
   |                        |                    |-- MA-006 (Key rot) |
   |                        |                    |-- MA-008 (BAS val) |
   |                        |                    |-- MA-009 (Agent)   |
   |                        |                    |-- MA-010 (Backup)  |
   |                        |                    |                    |-- MA-007 (Multi-region)
```

---

## 7. Risk Appetite Statement

ClearCompliance operates with the following risk appetite:

| Category | Appetite | Rationale |
|----------|----------|-----------|
| Security | Very Low | Financial data requires the highest level of protection; any security breach could result in regulatory action and loss of trust |
| Data Integrity | Very Low | Tax calculations and audit trails must be accurate and immutable; errors directly impact client obligations to the ATO |
| Compliance | Very Low | Platform operates under ATO regulatory oversight; non-compliance risks penalties for clients and loss of DSP status |
| Operational | Low | Service availability is important but not life-critical; short outages outside lodgement deadlines are tolerable |
| Regulatory | Very Low | Must maintain compliance with all applicable legislation; proactive monitoring of regulatory changes required |

---

## 8. Review Schedule

### 8.1 Periodic Reviews

| Review Type | Frequency | Next Review | Participants |
|-------------|-----------|-------------|-------------|
| Full risk assessment | Quarterly | 2026-05-13 | Engineering, Security, Compliance |
| Risk register update | Monthly | 2026-03-13 | Engineering Lead |
| Mitigation progress | Fortnightly | 2026-02-27 | Engineering Team |
| Regulatory monitoring | Monthly | 2026-03-13 | Compliance Team |

### 8.2 Trigger-Based Reviews

A review of this risk assessment must be triggered by any of the following events:

| Trigger | Description | Response Time |
|---------|------------|---------------|
| Security incident | Any confirmed security breach or near-miss | Within 24 hours |
| Regulatory change | New or amended ATO, APRA, or OAIC requirements | Within 5 business days |
| Major release | Release with new features affecting security or compliance | Before release |
| Infrastructure change | Change to hosting, networking, or data storage architecture | Before implementation |
| Dependency vulnerability | Critical or High CVE in a direct dependency | Within 48 hours |
| Customer data exposure | Any confirmed or suspected data leak | Within 4 hours |

---

## 9. Escalation Procedures

### 9.1 Risk Escalation Matrix

| Residual Risk Level | Escalation Path | Response Time | Authority |
|--------------------|-----------------|---------------|-----------|
| Very High | Immediate: CTO and CEO notification; all hands incident response | 1 hour | CEO |
| High | Same day: Engineering Lead and Security Lead notification | 4 hours | CTO |
| Medium | Within sprint: Add to sprint backlog with mitigation plan | 5 business days | Engineering Lead |
| Low | Next quarter: Include in quarterly review and roadmap | Next quarterly review | Team Lead |
| Very Low | Monitor: Record in risk register, review at next assessment | Next assessment | Risk Owner |

### 9.2 Escalation Contacts

| Role | Responsibility | Escalation Trigger |
|------|---------------|-------------------|
| Engineering Lead | Technical risk mitigation, implementation prioritisation | Any new Medium+ risk |
| Security Lead | Security risk assessment, incident coordination | Any security risk change |
| Compliance Officer | Regulatory risk assessment, external audit liaison | Any compliance or regulatory risk change |
| CTO | Architecture decisions, resource allocation | Any High+ risk |
| CEO | Business risk acceptance, regulatory communication | Any Very High risk |

---

## 10. Assumptions and Limitations

### 10.1 Assumptions

| ID | Assumption | Impact if Invalid |
|----|-----------|-------------------|
| A-001 | AWS infrastructure operates with advertised SLA (99.99% for ECS, 99.95% for RDS Multi-AZ) | R-008 likelihood increases |
| A-002 | Dependabot advisories reflect known vulnerabilities within 48 hours of disclosure | R-013 residual risk increases |
| A-003 | ATO coefficient tables are published before the start of each financial year | R-004 residual risk increases |
| A-004 | PostgreSQL cryptographic functions operate correctly per documented specification | R-007 residual risk increases |
| A-005 | JWT libraries (jsonwebtoken) correctly implement RFC 7519 | R-002, R-003 residual risk increases |

### 10.2 Limitations

| ID | Limitation | Mitigation |
|----|-----------|------------|
| L-001 | This assessment is based on internal analysis only; no external validation | External penetration test planned for 2026-Q2 |
| L-002 | Likelihood ratings are based on professional judgement, not actuarial data | Conservative ratings applied where uncertain |
| L-003 | Risk scores do not account for correlated failures (e.g., AWS region outage + backup failure) | Worst-case scenarios considered in treatment plans |
| L-004 | Assessment does not cover risks arising from future features not yet designed | Trigger-based review for major releases |

---

## 11. Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.10.0 | 2026-02-13 | ClearCompliance Engineering | Initial risk assessment for v1.10.0 |

## 12. References

| Document | ID | Relationship |
|----------|----|-------------|
| Audit Report | QA-AR-001 | Provides test evidence and residual risk identification |
| Certification Status | QA-CS-001 | Maps risks to certification framework requirements |
| Threat Model | -- | STRIDE-based threat analysis informing risk identification |
| Incident Response Plan | -- | Defines response procedures for realised risks |
| ISO 31000:2018 | -- | Risk management methodology standard |

---

## Appendix A: Risk Register Summary Table

| ID | Risk | Category | Likelihood | Impact | Inherent | Residual | Treatment |
|----|------|----------|------------|--------|----------|----------|-----------|
| R-001 | Cross-tenant data exposure | Security | Low | Critical | High | Medium | Mitigate |
| R-002 | JWT secret compromise | Security | Low | Critical | High | Medium | Mitigate |
| R-003 | Authentication bypass | Security | Low | Critical | High | Medium | Mitigate |
| R-004 | Incorrect tax calculation | Compliance | Low | Critical | High | Medium | Monitor |
| R-005 | Ledger data corruption | Data Integrity | Very Low | Critical | Medium | Low | Mitigate |
| R-006 | Audit trail gap | Data Integrity | Very Low | High | Medium | Low | Mitigate |
| R-007 | Evidence pack tampering | Data Integrity | Very Low | High | Medium | Low | Mitigate |
| R-008 | Service unavailability | Operational | Medium | Medium | Medium | Medium | Mitigate |
| R-009 | Privilege escalation | Security | Low | High | Medium | Low | Monitor |
| R-010 | BAS lodgement error | Compliance | Low | High | Medium | Medium | Mitigate |
| R-011 | Concurrent modification | Data Integrity | Medium | Medium | Medium | Low | Accept |
| R-012 | Agent access abuse | Security | Medium | Medium | Medium | Medium | Mitigate |
| R-013 | Dependency vulnerability | Security | Medium | Medium | Medium | Medium | Transfer |
| R-014 | Backup failure | Operational | Low | High | Medium | Medium | Mitigate |
| R-015 | Regulatory non-compliance | Regulatory | Low | High | Medium | Medium | Monitor |

## Appendix B: Glossary

| Term | Definition |
|------|-----------|
| ASD | Australian Signals Directorate |
| ATO | Australian Taxation Office |
| BAS | Business Activity Statement |
| CVE | Common Vulnerabilities and Exposures |
| DSP | Digital Service Provider |
| E8 | ASD Essential Eight mitigation strategies |
| FBT | Fringe Benefits Tax |
| GST | Goods and Services Tax |
| JWT | JSON Web Token (RFC 7519) |
| MFA | Multi-Factor Authentication |
| OAIC | Office of the Australian Information Commissioner |
| PAYGW | Pay As You Go Withholding |
| PITR | Point-in-Time Recovery |
| RBAC | Role-Based Access Control |
| RLS | Row Level Security (PostgreSQL) |
| RPO | Recovery Point Objective |
| RTO | Recovery Time Objective |
| SLA | Service Level Agreement |
| STRIDE | Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege |
| TOTP | Time-based One-Time Password (RFC 6238) |
| TSC | Trust Service Criteria (AICPA) |
| WebAuthn | Web Authentication (FIDO2) |
