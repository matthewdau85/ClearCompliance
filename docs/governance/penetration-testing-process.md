# Penetration Testing Process

**Document ID:** PTP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Security Lead / CISO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This document defines the scope, methodology, cadence, vendor selection criteria, and remediation process for penetration testing of the ClearCompliance APGMS platform. It supports:
- ATO DSP OSF Domain D7 (System Development) — security testing requirement
- ISO 27001 Annex A.5.35 (Independent Review) and A.8.8 (Vulnerability Management)
- SOC 2 CC4.1 (Monitoring Activities)

## 2. Testing Cadence

| Test Type | Frequency | Trigger |
|-----------|-----------|---------|
| Full external penetration test | Annually | Scheduled |
| Web application security assessment | Annually (combined with external) | Scheduled |
| API security assessment | Annually (combined with external) | Scheduled |
| Targeted retest | After major vulnerability remediation | Event-driven |
| Ad-hoc assessment | As needed | Major feature release, architecture change, security incident |

**First scheduled test:** Target Q2 2026 (aligned with pre-production readiness).

## 3. Scope

### 3.1 In Scope

| Target | Description |
|--------|-------------|
| APGMS API Gateway | All `/v1/*` endpoints; authentication; authorization; rate limiting |
| APGMS Webapp | React application; client-side security; XSS; CSRF |
| Authentication system | Token verification; session management; RBAC bypass |
| Tenant isolation | Cross-tenant access attempts; organisation scoping bypass |
| Data integrity | Evidence pack tampering; audit log manipulation; ledger injection |
| Connector system | Credential encryption; outbound API security |
| CI/CD pipeline | Supply chain attack vectors; workflow security |
| Infrastructure | Docker container configuration; database access controls |

### 3.2 Out of Scope

| Exclusion | Reason |
|-----------|--------|
| Cloud provider infrastructure | Covered by provider's own security programme |
| Physical security | Cloud-hosted; no physical premises |
| Social engineering (phishing) | Early-stage team; focus on technical controls |
| DDoS testing | Requires separate coordination; not standard pentest scope |

### 3.3 Testing Methodologies

| Standard | Application |
|----------|-------------|
| OWASP Testing Guide v4 | Web application and API testing |
| OWASP ASVS Level 2 | Security verification requirements |
| OWASP API Security Top 10 | API-specific testing focus |
| PTES (Penetration Testing Execution Standard) | Overall methodology framework |

## 4. Vendor Selection

### 4.1 Criteria

| Criterion | Minimum Requirement |
|-----------|---------------------|
| Certification | CREST, OSCP, or GPEN certified testers |
| Experience | Demonstrated experience with SaaS/financial platforms |
| Insurance | Professional indemnity and cyber liability insurance |
| Methodology | OWASP-aligned testing methodology |
| Reporting | Structured report with CVSS scoring and remediation guidance |
| Data handling | Signed NDA; no data retention post-engagement; secure reporting |
| Australian presence | Preferred: Australian-based or with AU operations |

### 4.2 Engagement Requirements

1. **Statement of Work** signed before testing begins
2. **Rules of Engagement** document specifying permitted techniques
3. **Test environment** — staging environment preferred; production testing only with prior approval
4. **Communication channel** — direct contact for critical findings during testing
5. **Notification window** — ClearCompliance notified at least 5 business days before testing begins

## 5. Pre-Test Preparation

| Step | Responsibility | Timeline |
|------|---------------|----------|
| Define scope and rules of engagement | CISO + Vendor | T-20 days |
| Provision test accounts (all 6 roles) | Engineering Lead | T-10 days |
| Configure staging environment | Operations Lead | T-10 days |
| Notify relevant stakeholders | CISO | T-5 days |
| Enable enhanced logging | Operations Lead | T-1 day |
| Confirm test window and emergency contacts | CISO + Vendor | T-1 day |

## 6. During Testing

- Vendor conducts testing per agreed methodology and rules of engagement
- **Critical findings** (CVSS 9.0+) reported immediately to CISO via secure channel
- **High findings** (CVSS 7.0-8.9) reported within 24 hours
- ClearCompliance engineering team available for clarification during test window
- Testing paused if production impact detected (production testing only)

## 7. Reporting

### 7.1 Report Contents

| Section | Required Content |
|---------|-----------------|
| Executive summary | Overall risk rating, critical finding count, testing scope |
| Methodology | Testing approach, tools used, coverage achieved |
| Findings | Each vulnerability with: CVSS score, description, proof of concept, impact, remediation |
| Positive observations | Controls that effectively prevented exploitation |
| Recommendations | Prioritised remediation roadmap |
| Appendix | Raw tool output, request/response logs (sanitised) |

### 7.2 CVSS-Based Severity

| CVSS Score | Severity | Remediation SLA |
|------------|----------|-----------------|
| 9.0 - 10.0 | Critical | 7 calendar days |
| 7.0 - 8.9 | High | 30 calendar days |
| 4.0 - 6.9 | Medium | 90 calendar days |
| 0.1 - 3.9 | Low | Next release cycle |
| 0.0 | Informational | Discretionary |

## 8. Remediation Process

1. **Triage:** Security Lead reviews findings within 2 business days of report
2. **Assign:** Each finding assigned to an owner with SLA target
3. **Remediate:** Owner implements fix; PR reviewed by Security Lead
4. **Verify:** Fix verified via automated tests and/or manual validation
5. **Retest:** Vendor confirms remediation on next engagement (or targeted retest for Critical/High)
6. **Close:** Finding closed in tracking system; risk register updated

Findings not remediable within SLA must be:
- Documented in the risk register (RMF-001) with compensating controls
- Approved by CISO (High) or Executive (Critical) for deferral
- Re-evaluated at next quarterly risk review

## 9. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **CISO** | Approve scope and vendor; receive report; approve risk acceptance |
| **Security Lead** | Coordinate engagement; triage findings; track remediation |
| **Engineering Lead** | Provision test environment; lead remediation; verify fixes |
| **Operations Lead** | Configure staging; enable enhanced logging |
| **Vendor** | Conduct testing; deliver report; retest remediated findings |

## 10. Records Retention

| Record | Retention |
|--------|-----------|
| Penetration test reports | 3 years |
| Remediation evidence | 3 years |
| Vendor contracts and NDAs | Contract term + 2 years |
| Rules of engagement | 3 years |

## 11. Related Documents

| Document | Reference |
|----------|-----------|
| Information Security Policy | ISP-001 |
| Risk Management Framework | RMF-001 |
| Vulnerability Management Policy | VMP-001 |
| Secure SDLC Policy | SDLC-001 |
| Incident Response Runbook | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |

## 12. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Security Lead | 2026-02-06 |
| Reviewed | — | Engineering Lead | Pending |
| Approved | — | CISO / Executive | Pending |

---

*Penetration Testing Process v1.0 — ClearCompliance Pty Ltd*
*Document ID: PTP-001*
