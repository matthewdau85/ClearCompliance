# Employee Handbook

> **Last verified:** 24 February 2026 | **Codebase:** v1.42.0 | **Status:** New document

**Document ID:** EHB-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Founder / HR
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Welcome

Welcome to ClearCompliance Pty Ltd.

ClearCompliance is an Australian RegTech startup building compliance infrastructure software for Australian businesses, accounting firms, bookkeepers, and BAS agents. Our platform automates PAYGW, GST, Superannuation Guarantee, FBT, and BAS obligations with deterministic calculations, immutable ledger management, and cryptographically signed evidence packs.

Our mission is simple: **make Australian tax compliance provably correct, auditable, and effortless**.

Every year, Australian businesses accumulate billions of dollars in tax debt — not because they intend to, but because the tools available to them make it too easy to get compliance wrong. We exist to fix that. We build software that calculates obligations to the cent, tracks every entry immutably, and generates audit-grade evidence that proves compliance to the ATO.

This handbook is your guide to working at ClearCompliance. It covers our values, policies, expectations, and your rights and entitlements. It should be read alongside the specific policies referenced throughout and your individual employment contract or engagement agreement.

---

## 2. Company Values

### 2.1 Correctness First

We build compliance software. If our calculations are wrong, businesses face penalties, audits, and debt. Correctness is not negotiable. We verify with deterministic tests, cryptographic hashes, and regulatory audit trails. We ship when it is right, not when it is fast.

### 2.2 Transparency and Trust

We handle sensitive financial and tax data for Australian businesses. Trust is earned through transparency — in our code, our documentation, our security posture, and our communication. We document decisions. We admit mistakes early. We fix them publicly.

### 2.3 Security as a Default

Security is not a feature we add later. Every design decision, code review, and deployment considers confidentiality, integrity, and availability. We comply with ISO 27001, SOC 2, and ATO DSP requirements not because we must, but because our clients' data demands it.

### 2.4 Simplicity for the User

Tax compliance is inherently complex. Our job is to absorb that complexity so our users do not have to. Every interface, API response, and notification should make compliance easier, not harder.

### 2.5 Ownership and Accountability

We are a small team. Everyone owns outcomes, not just tasks. If you see a problem — a security gap, a UX failure, a broken test — you own raising it. Accountability is not blame; it is the commitment to follow through.

---

## 3. Employment Terms

### 3.1 Employment Agreements

Your employment with ClearCompliance is governed by your individual employment contract or contractor agreement. That agreement specifies your role, remuneration, notice period, and any role-specific conditions. Where this handbook and your employment agreement conflict, the employment agreement prevails.

### 3.2 Employment Types

ClearCompliance engages personnel as:

- **Full-time employees** — permanent, ongoing engagement
- **Part-time employees** — permanent, reduced hours
- **Fixed-term contractors** — engagement for a defined period or project
- **Casual employees** — as required, with casual loading in lieu of leave entitlements

All personnel types are bound by the security, confidentiality, and conduct obligations in this handbook and the referenced policies.

### 3.3 Probationary Period

New employees are subject to a probationary period as specified in their employment contract (typically 6 months). During this period, either party may terminate the engagement with reduced notice as specified in the contract.

---

## 4. Working Hours and Flexibility

### 4.1 Standard Hours

ClearCompliance is a startup operating with flexible working arrangements. Full-time employees are expected to work approximately 38 hours per week, consistent with the National Employment Standards (NES). The specific distribution of those hours is flexible, subject to:

- Core collaboration hours: [INPUT REQUIRED: specify core hours, e.g. 10:00–14:00 AEST]
- Attendance at scheduled meetings and stand-ups
- Meeting project deadlines and on-call obligations where applicable

### 4.2 Remote Work

ClearCompliance supports remote-first working. Personnel may work from any location within Australia, provided they:

- Maintain a secure working environment (see Section 8.7 — Remote Working Security)
- Have reliable internet connectivity
- Are available during core collaboration hours
- Comply with the Information Security Policy (ISP-001) requirements for remote access

### 4.3 Overtime and TOIL

Reasonable additional hours may occasionally be required, particularly during incident response, release cycles, or compliance deadlines. ClearCompliance will manage workload to minimise excessive hours. Where significant additional hours are worked, time off in lieu (TOIL) may be arranged by agreement with your manager.

---

## 5. Code of Conduct

All ClearCompliance personnel are expected to conduct themselves professionally, ethically, and respectfully. Our detailed Code of Conduct is maintained at `CODE_OF_CONDUCT.md` in the project repository root. All personnel must read and acknowledge this document during onboarding.

Key expectations include:

- Treat all colleagues, clients, and stakeholders with respect and dignity
- Maintain a harassment-free, inclusive workplace
- Act honestly and with integrity in all professional dealings
- Avoid conflicts of interest and disclose any potential conflicts promptly
- Comply with all applicable Australian laws and regulations
- Protect company and client assets and information
- Report any breaches of conduct through the grievance procedure (Section 12)

---

## 6. Information Security Responsibilities

ClearCompliance processes sensitive financial data including PAYGW withholding amounts, GST calculations, BAS preparation data, TFN-adjacent information, and bank account details. Every team member has a personal responsibility to protect this data. The full Information Security Policy is documented as ISP-001.

### 6.1 Acceptable Use of Company Systems

All use of ClearCompliance systems — including development environments, cloud infrastructure, source code repositories, communication tools, and databases — must be for legitimate business purposes. The Acceptable Use Policy (AUP-001) details permitted and prohibited activities. Key obligations:

- Do not use company systems for personal projects or unauthorised purposes
- Do not install unapproved software on company devices
- Do not access, copy, or exfiltrate client data except as required for your role
- Do not share system credentials or access tokens with anyone
- Report any suspected misuse of systems immediately

### 6.2 Password and Authentication Requirements

- Use unique, strong passwords (minimum 12 characters) for all company systems
- Enable multi-factor authentication (MFA) on all accounts that support it — this is mandatory for GitHub, AWS, cloud services, and email
- Never share passwords, API keys, or access tokens
- Use a company-approved password manager
- Never commit secrets, credentials, or API keys to source code repositories
- Report any suspected credential compromise immediately

### 6.3 Data Handling Obligations

- Handle all client data in accordance with its classification level (Confidential, Internal, or Public) as defined in ISP-001
- Never store client data on personal devices, USB drives, or unapproved cloud services
- Tax File Numbers (TFNs) and bank account details require Confidential handling at all times — refer to the TFN Handling Policy (TFN-001)
- Use encrypted channels for transmitting sensitive data
- Delete or securely destroy data when no longer required, in accordance with the Data Retention Policy

### 6.4 Incident Reporting Duty

Every team member is obligated to report security incidents, suspected breaches, and near-misses. There is no penalty for reporting in good faith — even if the incident was caused by your own action.

Report immediately if you observe or suspect:
- Unauthorised access to systems or data
- Phishing attempts or social engineering
- Lost or stolen devices containing company data
- Accidental data exposure or misconfiguration
- Suspicious system behaviour or unknown processes
- Any violation of security policies

Report to: the CISO or Incident Response Lead, via the incident reporting procedure documented in the Incident Response Plan.

### 6.5 Clean Desk and Screen Lock

- Lock your screen when leaving your workstation unattended (Windows: Win+L, macOS: Cmd+Ctrl+Q)
- Do not leave sensitive documents, printouts, or notes visible in shared or public spaces
- In co-working or public environments, use a privacy screen on your laptop
- Ensure whiteboards with sensitive information are erased after use

---

## 7. Confidentiality and Intellectual Property

### 7.1 Confidentiality

All information relating to ClearCompliance's business operations, clients, technology, financials, and strategy is confidential unless explicitly designated otherwise. This obligation:

- Survives the termination of your employment or engagement
- Covers verbal, written, electronic, and visual information
- Applies to information learned directly or indirectly through your role

You must not disclose confidential information to any person outside ClearCompliance without prior written authorisation, except where required by law.

All personnel are required to sign a Confidentiality and Non-Disclosure Agreement (NDA) as part of onboarding. Contractors and consultants must sign before receiving any system access.

### 7.2 Intellectual Property

All work product created by ClearCompliance personnel during the course of their engagement — including source code, documentation, designs, inventions, processes, and ideas relating to ClearCompliance's business — is the exclusive property of ClearCompliance Pty Ltd.

This includes:
- Code committed to ClearCompliance repositories
- Architecture designs and technical specifications
- Documentation, policies, and process descriptions
- Inventions, methods, and algorithms developed using company time or resources

Where required, personnel must execute IP assignment agreements to formalise this transfer.

### 7.3 Open Source

ClearCompliance uses open-source software components. Contributions to external open-source projects during work hours or using company resources require prior approval from the Engineering Lead. Do not incorporate open-source code with incompatible licences (e.g. AGPL) into the ClearCompliance codebase without review.

---

## 8. Security Awareness Training

All ClearCompliance personnel must complete mandatory security awareness training as specified in the Security Awareness Training Programme (SAT-001).

### 8.1 Requirements

| Training | Timing | Audience |
|----------|--------|----------|
| New starter security induction | Within 2 weeks of start date | All personnel |
| Annual security refresher | Annually from start date | All personnel |
| Secure development practices | Annually | Engineering personnel |
| Privacy and data handling | Annually | All personnel |
| Ad-hoc training | After incidents or policy changes | Affected personnel |

### 8.2 Assessment

Each training module concludes with a knowledge assessment. A minimum pass mark of 80% is required. Personnel who do not pass must retake the training within 14 days.

### 8.3 Non-Compliance

Failure to complete mandatory training within the required timeframe may result in:
- Suspension of system access until training is completed
- Escalation to the personnel's manager
- Disciplinary action for repeated non-compliance

Training completion is tracked in the Competency Matrix (CMX-001).

---

## 9. Leave Entitlements

ClearCompliance provides leave entitlements in accordance with the Fair Work Act 2009 and the National Employment Standards (NES). The following are minimum entitlements for full-time employees; part-time employees receive pro-rata entitlements:

| Leave Type | Entitlement | Notes |
|------------|-------------|-------|
| Annual leave | 4 weeks (20 days) per year | Accrues progressively; may be taken by agreement |
| Personal/carer's leave | 10 days per year | Accrues progressively; evidence may be required for absences >2 consecutive days |
| Compassionate leave | 2 days per occasion | Paid leave for death or life-threatening illness of an immediate family member |
| Parental leave | Up to 12 months unpaid | Plus government-funded Paid Parental Leave if eligible |
| Long service leave | Per applicable state/territory legislation | Typically 8.67 weeks after 10 years of continuous service |
| Family and domestic violence leave | 10 days paid per year | In accordance with Fair Work Amendment (Paid Family and Domestic Violence Leave) Act 2022 |
| Community service leave | As required | Jury duty (first 10 days paid, except for first day), emergency management volunteering |
| Public holidays | Gazetted public holidays | National and applicable state/territory holidays |

Casual employees receive casual loading (typically 25%) in lieu of paid leave entitlements, except for family and domestic violence leave and community service leave, which apply to all employees.

Leave requests should be submitted to your manager with reasonable notice. ClearCompliance will not unreasonably refuse leave requests.

---

## 10. Performance and Development

### 10.1 Performance Reviews

ClearCompliance conducts performance reviews [INPUT REQUIRED: specify frequency, e.g. quarterly, bi-annually, or annually]. Reviews assess:

- Achievement of role objectives and key results
- Technical competency and skill development
- Adherence to company values and conduct expectations
- Contribution to team and organisational goals

### 10.2 Professional Development

ClearCompliance supports ongoing professional development. Personnel may access:

- Relevant training courses and certifications (subject to budget approval)
- Conference attendance
- Time for self-directed learning during work hours (by agreement)
- Mentoring and knowledge-sharing within the team

---

## 11. Work Health and Safety

### 11.1 Obligations

ClearCompliance is committed to providing a safe and healthy working environment in accordance with the Work Health and Safety Act 2011 (Cth) and applicable state/territory WHS legislation.

As a primarily remote-first software company, key WHS considerations include:

- Ergonomic home office setup — ClearCompliance will provide guidance and, where possible, equipment to support safe home working
- Mental health and wellbeing — excessive hours, isolation, and high-pressure deadlines are recognised psychosocial hazards
- Screen time management — regular breaks are encouraged
- Incident reporting — all work-related injuries, illnesses, or near-misses must be reported immediately

### 11.2 Employee Assistance

ClearCompliance provides access to an Employee Assistance Programme (EAP) offering confidential counselling and support services. [INPUT REQUIRED: EAP provider details, or note "To be established"]

### 11.3 Right to Disconnect

In accordance with the Fair Work Amendment (Right to Disconnect) provisions, employees are not required to monitor, read, or respond to work-related communications outside of their working hours, except in genuine emergency situations or where on-call obligations apply.

---

## 12. Grievance and Complaint Procedure

### 12.1 Scope

This procedure applies to workplace grievances including but not limited to:
- Interpersonal conflicts or disputes
- Allegations of bullying, harassment, or discrimination
- Concerns about unfair treatment or working conditions
- Disagreements about the application of policies

### 12.2 Procedure

**Step 1 — Informal Resolution**
Where appropriate and safe, raise the matter directly with the person involved. Many workplace issues can be resolved through respectful, direct conversation.

**Step 2 — Formal Complaint**
If informal resolution is not appropriate or has not resolved the matter, submit a written complaint to [INPUT REQUIRED: designated grievance contact, e.g. founder, HR representative, or external service]. Include:
- Description of the issue
- Dates, times, and people involved
- Any steps already taken to resolve the matter
- Desired outcome

**Step 3 — Investigation**
The complaint will be acknowledged within 2 business days. An investigation will be conducted impartially and confidentially. All parties will have an opportunity to respond.

**Step 4 — Outcome**
The outcome of the investigation will be communicated to all parties. Outcomes may include mediation, procedural changes, formal warnings, or other appropriate action.

**Step 5 — External Resolution**
If the matter is not resolved satisfactorily, the employee may seek external assistance from the Fair Work Commission, the Australian Human Rights Commission, or relevant state/territory bodies.

### 12.3 No Retaliation

ClearCompliance will not tolerate retaliation against any person who raises a grievance or complaint in good faith. Retaliation is itself a disciplinary matter.

---

## 13. Disciplinary Process

### 13.1 Purpose

This process ensures that performance or conduct issues are addressed fairly, consistently, and with procedural fairness.

### 13.2 Progressive Discipline

Unless the matter constitutes serious misconduct warranting immediate termination, ClearCompliance follows a progressive discipline approach:

| Step | Action | Documentation |
|------|--------|---------------|
| 1 | Verbal counselling | File note |
| 2 | First written warning | Formal letter; improvement plan with measurable objectives and timeframe |
| 3 | Final written warning | Formal letter; clear statement that further issues may result in termination |
| 4 | Termination | Formal letter; notice period as per employment agreement (or payment in lieu) |

At each step, the employee will be informed of the specific concern, given an opportunity to respond, and may have a support person present.

### 13.3 Serious Misconduct

The following may result in immediate termination without the progressive discipline steps:
- Theft, fraud, or dishonesty
- Deliberate breach of information security policies resulting in data exposure
- Deliberate unauthorised access to client data
- Physical violence or serious harassment
- Being under the influence of drugs or alcohol at work
- Wilful damage to company or client property
- Any conduct constituting a criminal offence related to the employment

---

## 14. Termination and Exit

### 14.1 Notice Periods

Notice periods for termination by either party are as specified in your employment agreement, and at a minimum comply with the Fair Work Act 2009 NES requirements.

### 14.2 Exit Checklist

Upon termination or end of engagement, the following must be completed:

| Item | Responsibility | Timeline |
|------|---------------|----------|
| Return all company equipment (laptop, monitors, peripherals) | Departing employee | Last day |
| Return any physical access cards or keys | Departing employee | Last day |
| Revoke all system access (GitHub, AWS, database, email, Slack) | CISO / IT | Within 4 hours of last day |
| Revoke API keys and personal access tokens | CISO / IT | Within 4 hours of last day |
| Disable SSO and remove from all SaaS platforms | CISO / IT | Within 4 hours of last day |
| Transfer ownership of shared documents and repositories | Departing employee + manager | Before last day |
| Knowledge transfer sessions for critical work | Departing employee + manager | During notice period |
| Confirm deletion of company data from personal devices | Departing employee | Last day (written confirmation) |
| Exit interview (optional but encouraged) | HR / manager | During final week |
| Final pay and entitlements calculation | HR / Finance | Per Fair Work requirements |
| Remind departing personnel of ongoing confidentiality obligations | HR | Last day |

### 14.3 Access Revocation

All system access must be revoked within 4 hours of the effective termination date. This includes:

- GitHub organisation membership and repository access
- AWS IAM accounts and console access
- Database credentials and connection strings
- Email and communication platform accounts
- VPN and remote access credentials
- Any third-party SaaS accounts provisioned for the role

The access revocation is logged in the audit trail and confirmed by the CISO. See also the Personnel Security Policy (PSP-001) offboarding procedures.

---

## 15. Whistleblower Protections

### 15.1 Legal Framework

ClearCompliance complies with the whistleblower protection provisions of the Corporations Act 2001 (Cth), Part 9.4AAA, and the Taxation Administration Act 1953 (Cth), Part IVA.

### 15.2 Who Can Make a Disclosure

An eligible whistleblower includes any current or former:
- Employee (full-time, part-time, or casual)
- Contractor or subcontractor, or an employee of a contractor
- Officer or director
- Associate of ClearCompliance
- Spouse, relative, or dependant of any of the above

### 15.3 What Can Be Reported

A qualifying disclosure relates to conduct that:
- Is illegal, dishonest, or fraudulent
- Constitutes an offence against Commonwealth law
- Represents a danger to the public or the financial system
- Constitutes a breach of company policy where the breach is serious
- Is prescribed by regulation

Personal work-related grievances are generally not covered unless they also involve the matters above, or are made to a legal practitioner.

### 15.4 How to Report

Disclosures may be made to:
- An eligible recipient within ClearCompliance: [INPUT REQUIRED: designated whistleblower contact]
- ASIC, APRA, or a prescribed Commonwealth body
- A legal practitioner for the purpose of obtaining advice about the whistleblower provisions
- In limited circumstances, to a journalist or parliamentarian (emergency disclosure) — seek legal advice first

### 15.5 Protections

Whistleblowers who make qualifying disclosures are protected from:
- Termination or demotion
- Harassment, intimidation, or victimisation
- Damage to property or reputation
- Any other detriment

ClearCompliance will take all reasonable steps to protect the identity of the whistleblower. Breach of confidentiality regarding a whistleblower's identity is a criminal offence.

### 15.6 Investigation

All qualifying disclosures will be investigated promptly, fairly, and confidentially. The whistleblower will be informed of the outcome to the extent possible without compromising the investigation.

---

## 16. Key Policies Referenced

This handbook should be read in conjunction with the following ClearCompliance policies and documents:

| Document | ID | Summary |
|----------|----|---------|
| Information Security Policy | ISP-001 | Overarching information security framework |
| Risk Management Framework | RMF-001 | Risk identification, assessment, and treatment |
| Acceptable Use Policy | AUP-001 | Permitted and prohibited use of company systems |
| Privacy Policy | PP-001 | Personal information handling under the Privacy Act 1988 |
| Personnel Security Policy | PSP-001 | Pre-employment screening, onboarding, offboarding |
| Secure SDLC Policy | SDLC-001 | Secure software development lifecycle |
| Security Awareness Training Programme | SAT-001 | Mandatory training schedule and content |
| Competency Matrix | CMX-001 | Role-based competency requirements |
| TFN Handling Policy | TFN-001 | Tax File Number data handling obligations |
| Data Handling Policy | DHP-001 | Data classification and handling procedures |
| Terms of Use | TOU-001 | Platform terms of use |
| Code of Conduct | CODE_OF_CONDUCT.md | Behavioural expectations |
| Incident Response Plan | IRP-001 | Security incident detection, response, and recovery |

---

## 17. Acknowledgement

All personnel must acknowledge receipt and understanding of this handbook during onboarding. A signed acknowledgement will be retained on file.

By commencing employment or engagement with ClearCompliance Pty Ltd, you agree to comply with the policies and procedures outlined in this handbook and the referenced documents.

---

*ClearCompliance Pty Ltd | ABN [INPUT REQUIRED: company ABN] | Australian Tax Compliance, Simplified*
