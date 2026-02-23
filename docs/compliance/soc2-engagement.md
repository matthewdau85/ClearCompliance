# SOC 2 Type II Engagement Plan

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** Content verified

**Standard:** AICPA Trust Services Criteria (TSC)
**GitHub Issue:** #71
**Status:** Not Started

---

## Trust Services Criteria Coverage

| Category | Criteria | System Relevance | Evidence Available |
|----------|---------|-----------------|-------------------|
| **Security** (CC) | CC1-CC9 | Core — authentication, authorisation, encryption | Auth middleware, rate limiting, tenant isolation |
| **Availability** (A) | A1 | Infrastructure uptime, DR capability | AWS architecture, health checks, monitoring |
| **Processing Integrity** (PI) | PI1 | Financial calculation accuracy | Tax engine tests, golden fixtures, ledger invariants |
| **Confidentiality** (C) | C1 | Data classification and protection | Encryption, RBAC, credential storage |
| **Privacy** (P) | P1-P8 | PII handling per APPs | Privacy policy, data handling, consent |

---

## Auditor Selection Criteria

- [ ] Licensed CPA firm with SOC 2 experience
- [ ] Experience with SaaS / cloud-native platforms
- [ ] Understanding of Australian regulatory context (ATO, Privacy Act)
- [ ] Ability to conduct remote assessment
- [ ] Reasonable timeline (3-6 months for Type II observation period)
- [ ] References from comparable engagements

---

## Pre-Audit Evidence Checklist

### Governance
- [ ] Information security policy
- [ ] Risk assessment (current)
- [ ] Incident response plan
- [ ] Change management process
- [ ] Access control policy
- [ ] Vendor management policy

### Technical Controls
- [ ] Authentication mechanisms documented
- [ ] Encryption standards (at rest and in transit)
- [ ] Network architecture diagram
- [ ] Vulnerability management process
- [ ] Penetration test results
- [ ] Security monitoring and alerting

### Operations
- [ ] Backup and recovery procedures
- [ ] DR test results
- [ ] Availability monitoring data (uptime reports)
- [ ] Change management records
- [ ] Incident response records

### Data Integrity
- [ ] Tax calculation verification (golden fixtures)
- [ ] Audit log integrity verification (hash chain)
- [ ] Ledger balance reconciliation reports
- [ ] Input validation documentation

---

## Timeline Template

| Phase | Duration | Activities |
|-------|----------|-----------|
| Planning | 2-4 weeks | Scope definition, auditor selection, gap remediation |
| Type II Observation | 6-12 months | Continuous control operation and evidence collection |
| Fieldwork | 4-6 weeks | Auditor testing and interviews |
| Reporting | 2-4 weeks | Draft review, management response, final report |

---

## Related Documents

- [SOC 2 TSC Mapping](soc2-tsc-mapping.md)
- [ISO 27001 SoA](iso27001-soa.md)
- [Risk Assessment](../assurance/risk-assessment.md)
