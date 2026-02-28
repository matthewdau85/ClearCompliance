# Security Awareness Training Programme

> **Last verified:** 24 February 2026 | **Codebase:** v1.42.0 | **Status:** New document

**Document ID:** SAT-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the Security Awareness Training Programme for ClearCompliance Pty Ltd. The programme ensures that all personnel understand their information security responsibilities and are equipped to protect the confidentiality, integrity, and availability of ClearCompliance systems and client data.

ClearCompliance processes sensitive Australian tax and financial data — including PAYGW withholding amounts, GST calculations, BAS preparation data, superannuation obligations, and bank account details. Personnel who handle this data must understand the risks and their obligations.

This programme supports compliance with:

- **ISO 27001:2022 Annex A.6.3** — Information Security Awareness, Education and Training
- **SOC 2 CC2.2** — Communication of Internal Control Information
- **ATO DSP OSF Domain D2** — Personnel Security
- **Privacy Act 1988** — APP 11 (Security of Personal Information)

---

## 2. Scope and Audience

### 2.1 Audience

This programme applies to all ClearCompliance personnel, including:

- Full-time and part-time employees
- Contractors and consultants with system access
- Temporary staff and interns
- Third-party personnel with access to ClearCompliance environments

### 2.2 Exclusions

External client users of the APGMS platform are not in scope for this programme. Client-facing security guidance is provided through the platform onboarding wizard and help documentation.

---

## 3. Training Schedule

### 3.1 New Starter Induction

| Requirement | Detail |
|-------------|--------|
| **Timing** | Within the first 2 weeks of commencement |
| **Content** | Modules 1-4 and Module 6 (see Section 5) |
| **Additional for engineers** | Module 5 (Secure Development Practices) |
| **Additional for engineers** | Module 7 (Physical and Remote Working Security) |
| **Format** | Self-paced online modules with assessment |
| **Prerequisite for** | System access provisioning (access is not granted until Module 1 is completed) |

### 3.2 Annual Refresher

| Requirement | Detail |
|-------------|--------|
| **Timing** | Annually, within 30 days of the anniversary of the employee's start date |
| **Content** | All modules (1-8), updated for current threats and policy changes |
| **Format** | Self-paced online modules with assessment |
| **Tracking** | Completion recorded in Competency Matrix (CMX-001) |

### 3.3 Ad-Hoc Training

Ad-hoc training is triggered by:

| Trigger | Training Required | Timeline |
|---------|------------------|----------|
| Security incident affecting ClearCompliance | Relevant module(s) + incident-specific briefing | Within 2 weeks of incident closure |
| Significant policy change (ISP-001, AUP-001, etc.) | Policy change briefing + affected module(s) | Within 30 days of policy publication |
| New threat intelligence (e.g. emerging phishing campaign) | Targeted awareness alert + relevant module | Within 1 week of threat identification |
| Role change to higher privilege level | All modules applicable to new role | Within 2 weeks of role change |
| Regulatory change (Privacy Act amendment, ATO DSP update) | Module 8 (Regulatory Landscape) update | Within 30 days of change taking effect |

---

## 4. Programme Governance

### 4.1 Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **CISO** | Programme owner; content approval; metrics review; annual programme review |
| **HR** | Tracking completion; scheduling; onboarding coordination; escalation of non-compliance |
| **Team Leads** | Ensuring team members complete training on time; role-specific training coordination |
| **All Personnel** | Completing assigned training within required timeframes; applying training in daily work |

### 4.2 Programme Review

The Security Awareness Training Programme is reviewed annually (or sooner if triggered by a significant incident or regulatory change). The review assesses:

- Content currency and relevance
- Completion rates and assessment scores
- Phishing simulation results
- Feedback from personnel
- Changes to the threat landscape
- Regulatory requirement updates

---

## 5. Training Modules

### Module 1: Information Security Fundamentals

**Audience:** All personnel
**Duration:** 45 minutes
**Assessment:** 10-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| ClearCompliance security overview | Why security matters for a tax compliance platform; types of data we protect |
| Information Security Policy (ISP-001) | Key principles: confidentiality, integrity, availability; scope; personnel obligations |
| Data classification | Confidential (client tax/financial data, TFNs, credentials), Internal (policies, architecture docs), Public (marketing, open-source) |
| Acceptable use | AUP-001 summary — what you can and cannot do with company systems |
| Roles and responsibilities | Who is responsible for what; how to contact the security team |
| Security governance | Policy hierarchy; review cycles; how policies are updated |

### Module 2: Phishing and Social Engineering

**Audience:** All personnel
**Duration:** 30 minutes
**Assessment:** 10-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| What is phishing | Email, SMS (smishing), voice (vishing), and spear-phishing attacks |
| Recognition techniques | Suspicious sender addresses, urgency language, unexpected attachments, mismatched URLs |
| Real-world examples | Industry-specific examples targeting FinTech and accounting firms |
| BEC (business email compromise) | Impersonation of executives, clients, or ATO; invoice redirection scams |
| Reporting procedure | How to report suspected phishing: forward to [INPUT REQUIRED: phishing report email/channel], do not click links, do not reply |
| What happens after reporting | Triage process; no penalty for false positives; feedback to reporter |

### Module 3: Password and Authentication Security

**Audience:** All personnel
**Duration:** 20 minutes
**Assessment:** 5-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| Password requirements | Minimum 12 characters; unique per service; no password reuse |
| Multi-factor authentication (MFA) | Mandatory on GitHub, AWS, email, and all cloud services; preferred methods (TOTP, hardware key) |
| Password managers | Use of company-approved password manager; never store passwords in plaintext, documents, or code |
| Session management | Lock screen when AFK; log out of shared systems; understand session timeout behaviour |
| Credential compromise | What to do if you suspect your password or MFA device is compromised; immediate reporting and rotation |
| API keys and tokens | Never commit to source code; use environment variables; rotate regularly; revoke on personnel change |

### Module 4: Data Handling and Privacy

**Audience:** All personnel
**Duration:** 45 minutes
**Assessment:** 10-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| Privacy Act 1988 overview | Key obligations; Australian Privacy Principles (APPs); what constitutes personal information |
| APP 11 — Security | Obligation to take reasonable steps to protect personal information from misuse, interference, loss, unauthorised access |
| Tax File Number handling | TFN Guidelines 2011; TFN Rule 2015; encryption requirements; strict access controls; never log TFNs (TFN-001) |
| Data classification in practice | How to identify Confidential vs Internal vs Public data; handling requirements for each level |
| Data minimisation | Collect and retain only what is needed; do not copy client data to local devices |
| Secure data transmission | Use HTTPS/TLS; encrypted email for sensitive data; no sensitive data via unencrypted channels |
| Data retention and destruction | Retention periods per Data Retention Policy; secure destruction methods |
| Breach notification | What constitutes a notifiable data breach under Part IIIC of the Privacy Act; internal reporting obligation |

### Module 5: Secure Development Practices

**Audience:** Engineering personnel only
**Duration:** 90 minutes
**Assessment:** 15-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| OWASP Top 10 (current) | Injection, broken access control, cryptographic failures, insecure design, security misconfiguration, vulnerable components, identification/authentication failures, software/data integrity failures, logging failures, SSRF |
| Secure coding in TypeScript | Zod validation for all inputs; parameterised Prisma queries (no raw SQL); output encoding; CSP headers |
| Authentication security | JWT implementation; refresh token rotation; bcrypt hashing; never store plaintext passwords |
| Authorisation and tenant isolation | RBAC with 6 roles and 49 capabilities; Prisma middleware tenant scoping on 30+ models; AsyncLocalStorage |
| Dependency management | Dependabot triage; SBOM generation; licence compliance; supply chain risk awareness |
| Secrets management | Environment variables; never commit secrets; .env files in .gitignore; pre-commit hooks |
| Code review security checklist | What to look for: injection, auth bypass, data exposure, tenant isolation, error information leakage |
| Secure SDLC (SDLC-001) | Requirements → design → implementation → testing → deployment → monitoring; security gates at each stage |
| Testing for security | Security-focused test cases; 2,853+ tests in suite; testing tenant isolation, RBAC enforcement, input validation |

### Module 6: Incident Reporting

**Audience:** All personnel
**Duration:** 20 minutes
**Assessment:** 5-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| What to report | Any suspected or confirmed security event: unauthorised access, data exposure, phishing, lost devices, policy violations, system anomalies |
| When to report | Immediately upon discovery or suspicion — do not wait to investigate yourself |
| How to report | Contact CISO/IR Lead via [INPUT REQUIRED: incident reporting channel/email]; provide: what happened, when, what systems/data affected, actions taken |
| No penalty for good-faith reporting | ClearCompliance does not penalise personnel for reporting incidents, including incidents they caused |
| What happens next | Incident Response Plan (IRP-001) activation; triage, containment, investigation, recovery, lessons learned |
| Evidence preservation | Do not delete logs, emails, or files related to a suspected incident; do not attempt to "fix" things that may destroy evidence |

### Module 7: Physical and Remote Working Security

**Audience:** All personnel
**Duration:** 20 minutes
**Assessment:** 5-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| Screen lock | Lock screen when away from workstation — always (Windows: Win+L, macOS: Cmd+Ctrl+Q) |
| Public WiFi | Avoid using public WiFi for ClearCompliance work; if unavoidable, use VPN |
| Clean desk | No sensitive documents left visible; secure storage for any printed materials |
| Privacy screens | Use in co-working spaces, cafes, public transport |
| Device security | Full-disk encryption enabled; automatic screen lock (max 5 minutes); approved antivirus/EDR |
| Home office security | Dedicated workspace where possible; secure router configuration; WPA3/WPA2 WiFi encryption |
| Travel security | Do not leave devices unattended; use hotel safe; be aware of visual eavesdropping; disable Bluetooth when not needed |
| Removable media | Do not use unapproved USB drives or external storage with company systems |

### Module 8: Australian Regulatory Landscape

**Audience:** All personnel (condensed version); Compliance and Engineering leads (full version)
**Duration:** 30 minutes (condensed) / 60 minutes (full)
**Assessment:** 10-question quiz, 80% pass mark

| Topic | Content |
|-------|---------|
| ATO Digital Service Provider requirements | DSP OSF overview; why ClearCompliance must meet these requirements; operational security domains |
| ATO Product Register | What it is; why we need to be on it; what it means for the platform |
| Privacy Act obligations | APPs relevant to ClearCompliance; APP 6 (use/disclosure), APP 8 (cross-border), APP 11 (security) |
| Notifiable Data Breaches scheme | When to notify OAIC; 30-day assessment period; serious harm threshold |
| Tax Agent Services Act 2009 | What constitutes tax advice; why ClearCompliance does NOT provide tax advice; boundary management |
| Corporations Act — whistleblower provisions | Part 9.4AAA; eligible disclosers; qualifying disclosures; protections available |
| Consumer Data Right (future) | CDR overview; potential future applicability to financial data; open banking context |
| Cyber Security Act 2024 | Mandatory ransomware reporting; critical infrastructure obligations if applicable |

---

## 6. Assessment and Pass Requirements

### 6.1 Assessment Format

Each module concludes with a multiple-choice quiz designed to test understanding of key concepts and practical application.

| Requirement | Detail |
|-------------|--------|
| Pass mark | 80% (minimum) |
| Attempts | Unlimited retakes permitted, but each attempt is logged |
| Retake window | Personnel who fail must retake within 14 days |
| Question pool | Randomised from a larger question bank to reduce memorisation |
| Practical scenarios | At least 30% of questions are scenario-based (e.g. "You receive an email that...") |

### 6.2 Consequences of Non-Completion

| Timeframe | Action |
|-----------|--------|
| Training due | Automated reminder sent 14 days and 7 days before due date |
| 7 days overdue | Escalation to team lead; second reminder |
| 14 days overdue | System access restricted to read-only until training is completed |
| 30 days overdue | System access fully suspended; escalation to CISO and executive leadership |
| Repeated non-compliance | Disciplinary action per Employee Handbook (EHB-001) disciplinary process |

---

## 7. Completion Tracking

### 7.1 Training Records

Training completion is recorded in the Competency Matrix (CMX-001) with the following fields:

| Field | Description |
|-------|-------------|
| Personnel name | Full name of the individual |
| Role | Current role at ClearCompliance |
| Module | Training module completed |
| Date completed | Date of successful completion |
| Score | Assessment score achieved |
| Next due | Date of next required completion (annual cycle) |
| Evidence | Certificate, quiz result screenshot, or LMS record |
| Recorded by | Name of person recording the completion |

### 7.2 Reporting

| Report | Frequency | Audience |
|--------|-----------|----------|
| Training completion dashboard | Monthly | CISO, HR |
| Overdue training alert | Weekly (automated) | CISO, team leads |
| Annual compliance report | Annually | Executive leadership, auditors |
| Phishing simulation results | After each simulation | CISO, all personnel (anonymised) |

---

## 8. Awareness Reinforcement Activities

In addition to formal training modules, ClearCompliance maintains ongoing security awareness through:

### 8.1 Quarterly Security Tips

A brief (2-3 minute read) security awareness communication distributed quarterly to all personnel, covering:

- Current threat trends relevant to FinTech / tax software
- Practical security tips for remote working
- Reminders of key policy obligations
- Lessons learned from recent industry incidents (anonymised)

### 8.2 Annual Phishing Simulation

| Parameter | Detail |
|-----------|--------|
| Frequency | Annually (minimum); additional simulations after high-risk periods |
| Scope | All personnel with email accounts |
| Scenarios | Realistic phishing emails mimicking common attack vectors (credential harvest, attachment malware, BEC, ATO impersonation) |
| Target click rate | <5% |
| Response to clicks | Immediate educational redirect explaining what was missed; not punitive on first occurrence |
| Repeat clickers | Targeted additional training within 14 days |
| Results | Anonymised aggregate results shared with all personnel; individual results shared privately |

### 8.3 Security Champions Programme

As the team grows, ClearCompliance will establish a Security Champions programme where one engineer per team receives additional security training and acts as the first point of contact for security questions within their team.

### 8.4 Incident-Driven Learning

After any security incident (internal or significant industry incident), a brief lessons-learned communication is distributed to all personnel, covering:

- What happened (anonymised where appropriate)
- How it was detected
- What the impact was or could have been
- What we can learn from it
- Any policy or process changes resulting from the incident

---

## 9. Programme Metrics

### 9.1 Key Performance Indicators

| Metric | Target | Measurement Frequency |
|--------|--------|----------------------|
| Training completion rate (onboarding) | 100% within 2 weeks | Monthly |
| Training completion rate (annual refresher) | 100% within 30 days of due date | Monthly |
| Average assessment score | >85% | Per assessment cycle |
| First-attempt pass rate | >90% | Per assessment cycle |
| Phishing simulation click rate | <5% | Per simulation |
| Phishing simulation reporting rate | >70% | Per simulation |
| Security incident reports from personnel | Trending upward (indicates awareness, not problems) | Quarterly |
| Ad-hoc training delivery within SLA | 100% | Per trigger event |

### 9.2 Annual Programme Review Inputs

The annual programme review considers:

- Completion and assessment metrics (Section 9.1)
- Personnel feedback and satisfaction surveys
- Changes to the threat landscape and industry incidents
- Regulatory changes (ATO DSP, Privacy Act, Cyber Security Act)
- Audit findings and recommendations (ISO 27001, SOC 2)
- Competency gap analysis from CMX-001

---

## 10. Relationship to Other Documents

| Document | Relationship |
|----------|-------------|
| Information Security Policy (ISP-001) | Foundational policy; Module 1 content source |
| Acceptable Use Policy (AUP-001) | Module 1 content source |
| Personnel Security Policy (PSP-001) | Onboarding training requirements; pre-access training |
| Competency Matrix (CMX-001) | Training records repository; gap analysis input |
| Employee Handbook (EHB-001) | Training obligations; non-compliance consequences |
| TFN Handling Policy (TFN-001) | Module 4 content source |
| Data Handling Policy (DHP-001) | Module 4 content source |
| Secure SDLC Policy (SDLC-001) | Module 5 content source |
| Incident Response Plan (IRP-001) | Module 6 content source |
| DSP OSF Mapping (DSP-001) | Module 8 content source |

---

*ClearCompliance Pty Ltd — Security Awareness Training Programme SAT-001 v1.0*
