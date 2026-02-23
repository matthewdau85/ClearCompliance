# Privacy Impact Assessment — Signoff Checklist

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** Content verified

**Standard:** Privacy Act 1988 (Cth), Australian Privacy Principles (APPs)
**GitHub Issue:** #60
**Status:** Signoff Pending

---

## PIA Summary

ClearCompliance processes the following personal information:
- **User data:** Name, email, hashed password, role assignments
- **Financial data:** Tax calculations, BAS returns, payment records (via PayTo)
- **Business data:** Organisation name, ABN, BSB/account numbers (masked)
- **Audit data:** User actions, IP addresses, timestamps

---

## APP Compliance Checklist

| APP | Principle | Status | Evidence |
|-----|-----------|--------|----------|
| 1 | Open and transparent management | [ ] | Privacy policy published, data handling policy documented |
| 2 | Anonymity and pseudonymity | [ ] | N/A — tax compliance requires identity verification |
| 3 | Collection of solicited personal information | [ ] | Only data necessary for tax compliance collected |
| 4 | Dealing with unsolicited personal information | [ ] | No unsolicited data collection mechanisms |
| 5 | Notification of collection | [ ] | Signup form discloses data usage |
| 6 | Use or disclosure | [ ] | Data used only for stated compliance purposes |
| 7 | Direct marketing | [ ] | No direct marketing from collected data |
| 8 | Cross-border disclosure | [ ] | Data stored in Australian region (ap-southeast-2) |
| 9 | Adoption, use or disclosure of government identifiers | [ ] | ABN stored for tax compliance; TFN never stored |
| 10 | Quality of personal information | [ ] | Input validation on all PII fields |
| 11 | Security of personal information | [ ] | Encryption at rest and in transit, access controls |
| 12 | Access to personal information | [ ] | Users can view their data via the application |
| 13 | Correction of personal information | [ ] | Users can update their profile information |

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation | Residual Risk |
|------|-----------|--------|------------|---------------|
| Data breach (external) | Medium | High | Encryption, rate limiting, pentest | Low |
| Data breach (insider) | Low | High | RBAC, audit logging, least privilege | Low |
| Cross-tenant data leak | Low | Critical | Tenant isolation middleware, AsyncLocalStorage | Very Low |
| Excessive data retention | Medium | Medium | Retention policy, soft delete with purge schedule | Low |
| Third-party data exposure | Low | Medium | Credential encryption, scoped OAuth tokens | Low |

---

## Signoff

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Data Protection Officer | _________________ | ____/____/____ | _________________ |
| CTO | _________________ | ____/____/____ | _________________ |
| Legal Counsel | _________________ | ____/____/____ | _________________ |

---

## Review Schedule

- **Next review:** On significant system changes or annually (whichever is sooner)
- **Trigger events:** New data types collected, new third-party integrations, architecture changes
