# Privacy Impact Assessment — Signoff Checklist

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** Content verified

**Standard:** Privacy Act 1988 (Cth), Australian Privacy Principles (APPs)
**GitHub Issue:** #60
**Status:** Technical Review Complete — Awaiting Human Sign-off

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
| 1 | Open and transparent management | [x] | Privacy policy (PP-001), data handling policy, PIA-001 published |
| 2 | Anonymity and pseudonymity | [x] | N/A — tax compliance requires identity verification |
| 3 | Collection of solicited personal information | [x] | Only data necessary for tax compliance collected; validated in PIA-001 s5 |
| 4 | Dealing with unsolicited personal information | [x] | No unsolicited data collection mechanisms; all data via user-initiated connectors |
| 5 | Notification of collection | [x] | Signup form discloses data usage; PP-001 s3-4 |
| 6 | Use or disclosure | [x] | Data used only for stated compliance purposes; PP-001 s4 |
| 7 | Direct marketing | [x] | No direct marketing from collected data; PP-001 s4 |
| 8 | Cross-border disclosure | [~] | Primary data in ap-southeast-2; **AI features (Claude API) may process data in US** — see DSA-001. Consent notice and Privacy Policy update required. |
| 9 | Adoption, use or disclosure of government identifiers | [x] | ABN stored for tax compliance; TFN never stored (in-memory only for coefficient lookup) |
| 10 | Quality of personal information | [x] | Input validation on all PII fields; Zod schema validation |
| 11 | Security of personal information | [x] | AES-256-GCM encryption at rest, TLS in transit, RBAC, tenant isolation |
| 12 | Access to personal information | [x] | Users can view their data via the application; API data export |
| 13 | Correction of personal information | [x] | Users can update profile; ledger corrections via reversal entries (immutability preserved) |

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

**Who is required:**
- **Data Protection Officer / Privacy Officer** — Reviews data inventory completeness, APP mapping accuracy, and residual risk acceptability. If no formal DPO is appointed, the founder/CEO fulfils this role.
- **CTO / Technical Lead** — Confirms technical controls (encryption, RBAC, tenant isolation, audit logging) adequately mitigate identified privacy risks.
- **Legal Counsel** — Confirms compliance with Privacy Act 1988 (Cth), APP obligations, NDB scheme readiness, and TFN Guidelines 2011. Requires an Australian privacy lawyer (not general commercial counsel). [INPUT REQUIRED: Engage privacy lawyer for review.]

| Role | Name | Date | Signature |
|------|------|------|-----------|
| Data Protection Officer | [INPUT REQUIRED] | ____/____/____ | _________________ |
| CTO | [INPUT REQUIRED] | ____/____/____ | _________________ |
| Legal Counsel | [INPUT REQUIRED] | ____/____/____ | _________________ |

---

## Review Schedule

- **Next review:** On significant system changes or annually (whichever is sooner)
- **Trigger events:** New data types collected, new third-party integrations, architecture changes
