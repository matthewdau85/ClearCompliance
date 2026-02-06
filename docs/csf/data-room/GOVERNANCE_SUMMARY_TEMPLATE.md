# Governance Summary — Data Room Document

**Company:** ClearCompliance Pty Ltd
**Prepared:** 2026-02-07
**Status:** DRAFT — Requires legal review

---

## 1. Corporate Governance Framework

### 1.1 Board of Directors

| Name | Role | Appointed | Independent? |
|------|------|-----------|-------------|
| [NEED] | [NEED: Managing Director / Chair] | [NEED] | [NEED] |

[NEED: Board meeting frequency and quorum requirements]

### 1.2 Company Secretary

| Name | Appointed |
|------|-----------|
| [NEED] | [NEED] |

### 1.3 Constitution

[NEED: Date of adoption and any amendments. Key provisions regarding director powers, share issuance, and shareholder meetings.]

---

## 2. Information Security Governance

The company has established a comprehensive information security governance framework documented in 30 published governance documents. Key policies:

### 2.1 Core Policies

| Policy | Reference | Owner | Review Cycle |
|--------|-----------|-------|-------------|
| Information Security Policy | ISP-001 | CISO | Annual |
| Risk Management Framework | RMF-001 | Executive Leadership | Quarterly |
| Secure SDLC Policy | SDLC-001 | Engineering Lead | Annual |
| Data Retention & Destruction | DRP-001 | Privacy Officer | Annual |
| Privacy Policy | PP-001 | Privacy Officer | Annual |
| Vendor Management Policy | VMP-001 | Operations Lead | Annual |
| Incident Response Plan | IRP-001 | CISO | Annual + post-incident |
| Business Continuity Plan | BCP-001 | Operations Lead | Annual |
| Access Control Policy | ACP-001 | CISO | Annual |
| Encryption & Key Management | EKM-001 | Engineering Lead | Annual |

### 2.2 Named Governance Roles

| Role | Named Individual | Responsibility |
|------|-----------------|----------------|
| Chief Information Security Officer (CISO) | [NEED] | Security policy ownership, risk management oversight |
| Engineering Lead | [NEED] | Data integrity, access controls, secure development |
| Operations Lead | [NEED] | Infrastructure, secrets management, incident response |
| Privacy Officer | [NEED] | Privacy policy, data subject requests, breach notification |
| Executive Leadership | [NEED] | Policy approval, risk acceptance, strategic direction |

---

## 3. Compliance Posture

### 3.1 ATO DSP Operational Security Framework

| Domain | Status | Notes |
|--------|--------|-------|
| 1. Governance | Compliant | ISP-001 published |
| 2. Information Security | Compliant | Full policy framework |
| 3. Access Management | Compliant | RBAC with 5 roles, 80+ permissions |
| 4. Software Development | Compliant | SDLC-001, 6-phase security gates |
| 5. IT Operations | Partially Compliant | IaC complete, CI/CD in place |
| 6. IT Asset Management | Partially Compliant | Dependency tracking implemented |
| 7. Cryptography | Compliant | AES-256-GCM, ED25519, SHA-256 |
| 8. Network Security | Partially Compliant | VPC architecture designed |
| 9. Physical Security | Compliant | Cloud-only, AWS shared responsibility |
| 10. Personnel Security | Partially Compliant | Policies drafted |
| 11. Incident Management | Compliant | P1-P4 classification, response procedures |
| 12. Business Continuity | Partially Compliant | BCP drafted, DR testing pending |

**Summary:** 7 of 12 domains Compliant, 5 Partially Compliant

### 3.2 ISO/IEC 27001:2022 Alignment

- 98% of Annex A controls implemented or documented
- Formal certification not yet obtained
- Certification is a funded milestone (maximum raise scenario)

### 3.3 SOC 2 Type II Alignment

- 95% of Trust Services Criteria demonstrated
- Formal audit not yet conducted
- SOC 2 Type II audit is a funded milestone (maximum raise scenario)

### 3.4 OWASP ASVS Level 2

- 92% coverage of Application Security Verification Standard
- 7 security scanners in CI/CD pipeline

---

## 4. Risk Management

### 4.1 Risk Framework

The company operates a risk management framework (RMF-001) with:
- Quarterly risk reviews
- Risk register maintained and updated
- Risk acceptance decisions documented by Executive Leadership
- Risk ratings: Critical / High / Medium / Low

### 4.2 Key Risk Categories

| Category | Governance Owner |
|----------|-----------------|
| Technology risk | Engineering Lead |
| Security risk | CISO |
| Privacy risk | Privacy Officer |
| Operational risk | Operations Lead |
| Regulatory risk | Executive Leadership |
| Business risk | Executive Leadership |

---

## 5. Technical Controls Summary

### 5.1 Security Architecture

| Control | Implementation |
|---------|---------------|
| Encryption at rest | AES-256-GCM with random IV per operation |
| Digital signatures | ED25519 for evidence packs |
| Hash chains | SHA-256 append-only ledger integrity |
| Access control | Role-Based (ADMIN, MANAGER, PREPARER, REVIEWER, VIEWER) |
| Tenant isolation | Database-level isolation across 16 data models |
| Immutability | Middleware-enforced append-only ledger and audit log |
| Period locking | Reconciliation-gated, tamper-evident period management |
| Audit trail | Comprehensive audit logging of all state changes |

### 5.2 Development Practices

| Practice | Status |
|----------|--------|
| Automated testing | 805+ tests (438 api-gateway, 245 shared, 59 plugins, 63 webapp) |
| CI/CD pipeline | GitHub Actions with security scanning |
| Code review | [NEED: Code review policy and requirements] |
| Dependency scanning | Automated in CI pipeline |
| Secret management | [NEED: Production secret management approach] |
| Infrastructure as Code | Terraform with 8 modules, 3 environments |

---

## 6. Data Governance

### 6.1 Data Classification

| Classification | Examples | Handling |
|---------------|----------|----------|
| Confidential | Payroll data, TFN-related calculations, financial records | Encrypted at rest, tenant-isolated, access-controlled |
| Internal | Audit logs, system configuration, governance documents | Access-controlled, logged |
| Public | Marketing materials, published policies | Standard handling |

### 6.2 Data Retention

Per Data Retention & Destruction Policy (DRP-001):
- Tax records: 7-year minimum retention
- Audit logs: 7-year minimum retention
- Evidence packs: 7-year minimum retention
- User data: Retained while account active + regulatory minimum

### 6.3 Privacy

- Privacy Policy (PP-001) aligned to Australian Privacy Principles (APPs)
- Data subject access and deletion rights procedures documented
- Privacy impact assessment process in place
- Breach notification procedures aligned to Notifiable Data Breaches scheme

---

## Facts Needed

| # | Fact Required | Section |
|---|--------------|---------|
| 1 | Board members (names, roles, appointment dates) | 1.1 |
| 2 | Company secretary name and appointment date | 1.2 |
| 3 | Constitution adoption date and key provisions | 1.3 |
| 4 | Named individuals for governance roles | 2.2 |
| 5 | Code review policy details | 5.2 |
| 6 | Production secret management approach | 5.2 |

---

*This governance summary is prepared from repository governance documents and compliance audit findings. All [NEED] placeholders must be completed before publication. Requires board review.*
