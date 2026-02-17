# Supplier Security Assessment Framework

**Standard:** ISO 27001 A.15 (Supplier Relationships)
**GitHub Issue:** #70
**Review Frequency:** Annual + on new supplier onboarding

---

## Current Supplier Inventory

| Supplier | Service | Data Access | Risk Tier | Last Assessed | Status |
|----------|---------|-------------|-----------|---------------|--------|
| AWS | Cloud infrastructure (ECS, RDS, S3) | All application data | Critical | TBD | Pending |
| GitHub | Source code hosting, CI/CD | Source code, secrets (encrypted) | High | TBD | Pending |
| Xero | Accounting integration | Financial transactions (OAuth2) | High | TBD | Pending |
| Basiq | Open Banking data aggregation | Bank transactions | High | TBD | Pending |
| Anthropic | AI features (Claude API) | Compliance queries (no PII) | Medium | TBD | Pending |
| KeyPay | Payroll integration | Pay run data (API key) | High | TBD | Pending |
| Employment Hero | Payroll integration | Payroll data (OAuth2) | High | TBD | Pending |
| Monoova/Zepto | PayTo payments | Payment instructions | Critical | TBD | Pending |

---

## Risk Tier Definitions

| Tier | Criteria | Assessment Depth | Frequency |
|------|----------|-----------------|-----------|
| **Critical** | Processes/stores financial data or payments | Full questionnaire + SOC 2/ISO 27001 review | Annual |
| **High** | Accesses sensitive business data | Questionnaire + certification review | Annual |
| **Medium** | Limited data access, non-financial | Questionnaire only | Biennial |
| **Low** | No data access (tooling only) | Self-declaration | On onboarding |

---

## Supplier Assessment Questionnaire

### Section 1: Organisation & Governance
- [ ] Does the supplier have a documented information security policy?
- [ ] Is there a designated security officer or team?
- [ ] Does the supplier hold ISO 27001, SOC 2, or equivalent certification?
- [ ] What is the supplier's incident response process?

### Section 2: Data Protection
- [ ] Where is data stored geographically?
- [ ] Is data encrypted at rest and in transit?
- [ ] What is the data retention policy?
- [ ] How is data disposed of at contract end?
- [ ] Does the supplier use sub-processors? If so, who?

### Section 3: Access Controls
- [ ] How is access to our data controlled?
- [ ] Is multi-factor authentication enforced?
- [ ] What is the access review frequency?
- [ ] How are privileged accounts managed?

### Section 4: Business Continuity
- [ ] What are the supplier's RTO/RPO commitments?
- [ ] When was the last DR test conducted?
- [ ] What is the SLA for service availability?
- [ ] What happens to our data if the supplier ceases operations?

### Section 5: Compliance
- [ ] Does the supplier comply with the Australian Privacy Act 1988?
- [ ] Has the supplier had any data breaches in the past 3 years?
- [ ] Does the supplier undergo regular penetration testing?
- [ ] Can the supplier provide a recent pentest summary?

---

## Assessment Record

| Supplier | Assessor | Date | Risk Rating | Issues | Next Review |
|----------|----------|------|-------------|--------|-------------|
| | | | | | |

---

## Related Documents

- [Security Architecture](security-architecture.md)
- [Access Policy](access-policy.md)
- [Risk Assessment](../assurance/risk-assessment.md)
