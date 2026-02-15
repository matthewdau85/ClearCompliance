# Information Security Policy

**Document ID:** ISP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Chief Information Security Officer (CISO)
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This Information Security Policy establishes the framework for protecting the confidentiality, integrity, and availability of information assets within ClearCompliance Pty Ltd ("ClearCompliance"). It defines the security objectives, responsibilities, and governance structure for the ClearCompliance Australian PAYGW and GST Management System (APGMS).

This policy supports compliance with:
- ATO Digital Service Provider Operational Security Framework (DSP OSF)
- Australian Privacy Act 1988 and Australian Privacy Principles (APPs)
- ISO/IEC 27001:2022 Information Security Management
- SOC 2 Type II Trust Services Criteria
- OWASP Application Security Verification Standard (ASVS)

## 2. Scope

This policy applies to:
- All ClearCompliance personnel (employees, contractors, consultants)
- All information systems, applications, and infrastructure operated by ClearCompliance
- All data processed, stored, or transmitted by the APGMS platform
- All third-party service providers with access to ClearCompliance systems or data
- All environments: development, staging, and production

### 2.1 Systems In Scope

| System | Description | Data Classification |
|--------|-------------|---------------------|
| APGMS API Gateway | Fastify REST API processing tax and payroll data | Confidential |
| APGMS Webapp | React frontend for compliance management | Internal |
| PostgreSQL Database | Multi-tenant data store with tenant isolation | Confidential |
| Evidence Pack System | Cryptographically signed compliance bundles | Confidential |
| Connector System | Integration with external payroll/accounting systems | Confidential |
| CI/CD Pipeline | GitHub Actions build and deployment | Internal |

## 3. Information Security Objectives

ClearCompliance commits to:

1. **Protect client data** — Ensure confidentiality of payroll, tax, and financial data entrusted to the platform by client organisations
2. **Maintain data integrity** — Preserve the accuracy and completeness of tax calculations, ledger entries, audit trails, and evidence packs through deterministic processing and cryptographic verification
3. **Ensure service availability** — Maintain platform availability to meet compliance filing deadlines (BAS lodgment, STP reporting)
4. **Comply with regulations** — Meet all obligations under the Privacy Act 1988, ATO DSP requirements, and applicable industry standards
5. **Continuously improve** — Regularly assess and improve security controls through monitoring, testing, and review

## 4. Information Security Principles

### 4.1 Defence in Depth
Security controls are layered across network, application, data, and physical tiers. No single control failure should result in a breach.

### 4.2 Least Privilege
Access to systems and data is restricted to the minimum necessary for each role. The APGMS RBAC model enforces five roles: OWNER, ADMIN, MEMBER, REGULATOR_READONLY, and SYSTEM.

### 4.3 Separation of Duties
Critical operations (period locking, evidence generation, regulator token issuance) require appropriate role authorisation. No single role has unrestricted access to all system functions.

### 4.4 Secure by Default
Systems are configured securely from deployment. Security headers, TLS 1.3, input validation (Zod schemas), and tenant isolation (Prisma middleware on 16 models) are enforced by default, not opt-in.

### 4.5 Auditability
All security-relevant events are logged in an immutable, hash-chained audit trail. Evidence packs provide cryptographically signed compliance records.

## 5. Management Commitment

The ClearCompliance executive leadership commits to:
- Allocating adequate resources for information security
- Appointing a CISO with authority to enforce this policy
- Reviewing this policy at least every six months
- Supporting security awareness training for all personnel
- Responding to security incidents per the Incident Response Plan
- Engaging independent security assessments annually

## 6. Roles and Responsibilities

| Role | Responsibilities |
|------|-----------------|
| **Executive Leadership** | Approve ISP, allocate security budget, accept residual risk, appoint CISO |
| **CISO / Security Lead** | Maintain ISP, oversee security programme, manage risk register, report to leadership |
| **Engineering Lead** | Implement secure coding practices, maintain CI/CD security gates, remediate vulnerabilities |
| **Operations Lead** | Manage infrastructure security, key rotation, backup verification, monitoring |
| **Privacy Officer** | Manage privacy obligations, PIA reviews, data subject requests, breach notifications |
| **All Personnel** | Comply with this policy, complete security training, report incidents and vulnerabilities |

## 7. Information Classification

| Classification | Description | Examples | Handling |
|---------------|-------------|----------|----------|
| **Confidential** | Sensitive business or personal data; disclosure would cause significant harm | Payroll data, tax withholdings, financial transactions, connector credentials, evidence packs | Encrypted at rest and in transit; access restricted by RBAC; audit logged |
| **Internal** | Business information not intended for public release | Architecture docs, internal APIs, configuration, audit reports | Access restricted to ClearCompliance personnel; no public sharing |
| **Public** | Information approved for public release | README, marketing materials, public API documentation | No restrictions on distribution |

## 8. Security Controls Framework

### 8.1 Access Control
- Role-Based Access Control (RBAC) with capability mapping across 5 roles
- Multi-tenant data isolation via Prisma middleware (16 models)
- Server-side organisation scoping — tenant ID derived from authentication context, never from client input
- Cross-tenant access returns HTTP 404 (not 403) to prevent enumeration
- Regulator access via time-limited, revocable bearer tokens

### 8.2 Cryptography
- **At rest:** AES-256-GCM encryption for connector credentials with key versioning
- **In transit:** TLS 1.3 required for all connections; HSTS enforced in production
- **Integrity:** SHA-256 hash chaining for audit logs and ledger entries
- **Signing:** ED25519 digital signatures on evidence packs
- **Canonicalisation:** Deterministic JSON serialisation per CRYPTO_CANONICALIZATION.md

### 8.3 Application Security
- Input validation on all endpoints via Zod schemas (request body, query params, path params)
- Security headers: X-Content-Type-Options, X-Frame-Options, CSP, HSTS, Referrer-Policy, Permissions-Policy
- Rate limiting per endpoint category (Auth: 20/min, General: 100/min, Evidence: 30/min)
- Parameterised queries via Prisma ORM — no raw SQL execution
- CORS restricted to approved origins in production

### 8.4 Operational Security
- Six-scanner CI/CD security pipeline: CodeQL (SAST), Snyk (SCA), Gitleaks (secrets), TruffleHog (secrets), Trivy (containers), Grype (containers)
- Automated dependency scanning via Dependabot with licence compliance checks
- Structured JSON logging (Pino) with request correlation IDs
- Immutable audit logs — Prisma middleware blocks update/delete on AuditLog and LedgerEntry models

### 8.5 Incident Management
- Incident Response Plan with P1-P4 severity classification
- 5-phase response: Detection, Containment, Investigation, Remediation, Post-Incident
- Escalation path: On-call engineer → Engineering Lead → CTO → Legal/Compliance
- Compliance-specific procedures for evidence tampering, unauthorised access, and ledger integrity

### 8.6 Business Continuity
- Automated daily database backups with point-in-time recovery
- Documented restore procedures with verification steps
- Application rollback via container image tagging
- Key rotation runbooks for ED25519 and AES-256-GCM keys

## 9. Risk Management

Security risks are managed through the Risk Management Framework (RMF-001). Key elements:
- Risk identification through threat modelling (baseline + APGMS-specific)
- Risk assessment using likelihood × impact matrix
- Risk treatment via control implementation, transfer, or acceptance
- Risk register maintained and reviewed quarterly
- Risk appetite defined by executive leadership

## 10. Compliance

ClearCompliance maintains compliance mappings to:
- **DSP OSF:** Documented in DSP OSF Mapping Matrix (DSP-001)
- **ISO 27001:** Statement of Applicability mapping Annex A controls
- **SOC 2:** Trust Services Criteria mapping to implemented controls
- **Privacy Act 1988:** Privacy Impact Assessment with APP mapping

Compliance status is reviewed as part of each policy review cycle.

## 11. Security Awareness and Training

All personnel must:
- Complete security awareness training within 30 days of onboarding
- Complete annual refresher training
- Acknowledge this policy annually
- Report suspected security incidents immediately

Training covers:
- Secure coding practices (OWASP Top 10)
- Data handling and classification
- Incident reporting procedures
- Social engineering awareness
- Acceptable use requirements

## 12. Policy Exceptions

Exceptions to this policy require:
1. Written request to the CISO with business justification
2. Risk assessment of the exception
3. Compensating controls identified
4. Time-limited approval (maximum 90 days, renewable)
5. Documentation in the risk register

## 13. Enforcement

Violations of this policy may result in:
- Verbal or written warning
- Revocation of system access
- Termination of employment or contract
- Legal action where warranted

## 14. Related Documents

| Document | Reference |
|----------|-----------|
| Risk Management Framework | RMF-001 |
| Privacy Policy | PP-001 |
| Privacy Impact Assessment | PIA-001 |
| Secure SDLC Policy | SDLC-001 |
| Data Retention & Destruction Policy | DRP-001 |
| Incident Response Runbook | `docs/governance/incident-response.md` |
| Key Rotation Runbook | `docs/runbooks/key-rotation.md` |
| Threat Model (Baseline) | `docs/security/threat-model.md` |
| Threat Model (APGMS) | `docs/security/threat-model.md` |
| DSP OSF Mapping Matrix | DSP-001 |
| Acceptable Use Policy | AUP-001 |
| Vendor Management Policy | VMP-001 |

## 15. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Security Lead | 2026-02-06 |
| Reviewed | — | Engineering Lead | Pending |
| Reviewed | — | Privacy Officer | Pending |
| Approved | — | CEO / Executive | Pending |

**Review Schedule:** Every 6 months or upon significant change to systems, regulations, or threat landscape.

---

*Information Security Policy v1.0 — ClearCompliance Pty Ltd*
*Document ID: ISP-001*
