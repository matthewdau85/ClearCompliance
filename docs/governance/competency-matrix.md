# Competency Matrix

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** New document

**Document ID:** CMX-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / HR
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the competency requirements for all roles within ClearCompliance that contribute to the Information Security Management System (ISMS) and the operation of the APGMS platform. It ensures that personnel performing work affecting information security have the necessary competence, as required by ISO 27001:2022 Clause 7.2.

This document supports compliance with:

- **ISO 27001:2022 Clause 7.2** — Competence
- **ISO 27001:2022 Clause 7.3** — Awareness
- **SOC 2 CC1.4** — Competence and Accountability
- **ATO DSP OSF Domain D2** — Personnel Security

## 2. Scope

This competency matrix applies to all ClearCompliance personnel whose roles interact with:

- The APGMS platform (development, operations, administration)
- Client data (financial, tax, personal information)
- Information security controls and processes
- Compliance and regulatory obligations

---

## 3. Competency Areas and Role Requirements

### 3.1 Information Security Management (CISO / Security Lead)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| ISMS design and implementation | Expert | ISO 27001 Lead Implementer/Auditor certification, or equivalent experience (3+ years managing ISMS) | Certification verification + practical assessment |
| Risk assessment and treatment | Expert | Demonstrated risk register management; familiarity with ISO 31000 or NIST RMF | Risk assessment exercise review |
| Security architecture review | Advanced | Experience reviewing application security architecture; familiarity with OWASP ASVS | Architecture review portfolio |
| Incident response management | Advanced | IR plan development and execution experience; tabletop exercise facilitation | Incident simulation exercise |
| Regulatory compliance (AU) | Advanced | Knowledge of Privacy Act 1988, APPs, ATO DSP OSF, Corporations Act whistleblower provisions | Structured interview |
| Vendor/supplier security | Intermediate | Experience assessing third-party security posture | Supplier assessment review |
| Security awareness programme | Intermediate | Development and delivery of training materials | Programme documentation review |

**Key certifications (desirable):** CISSP, CISM, ISO 27001 Lead Auditor/Implementer, CRISC

### 3.2 Secure Software Development (Engineers)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| Secure coding practices | Advanced | OWASP Top 10 knowledge; demonstrated use of input validation, parameterised queries, output encoding | Code review assessment |
| TypeScript/Node.js security | Advanced | Experience with Fastify, Prisma, Zod validation, JWT handling | Technical assessment + code samples |
| Authentication and authorisation | Advanced | Implementation of JWT, RBAC, MFA; understanding of OAuth 2.0/PKCE | Technical interview |
| Dependency management | Intermediate | SBOM awareness; Dependabot triage; understanding of supply chain risks | Practical exercise |
| Secrets management | Intermediate | Never commit credentials; use of environment variables, vault solutions | Code review history |
| Secure testing | Intermediate | Writing security-focused test cases; understanding of 2,213+ test suite structure | Test contribution review |
| Code review (security focus) | Intermediate | Ability to identify injection, auth bypass, data leak, and tenant isolation issues | Peer review record |
| Cryptographic fundamentals | Intermediate | SHA-256 hashing, HMAC, evidence pack signing, TLS | Technical interview |

**Key certifications (desirable):** OSCP, GWAPT, Secure Coding Certificate (SANS), AWS Security Specialty

### 3.3 Cloud Infrastructure (DevOps / SRE)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| AWS security configuration | Advanced | VPC, security groups, IAM policies, KMS, Secrets Manager, CloudWatch | AWS environment review |
| Infrastructure as Code (Terraform) | Advanced | Secure Terraform configurations; least-privilege IAM; state file encryption | IaC code review |
| Container security | Intermediate | Docker image hardening (Alpine, non-root, minimal packages); ECS Fargate | Container scan results |
| Network security | Intermediate | Private subnets, NAT gateways, TLS termination, WAF configuration | Architecture diagram review |
| Logging and monitoring | Intermediate | CloudWatch, Pino structured logging, Sentry error tracking, alerting | Monitoring dashboard review |
| Backup and recovery | Intermediate | RDS automated backups, snapshot restoration, RPO/RTO testing | DR test documentation |
| CI/CD pipeline security | Intermediate | GitHub Actions hardening, secret injection, SAST/DAST integration | Pipeline configuration review |

**Key certifications (desirable):** AWS Solutions Architect, AWS Security Specialty, CKA/CKS, Terraform Associate

### 3.4 Privacy and Compliance (Privacy Officer)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| Privacy Act 1988 and APPs | Expert | Demonstrated application of all 13 APPs; APP 11 security requirements | Scenario-based assessment |
| TFN handling rules | Expert | Tax File Number Guidelines 2011; TFN Rule 2015; encryption requirements | Policy review exercise |
| Privacy Impact Assessments | Advanced | PIA methodology and execution; familiarity with OAIC PIA Guide | PIA portfolio review |
| Data breach notification | Advanced | Notifiable Data Breaches scheme (Part IIIC Privacy Act); assessment and notification process | Tabletop exercise |
| ATO DSP requirements | Advanced | DSP OSF domains; DSPANZ SSAM; ATO Product Register requirements | Self-assessment review |
| Cross-border data transfer | Intermediate | APP 8 requirements; adequacy assessments; contractual protections | Scenario assessment |
| Records management | Intermediate | Data retention schedules; secure destruction; legal hold | Policy documentation review |

**Key certifications (desirable):** CIPT, CIPM, CIPP/A, IAPP membership

### 3.5 Incident Response (IR Team)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| Incident detection and triage | Advanced | Log analysis, alert interpretation, severity classification | Incident simulation |
| Incident containment | Advanced | System isolation, credential rotation, service degradation procedures | Tabletop exercise |
| Digital forensics (basic) | Intermediate | Log preservation, evidence chain of custody, timeline reconstruction | Practical exercise |
| Communication during incidents | Intermediate | Stakeholder notification, status updates, regulatory reporting (OAIC, ATO) | Simulation assessment |
| Post-incident review | Intermediate | Root cause analysis, blameless retrospective facilitation, action tracking | PIR documentation review |
| Regulatory notification | Intermediate | NDB scheme requirements; ATO notification obligations; timeline awareness | Scenario assessment |

**Key certifications (desirable):** GCIH, GCFA, GCIA, SANS IR courses

### 3.6 Risk Management (Risk Owner)

| Competency | Required Level | Evidence of Competence | Assessment Method |
|-----------|---------------|----------------------|-------------------|
| Risk identification | Advanced | Systematic identification of threats, vulnerabilities, and impacts | Risk workshop facilitation |
| Risk assessment | Advanced | Likelihood and consequence rating; inherent vs residual risk | Risk register review |
| Risk treatment | Intermediate | Selection and implementation of controls; cost-benefit analysis | Treatment plan review |
| Risk monitoring and reporting | Intermediate | Key risk indicators; risk dashboard; escalation procedures | Reporting documentation |
| Business continuity | Intermediate | BIA, BCP, DR plan development; testing and exercise | BCP/DR test documentation |
| Regulatory risk | Intermediate | Understanding of regulatory change impact (Tax Acts, Privacy Act, Corporations Act) | Structured interview |

**Key certifications (desirable):** CRISC, ISO 31000 Risk Manager, CGEIT

---

## 4. Competency Levels

| Level | Definition |
|-------|-----------|
| **Foundation** | Basic understanding; can perform tasks with guidance and supervision |
| **Intermediate** | Solid working knowledge; can perform tasks independently with occasional guidance |
| **Advanced** | Deep knowledge; can perform complex tasks independently and mentor others |
| **Expert** | Authoritative knowledge; can design solutions, set strategy, and serve as the organisational authority |

---

## 5. Training Programme

### 5.1 Onboarding Training (Within 2 Weeks of Start)

All new personnel must complete the following within their first 2 weeks:

| Module | Duration | Mandatory For |
|--------|----------|---------------|
| Security Awareness Induction (SAT-001 Module 1) | 1 hour | All personnel |
| Information Security Policy Overview (ISP-001) | 30 min | All personnel |
| Acceptable Use Policy Acknowledgement (AUP-001) | 15 min | All personnel |
| Data Classification and Handling (DHP-001) | 30 min | All personnel |
| TFN Handling Rules (TFN-001) | 30 min | Personnel with data access |
| Incident Reporting Procedure | 15 min | All personnel |
| OWASP Top 10 for ClearCompliance | 1 hour | Engineering personnel |
| Platform Architecture Overview | 1 hour | Engineering personnel |

### 5.2 Annual Training

| Training | Audience | Duration | Delivery |
|----------|----------|----------|----------|
| Security Awareness Refresher (SAT-001) | All personnel | 1 hour | Online module + quiz |
| Privacy Act and APPs Update | All personnel | 30 min | Online module + quiz |
| Secure Coding Refresher (OWASP) | Engineering | 2 hours | Workshop or online |
| Incident Response Tabletop Exercise | IR team + all engineers | 2 hours | Facilitated simulation |
| Phishing Simulation | All personnel | N/A | Simulated phishing campaign |
| ATO DSP and Regulatory Update | Compliance and Engineering Leads | 1 hour | Briefing or online module |

### 5.3 Role-Specific Training

| Role | Training | Frequency |
|------|----------|-----------|
| Engineers | OWASP Top 10, SANS Secure Coding, TypeScript Security Patterns | Annual |
| DevOps / SRE | AWS Security Best Practices, Terraform Security, Container Hardening | Annual |
| Privacy Officer | Privacy Act updates, NDB scheme, APP 11 security requirements | Annual |
| CISO | ISO 27001 updates, SOC 2 changes, AISA conference/CPD | Annual |
| All personnel | Australian Regulatory Landscape (ATO DSP, Privacy Act changes) | Annual |

---

## 6. Training Records Template

| Name | Role | Training Module | Date Completed | Next Due | Evidence | Assessor |
|------|------|----------------|----------------|----------|----------|----------|
| [INPUT REQUIRED: actual team member details] | | | | | | |

Training records are maintained by HR / the CISO and are available for audit upon request.

---

## 7. Current Team Competency Matrix

### 7.1 Personnel Competency Assessment

[INPUT REQUIRED: actual team member details — for each team member, record name, role, competency area, current level, target level, gap (if any), and action plan]

| Name | Role | Competency Area | Current Level | Target Level | Gap | Action |
|------|------|----------------|---------------|-------------|-----|--------|
| [INPUT REQUIRED] | | | | | | |

### 7.2 Competency Coverage Summary

| Competency Area | Minimum Staff Required | Current Coverage | Status |
|----------------|----------------------|-----------------|--------|
| Information Security Management | 1 | [INPUT REQUIRED] | |
| Secure Software Development | 1 | [INPUT REQUIRED] | |
| Cloud Infrastructure | 1 | [INPUT REQUIRED] | |
| Privacy and Compliance | 1 | [INPUT REQUIRED] | |
| Incident Response | 2 (primary + backup) | [INPUT REQUIRED] | |
| Risk Management | 1 | [INPUT REQUIRED] | |

---

## 8. Competency Gap Action Plan

### 8.1 Identified Gaps

Where the current team competency matrix (Section 7) identifies gaps between current and target competency levels, the following action plan applies:

| Priority | Gap Description | Affected Role | Remediation Action | Target Date | Owner |
|----------|----------------|---------------|-------------------|-------------|-------|
| P1 | [INPUT REQUIRED: document actual gaps identified] | | | | |

### 8.2 Gap Remediation Strategies

| Strategy | Description | Applicable When |
|----------|-------------|----------------|
| **Training** | Formal course, certification, or online module | Skill gap addressable through learning |
| **Mentoring** | Pairing with experienced practitioner (internal or external) | Experience gap; skill is adjacent to existing knowledge |
| **Hiring** | Recruit personnel with required competency | Critical gap not addressable through training existing team |
| **Outsourcing** | Engage specialist contractor or managed service | Temporary or highly specialised requirement |
| **Tooling** | Implement automated controls that reduce competency dependency | Compensating control approach |

### 8.3 Review Cycle

The competency gap action plan is reviewed:

- **Quarterly** — by CISO and team leads
- **After any security incident** — to assess whether competency gaps contributed
- **After any significant organisational change** — new hires, departures, role changes
- **Annually** — full competency reassessment aligned with SAT-001 training cycle

---

## 9. Assessment and Evidence Requirements

### 9.1 Assessment Methods

| Method | Description | Used For |
|--------|-------------|----------|
| Certification verification | Confirm validity and currency of professional certifications | Formal qualifications |
| Technical assessment | Practical exercise or test demonstrating skill application | Engineering and operations roles |
| Code review assessment | Review of recent code contributions for security quality | Developers |
| Structured interview | Competency-based interview questions with behavioural indicators | All roles at hire and annual review |
| Simulation/tabletop | Facilitated scenario exercise | Incident response, risk management |
| Portfolio/documentation review | Review of work products (policies, PIAs, risk registers) | Compliance and management roles |
| Peer feedback | 360-degree input from colleagues on competency demonstration | Supplementary evidence |

### 9.2 Evidence Retention

All competency evidence (certificates, assessment results, training records) is retained for:

- **Current personnel:** duration of employment plus 2 years
- **Former personnel:** 2 years after departure
- **Audit purposes:** available on request to ISO 27001 or SOC 2 auditors

---

## 10. Relationship to Other Documents

| Document | Relationship |
|----------|-------------|
| Information Security Policy (ISP-001) | Defines security roles requiring competency assessment |
| Personnel Security Policy (PSP-001) | Pre-employment screening and onboarding training requirements |
| Security Awareness Training (SAT-001) | Training programme content and schedule |
| Employee Handbook (EHB-001) | Personnel obligations including mandatory training |
| Risk Management Framework (RMF-001) | Risk owner competency requirements |
| Incident Response Plan (IRP-001) | IR team competency requirements |
| Secure SDLC Policy (SDLC-001) | Secure development competency requirements |

---

*ClearCompliance Pty Ltd — Competency Matrix CMX-001 v1.0*
