# Risk Management Framework

**Document ID:** RMF-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This Risk Management Framework (RMF) establishes the methodology for identifying, assessing, treating, and monitoring information security risks within ClearCompliance. It supports the Information Security Policy (ISP-001) and ensures systematic risk management aligned with:
- ISO 31000:2018 Risk Management
- ISO/IEC 27005:2022 Information Security Risk Management
- ATO DSP Operational Security Framework (D1: Governance)
- NIST 800-53 RA (Risk Assessment) family

## 2. Scope

This framework applies to all information security risks affecting:
- The ClearCompliance APGMS platform and supporting infrastructure
- Personal and financial data processed by the platform
- Third-party services and integrations
- Personnel and operational processes

## 3. Risk Appetite Statement

ClearCompliance adopts a **conservative risk appetite** for information security, consistent with our role as a Digital Service Provider handling sensitive tax and payroll data.

| Risk Category | Appetite | Rationale |
|---------------|----------|-----------|
| **Data confidentiality** | Very Low | Payroll/tax data breach would undermine trust and regulatory standing |
| **Data integrity** | Very Low | Calcs and evidence must be deterministic/tamper-evident; errors have regulatory consequences |
| **Service availability** | Low | Must be available for BAS deadlines; outages tolerable outside filing windows |
| **Regulatory compliance** | Very Low | DSP registration depends on demonstrated compliance |
| **Reputational** | Low | Early-stage: any incident would disproportionately damage positioning |
| **Operational** | Moderate | Inefficiencies tolerable while scaling; security over convenience |

**Residual risk tolerance:** No risk rated Critical or High may remain untreated without explicit executive acceptance documented in the risk register.

## 4. Risk Management Methodology

### 4.1 Risk Identification

Risks are identified through:
1. **Threat modelling** — Baseline threat model (`docs/security/threat-model.md`) and APGMS-specific model (`docs/security/threat-model.md`)
2. **Vulnerability assessment** — CI/CD security pipeline (CodeQL, Snyk, Gitleaks, TruffleHog, Trivy, Grype)
3. **Compliance gap analysis** — Documentation Compliance Audit, DSP OSF Mapping
4. **Incident review** — Post-incident learnings and near-miss analysis
5. **External intelligence** — ATO advisories, ACSC alerts, CVE monitoring
6. **Audit findings** — Internal and external audit outputs

### 4.2 Risk Assessment

#### Likelihood Scale

| Level | Rating | Description |
|-------|--------|-------------|
| 1 | Rare | < 5% probability in 12 months; requires exceptional circumstances |
| 2 | Unlikely | 5-20% probability; possible but not expected |
| 3 | Possible | 20-50% probability; could occur under normal conditions |
| 4 | Likely | 50-80% probability; expected to occur in the foreseeable future |
| 5 | Almost Certain | > 80% probability; expected to occur frequently |

#### Impact Scale

| Level | Rating | Description |
|-------|--------|-------------|
| 1 | Negligible | No regulatory impact; minor inconvenience; < $5K financial impact |
| 2 | Minor | Minor compliance finding; limited data exposure (< 10 records); $5-25K impact |
| 3 | Moderate | Reportable incident; partial service disruption; $25-100K impact |
| 4 | Major | Significant breach; DSP status at risk; extended outage; $100K-500K impact |
| 5 | Severe | Systemic breach; DSP deregistration; legal action; > $500K impact |

#### Risk Matrix

**Impact levels: Negligible (1) to Severe (5)**

| Likelihood | Negligible (1) | Minor (2) | Moderate (3) |
|------------|---------------|-----------|--------------|
| **Almost Certain (5)** | Medium | High | High |
| **Likely (4)** | Low | Medium | High |
| **Possible (3)** | Low | Medium | Medium |
| **Unlikely (2)** | Low | Low | Medium |
| **Rare (1)** | Low | Low | Low |

| Likelihood | Major (4) | Severe (5) |
|------------|-----------|------------|
| **Almost Certain (5)** | Critical | Critical |
| **Likely (4)** | High | Critical |
| **Possible (3)** | High | High |
| **Unlikely (2)** | Medium | High |
| **Rare (1)** | Medium | Medium |

#### Risk Ratings

| Rating | Response Requirement |
|--------|---------------------|
| **Critical** | Immediate treatment required; escalate to executive; accept only with CEO sign-off |
| **High** | Treatment within 30 days; CISO approval to accept residual risk |
| **Medium** | Treatment within 90 days; documented in risk register |
| **Low** | Accept and monitor; review at next quarterly cycle |

### 4.3 Risk Treatment

| Strategy | When Applied |
|----------|-------------|
| **Mitigate** | Implement controls to reduce likelihood or impact (preferred) |
| **Transfer** | Transfer risk via insurance, contractual terms, or outsourcing |
| **Avoid** | Eliminate the activity or condition creating the risk |
| **Accept** | Accept residual risk with documented justification and approval |

### 4.4 Risk Monitoring

- **Quarterly review** of the full risk register by CISO
- **Continuous monitoring** via CI/CD security scanners and Dependabot alerts
- **Incident-triggered review** — risk register updated after any P1/P2 incident
- **Annual reassessment** — full risk identification cycle repeated

---

## 5. Risk Register

### R-001: Unauthorised Access to Payroll Data

| Field | Value |
|-------|-------|
| **Description** | Unauthorised access to client payroll data via auth bypass, privilege escalation, or tenant isolation failure |
| **Category** | Data Confidentiality |
| **Inherent Likelihood** | 3 (Possible) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **High** |
| **Controls** | RBAC (6 roles); Prisma tenant isolation (45 models); server-side org scoping; cross-tenant 404; rate limiting |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 5 (Severe) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-002: Evidence Pack Tampering

| Field | Value |
|-------|-------|
| **Description** | An attacker or insider modifies evidence packs or audit logs, undermining compliance integrity and regulatory trust |
| **Category** | Data Integrity |
| **Inherent Likelihood** | 3 (Possible) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **High** |
| **Controls** | Hash-chained audit (SHA-256); ED25519 signatures; Prisma blocks update/delete on AuditLog + LedgerEntry; verification CLI |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 5 (Severe) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-003: Connector Credential Exposure

| Field | Value |
|-------|-------|
| **Description** | API keys or passwords for external systems (Xero, MYOB, STP) leaked via code, logs, DB, or insider action |
| **Category** | Data Confidentiality |
| **Inherent Likelihood** | 3 (Possible) |
| **Inherent Impact** | 4 (Major) |
| **Inherent Risk** | **High** |
| **Controls** | AES-256-GCM at rest with key versioning; env var key mgmt; Gitleaks + TruffleHog; secrets never logged; ops audited |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 4 (Major) |
| **Residual Risk** | **Medium** |
| **Owner** | Operations Lead |
| **Review Date** | 2026-05-06 |

### R-004: Tenant Data Leakage

| Field | Value |
|-------|-------|
| **Description** | A user from Organisation A gains access to Organisation B's data through a tenant isolation bypass |
| **Category** | Data Confidentiality |
| **Inherent Likelihood** | 2 (Unlikely) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **High** |
| **Controls** | Prisma auto-injects orgId on 45 models; org ID from auth context only; cross-tenant 404; isolation tests |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 5 (Severe) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-005: Non-Deterministic Tax Calculations

| Field | Value |
|-------|-------|
| **Description** | Tax calcs produce inconsistent results due to float errors, race conditions, or incorrect ATO tables |
| **Category** | Data Integrity |
| **Inherent Likelihood** | 3 (Possible) |
| **Inherent Impact** | 4 (Major) |
| **Inherent Risk** | **High** |
| **Controls** | Integer cents only; deterministic plugin calculators; golden fixtures; TaxFacade; canonical JSON hashing |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 4 (Major) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-006: CI/CD Pipeline Compromise

| Field | Value |
|-------|-------|
| **Description** | Attacker compromises GitHub Actions pipeline to inject malicious code, exfiltrate secrets, or bypass security checks |
| **Category** | Operational |
| **Inherent Likelihood** | 2 (Unlikely) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **High** |
| **Controls** | Branch protection (planned); 6-scanner pipeline; lockfile pinning; Dependabot; conventional commits; PR review |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 4 (Major) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-007: Regulatory Non-Compliance (DSP)

| Field | Value |
|-------|-------|
| **Description** | Fails DSP registration or loses status due to inadequate governance docs, missing policies, or control gaps |
| **Category** | Regulatory Compliance |
| **Inherent Likelihood** | 4 (Likely) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **Critical** |
| **Controls** | Staged remediation (3 stages); DSP OSF Mapping; ISP, PP, RMF, SDLC; 3-audit cycle per stage |
| **Residual Likelihood** | 2 (Unlikely) |
| **Residual Impact** | 5 (Severe) |
| **Residual Risk** | **High** |
| **Treatment** | Complete Stage 2 and Stage 3 documentation to bring all 12 DSP domains to Compliant |
| **Owner** | Compliance Lead |
| **Review Date** | 2026-05-06 |

### R-008: Data Breach Notification Failure

| Field | Value |
|-------|-------|
| **Description** | Fails to detect/assess/report a data breach within required NDB scheme timeframe |
| **Category** | Regulatory Compliance |
| **Inherent Likelihood** | 2 (Unlikely) |
| **Inherent Impact** | 4 (Major) |
| **Inherent Risk** | **Medium** |
| **Controls** | IR Plan with breach assessment; PP with NDB obligations; audit logging; escalation to Legal/Compliance |
| **Residual Likelihood** | 1 (Rare) |
| **Residual Impact** | 4 (Major) |
| **Residual Risk** | **Medium** |
| **Owner** | Privacy Officer |
| **Review Date** | 2026-05-06 |

### R-009: Third-Party Dependency Vulnerability

| Field | Value |
|-------|-------|
| **Description** | A vulnerability in a third-party npm package or Docker base image is exploited before ClearCompliance applies the patch |
| **Category** | Operational |
| **Inherent Likelihood** | 4 (Likely) |
| **Inherent Impact** | 3 (Moderate) |
| **Inherent Risk** | **High** |
| **Controls** | Snyk + Dependabot scanning; Trivy + Grype containers; licence checks; lockfile integrity; distroless images |
| **Residual Likelihood** | 2 (Unlikely) |
| **Residual Impact** | 3 (Moderate) |
| **Residual Risk** | **Medium** |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-05-06 |

### R-010: Mock Authentication in Production

| Field | Value |
|-------|-------|
| **Description** | Header-based auth (X-Organisation-Id, X-User-Id) in production without JWT, allowing identity spoofing |
| **Category** | Data Confidentiality |
| **Inherent Likelihood** | 5 (Almost Certain) |
| **Inherent Impact** | 5 (Severe) |
| **Inherent Risk** | **Critical** |
| **Controls** | Documented as MVP limitation; JWT authentication implemented (v1.3.0+); network-level access controls as interim measure |
| **Residual Likelihood** | 4 (Likely) |
| **Residual Impact** | 5 (Severe) |
| **Residual Risk** | **Critical** |
| **Treatment** | Implement JWT before production. MUST be treated before any production use. Executive acceptance pending. |
| **Owner** | Engineering Lead |
| **Review Date** | 2026-03-06 |

---

## 6. Risk Register Summary

| Risk ID | Risk | Inherent | Residual | Status |
|---------|------|----------|----------|--------|
| R-001 | Unauthorised access to payroll data | High | Medium | Mitigated |
| R-002 | Evidence pack tampering | High | Medium | Mitigated |
| R-003 | Connector credential exposure | High | Medium | Mitigated |
| R-004 | Tenant data leakage | High | Medium | Mitigated |
| R-005 | Non-deterministic tax calculations | High | Medium | Mitigated |
| R-006 | CI/CD pipeline compromise | High | Medium | Mitigated |
| R-007 | Regulatory non-compliance (DSP) | Critical | High | In Treatment |
| R-008 | Data breach notification failure | Medium | Medium | Mitigated |
| R-009 | Third-party dependency vulnerability | High | Medium | Mitigated |
| R-010 | Mock authentication in production | Critical | Critical | **Unacceptable — Must Treat** |

**Critical risks requiring executive attention:**
- R-010: Mock authentication MUST be replaced with JWT before production deployment
- R-007: Documentation remediation programme underway; 3-stage completion plan in progress

## 7. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Security Lead | 2026-02-06 |
| Reviewed | — | Engineering Lead | Pending |
| Approved | — | CEO / Executive | Pending |

**Review Schedule:** Quarterly review of risk register; annual methodology review.

---

*Risk Management Framework v1.0 — ClearCompliance Pty Ltd*
*Document ID: RMF-001*
