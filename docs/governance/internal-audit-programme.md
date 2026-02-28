# Internal Audit Programme

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** IAP-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document establishes the internal audit programme for the ClearCompliance Information Security Management System (ISMS) in accordance with ISO/IEC 27001:2022 Clause 9.2. The programme ensures that the ISMS is effectively implemented, maintained, and conforms to the organisation's own requirements and the requirements of ISO 27001:2022.

The internal audit programme provides:
- Systematic evaluation of ISMS conformity and effectiveness
- Identification of nonconformities and opportunities for improvement
- Assurance to management that controls are operating as intended
- Input to management reviews (MRR-001) and continual improvement

**Related documents:**
- ISMS Scope Statement (ISMS-001) -- defines what is auditable
- Information Security Policy (ISP-001) -- policy requirements to audit against
- Risk Treatment Plan (RTP-001) -- treatment controls to verify
- Information Security Objectives (ISO-001) -- objectives achievement to assess
- Management Review Records (MRR-001) -- destination for audit findings
- Security Metrics Report (SMR-001) -- metrics supporting audit evidence

---

## 2. Audit Programme Objectives

### 2.1 Primary Objectives

1. **Conformity verification**: Confirm that the ISMS conforms to ISO 27001:2022 requirements (Clauses 4-10) and applicable Annex A controls as defined in the Statement of Applicability (ISO-SOA-001)
2. **Effectiveness evaluation**: Assess whether implemented controls are achieving their intended objectives and reducing risks to acceptable levels
3. **Gap identification**: Identify nonconformities, weaknesses, and areas where controls are absent or inadequate
4. **Improvement enablement**: Provide actionable findings that drive continual improvement of the ISMS
5. **Certification readiness**: Build audit evidence and organisational readiness for future ISO 27001 certification

### 2.2 Programme Scope

The audit programme covers:
- All ISO 27001:2022 clauses (4 through 10)
- All applicable Annex A controls as defined in ISO-SOA-001
- All systems, processes, and personnel within the ISMS scope (ISMS-001)
- All governance documentation in `docs/governance/`, `docs/compliance/`, `docs/assurance/`, and `docs/audit/`
- Technical controls implemented in the APGMS codebase and infrastructure

---

## 3. Audit Types

| Type | Description | Conducted By | Frequency |
|------|-------------|-------------|-----------|
| **Internal compliance audit** | Systematic review of ISMS documentation, processes, and records against ISO 27001 requirements | Internal CISO or qualified contractor | Quarterly (as per schedule) |
| **Technical security audit** | Hands-on review of technical controls: code review, configuration assessment, security testing | Engineering Lead or external security consultant | Semi-annually |
| **Process audit** | Observation and interview-based assessment of operational processes (incident response, change management, access provisioning) | CISO or qualified contractor | Annually per process |
| **Third-party audit** | Independent assessment by external auditor or certification body | External auditor | Annually (from Year 2) |
| **Ad-hoc audit** | Triggered by incidents, significant changes, or management request | Assigned by CISO | As needed |

---

## 4. Three-Year Rolling Audit Schedule

### 4.1 Coverage Plan (2026-2028)

The following schedule ensures all ISO 27001 clauses and Annex A control groups are audited at least once within each 3-year cycle, with higher-risk areas audited more frequently.

| Area | ISO Reference | Risk Priority | Year 1 (2026) | Year 2 (2027) | Year 3 (2028) |
|------|--------------|---------------|---------------|---------------|---------------|
| **ISMS context and scope** | Clause 4 | Medium | Q1 | -- | Q1 |
| **Leadership and commitment** | Clause 5 | Medium | Q1 | -- | Q2 |
| **Risk management and planning** | Clause 6 | High | Q2 | Q2 | Q2 |
| **Support (resources, competence, awareness)** | Clause 7 | Medium | Q3 | -- | Q3 |
| **Operational planning and control** | Clause 8 | High | Q2 | Q3 | Q1 |
| **Performance evaluation** | Clause 9 | Medium | Q4 | -- | Q4 |
| **Improvement** | Clause 10 | Medium | Q4 | Q4 | Q2 |
| **Organisational controls** | A.5 | High | Q1, Q3 | Q1, Q3 | Q1, Q3 |
| **People controls** | A.6 | Medium | Q3 | Q1 | Q3 |
| **Physical controls** | A.7 | Low | Q4 | -- | Q4 |
| **Technological controls** | A.8 | High | Q1, Q2 | Q2, Q4 | Q1, Q3 |
| **Access control and identity** | A.5.15-A.5.18, A.8.2-A.8.5 | High | Q1 | Q1, Q3 | Q1 |
| **Cryptographic controls** | A.8.24 | High | Q1 | Q3 | Q1 |
| **SDLC and change management** | A.8.25-A.8.33 | High | Q3 | Q1 | Q3 |
| **Incident response** | A.5.24-A.5.28 | High | Q2 | Q2 | Q2 |
| **Business continuity** | A.5.29-A.5.30 | Medium | Q4 | Q2 | Q4 |
| **Data protection and privacy** | A.5.34, A.8.10-A.8.12 | High | Q2 | Q4 | Q2 |
| **Supplier management** | A.5.19-A.5.23 | Medium | Q3 | Q1 | Q3 |

### 4.2 Year 1 (2026) Detailed Schedule

#### Q1 2026 (January-March): Access Control and Cryptography

| Audit ID | Area | ISO Reference | Scope | Auditor | Target Date |
|----------|------|--------------|-------|---------|-------------|
| AUD-2026-Q1-01 | ISMS establishment | Clause 4, 5 | Verify ISMS scope, context analysis, leadership commitment, policy approval | CISO | Mar 2026 |
| AUD-2026-Q1-02 | Access control | A.5.15-A.5.18, A.8.2-A.8.5 | RBAC implementation (6 roles, 49 actions); tenant isolation (34 models); JWT authentication; refresh token security | External consultant | Mar 2026 |
| AUD-2026-Q1-03 | Cryptographic controls | A.8.24 | Ed25519 evidence signing; SHA-256 hashing; bcrypt password storage; TLS configuration; key management practices | External consultant | Mar 2026 |
| AUD-2026-Q1-04 | Information security policies | A.5.1-A.5.4 | Review all governance documents for completeness, currency, and approval | CISO | Mar 2026 |

#### Q2 2026 (April-June): Risk Management and Incident Response

| Audit ID | Area | ISO Reference | Scope | Auditor | Target Date |
|----------|------|--------------|-------|---------|-------------|
| AUD-2026-Q2-01 | Risk management | Clause 6.1, 8.2, 8.3 | Risk assessment methodology; risk register completeness; treatment plan progress; risk acceptance decisions | CISO | Jun 2026 |
| AUD-2026-Q2-02 | Incident response | A.5.24-A.5.28 | IR plan effectiveness; severity classification; escalation procedures; evidence collection; post-incident review process | External consultant | Jun 2026 |
| AUD-2026-Q2-03 | Data protection | A.5.34, A.8.10-A.8.12 | Privacy controls; TFN handling; data minimisation; retention policy enforcement; NDB readiness | CISO | Jun 2026 |
| AUD-2026-Q2-04 | Operational planning | Clause 8.1 | Deployment procedures; environment management; configuration control; documented operating procedures | Engineering Lead | Jun 2026 |

#### Q3 2026 (July-September): SDLC and Change Management

| Audit ID | Area | ISO Reference | Scope | Auditor | Target Date |
|----------|------|--------------|-------|---------|-------------|
| AUD-2026-Q3-01 | Secure SDLC | A.8.25-A.8.33 | Code review process; CI/CD pipeline security gates; test coverage; security testing (CodeQL, Snyk, etc.); deployment controls | External consultant | Sep 2026 |
| AUD-2026-Q3-02 | Change management | A.8.32 | Change classification; approval workflows; emergency change procedures; change records; rollback capability | CISO | Sep 2026 |
| AUD-2026-Q3-03 | Supplier management | A.5.19-A.5.23 | Vendor security assessment process; AWS shared responsibility; Anthropic data processing; dependency management | CISO | Sep 2026 |
| AUD-2026-Q3-04 | Security awareness | A.6.3, Clause 7 | ClearLearn training completion; personnel competence records; security awareness effectiveness | CISO | Sep 2026 |

#### Q4 2026 (October-December): BCP/DR and Performance Evaluation

| Audit ID | Area | ISO Reference | Scope | Auditor | Target Date |
|----------|------|--------------|-------|---------|-------------|
| AUD-2026-Q4-01 | Business continuity | A.5.29-A.5.30 | DR/BCP plan adequacy; DR test results; backup verification; RTO/RPO achievement; BIA currency | External consultant | Dec 2026 |
| AUD-2026-Q4-02 | Performance evaluation | Clause 9 | Metrics programme effectiveness; management review completeness; audit programme execution; objectives achievement | CISO | Dec 2026 |
| AUD-2026-Q4-03 | Improvement | Clause 10 | Corrective action effectiveness; nonconformity closure; continual improvement evidence; lessons learned incorporation | CISO | Dec 2026 |
| AUD-2026-Q4-04 | Physical controls | A.7 | Cloud provider physical security reliance; shared responsibility model verification; physical security statement adequacy | CISO | Dec 2026 |

---

## 5. Auditor Requirements

### 5.1 Independence

ISO 27001:2022 Clause 9.2 requires auditors to be objective and impartial. Given ClearCompliance's current size as an early-stage startup:

| Audit Type | Independence Approach |
|------------|----------------------|
| **Internal compliance audit** | CISO conducts audits of areas they do not directly manage; for areas under CISO responsibility, an external qualified contractor is engaged |
| **Technical security audit** | External security consultant or penetration testing firm; Engineering Lead may conduct preliminary self-assessment only |
| **Process audit** | Cross-functional: CISO audits engineering processes; Engineering Lead audits governance processes |
| **Third-party audit** | Fully independent external auditor from a recognised certification body or audit firm |

### 5.2 Auditor Qualifications

| Role | Minimum Qualifications |
|------|----------------------|
| **Internal auditor (CISO)** | ISO 27001 Lead Auditor training (or equivalent); understanding of ClearCompliance ISMS; 2+ years security experience |
| **External consultant** | ISO 27001 Lead Auditor certification (IRCA or equivalent); experience in SaaS/cloud security; Australian regulatory knowledge preferred |
| **External audit firm** | Accredited by JAS-ANZ or equivalent; ISO 27001 certification capability; professional indemnity insurance |

### 5.3 Planned Auditor Assignments

| Quarter | Internal Auditor | External Support |
|---------|-----------------|-----------------|
| Q1 2026 | CISO | [INPUT REQUIRED: External security consultant name/firm for access control and crypto audit] |
| Q2 2026 | CISO + Engineering Lead | [INPUT REQUIRED: External consultant for incident response audit] |
| Q3 2026 | CISO | [INPUT REQUIRED: External consultant for SDLC audit] |
| Q4 2026 | CISO | [INPUT REQUIRED: External consultant for BCP/DR audit] |

---

## 6. Audit Procedure

### 6.1 Phase 1: Planning (2-3 weeks before audit)

| Step | Activity | Responsibility | Output |
|------|----------|---------------|--------|
| 1.1 | Confirm audit scope and objectives from schedule | CISO | Audit scope statement |
| 1.2 | Identify applicable requirements (ISO clauses, Annex A controls, policies) | Auditor | Audit criteria checklist |
| 1.3 | Review previous audit findings and corrective actions | Auditor | Prior findings status |
| 1.4 | Prepare audit plan (dates, interviews, evidence requests) | Auditor | Audit plan |
| 1.5 | Notify auditees and schedule interviews | CISO | Calendar invitations |
| 1.6 | Gather pre-audit documentation | Auditee | Document package |

### 6.2 Phase 2: Fieldwork (1-2 weeks)

| Step | Activity | Responsibility | Output |
|------|----------|---------------|--------|
| 2.1 | Opening meeting: confirm scope, plan, logistics | Auditor + CISO | Opening meeting minutes |
| 2.2 | Document review: policies, procedures, records | Auditor | Document review notes |
| 2.3 | Technical testing: configuration review, control testing | Auditor | Technical test results |
| 2.4 | Interviews: process owners, operators, management | Auditor | Interview notes |
| 2.5 | Evidence collection: screenshots, logs, exports | Auditor | Evidence pack |
| 2.6 | Finding identification and preliminary classification | Auditor | Draft findings |

### 6.3 Phase 3: Reporting (1 week after fieldwork)

| Step | Activity | Responsibility | Output |
|------|----------|---------------|--------|
| 3.1 | Draft audit report with findings and evidence | Auditor | Draft report |
| 3.2 | Review draft with auditees for factual accuracy | Auditor + Auditee | Reviewed draft |
| 3.3 | Finalise audit report | Auditor | Final audit report |
| 3.4 | Closing meeting: present findings, agree corrective actions | Auditor + CISO + Auditees | Closing meeting minutes |
| 3.5 | Distribute report to management | CISO | Distribution record |

### 6.4 Phase 4: Follow-Up (ongoing until closure)

| Step | Activity | Responsibility | Output |
|------|----------|---------------|--------|
| 4.1 | Develop corrective action plans for all NC findings | Auditee (process owner) | Corrective action plans |
| 4.2 | CISO approves corrective action plans and timelines | CISO | Approved plans |
| 4.3 | Implement corrective actions | Auditee | Implementation evidence |
| 4.4 | Verify corrective action effectiveness | Auditor | Verification record |
| 4.5 | Close findings in corrective action register | CISO | Updated register |
| 4.6 | Report closure status at next management review | CISO | MRR-001 input |

---

## 7. Findings Classification

### 7.1 Categories

| Classification | Code | Definition | SLA for Corrective Action |
|----------------|------|------------|--------------------------|
| **Major Nonconformity** | NC-MAJ | Absence or complete failure of a required control; systematic non-implementation of a policy or procedure; any finding that could lead to a security breach or regulatory non-compliance | 30 calendar days |
| **Minor Nonconformity** | NC-MIN | Isolated or partial failure of a control; control exists but is not consistently followed or is incompletely documented | 60 calendar days |
| **Observation** | OBS | Control is implemented but could be strengthened; potential for future nonconformity if not addressed; area of concern not yet a nonconformity | 90 calendar days (advisory) |
| **Opportunity for Improvement** | OFI | Suggestion for enhancing effectiveness or efficiency of an existing control; best practice recommendation | No SLA (tracked for consideration) |

### 7.2 Severity Assessment Criteria

| Factor | Major NC Indicators | Minor NC Indicators |
|--------|--------------------|--------------------|
| **Scope** | Affects multiple processes or controls | Isolated to single process or instance |
| **Repetition** | Recurring finding from previous audit | First-time finding |
| **Impact** | Could lead to data breach, regulatory failure, or significant security incident | Limited security impact; operational inconvenience |
| **Root cause** | Systemic (missing process, inadequate training, design flaw) | Incidental (human error, oversight, documentation gap) |
| **Standard reference** | Mandatory "shall" requirement not met | Recommended practice not fully implemented |

---

## 8. Corrective Action Tracking Template

### 8.1 Individual Finding Record

```
┌────────────────────────────────────────────────────────────┐
│ AUDIT FINDING RECORD                                        │
├─────────────────┬──────────────────────────────────────────┤
│ Finding ID      │ [AUD-YYYY-QN-XX-FNN]                    │
│ Audit Reference │ [AUD-YYYY-QN-XX]                        │
│ Date Raised     │ [Date]                                   │
│ Classification  │ [NC-MAJ / NC-MIN / OBS / OFI]           │
│ ISO Reference   │ [Clause or Annex A control number]       │
│ Area Audited    │ [Area description]                       │
│ Auditor         │ [Name]                                   │
├─────────────────┴──────────────────────────────────────────┤
│ FINDING DESCRIPTION                                         │
│ [Detailed description of the nonconformity or observation, │
│  including evidence observed and requirement not met]       │
├────────────────────────────────────────────────────────────┤
│ ROOT CAUSE ANALYSIS                                         │
│ [Analysis of why the nonconformity occurred]                │
├────────────────────────────────────────────────────────────┤
│ CORRECTIVE ACTION PLAN                                      │
│ [Specific actions to address root cause and prevent         │
│  recurrence, with steps, owners, and dates]                 │
├─────────────────┬──────────────────────────────────────────┤
│ Action Owner    │ [Name / Role]                            │
│ Due Date        │ [Date - per SLA]                         │
│ Status          │ [Open / In Progress / Closed / Overdue]  │
│ Closure Date    │ [Date]                                   │
│ Verified By     │ [Auditor name and date]                  │
│ Effectiveness   │ [Effective / Not Effective / TBD]        │
└─────────────────┴──────────────────────────────────────────┘
```

### 8.2 Corrective Action Register

| Finding ID | Audit | Classification | ISO Ref | Description (Summary) | Owner | Due Date | Status | Closure Date | Verified |
|-----------|-------|---------------|---------|----------------------|-------|----------|--------|-------------|----------|
| | | | | | | | | | |

*This register is populated as findings are raised during audit execution.*

---

## 9. Reporting and Communication

### 9.1 Audit Report Structure

Each audit report shall contain:

1. **Report header**: Audit ID, date, scope, auditor, classification
2. **Executive summary**: Overall conformity assessment, finding counts by classification
3. **Scope and methodology**: What was audited, criteria used, methods applied
4. **Findings detail**: Individual finding records (Section 8.1 format)
5. **Positive observations**: Controls operating effectively (acknowledgement)
6. **Corrective action summary**: Actions required with owners and timelines
7. **Conclusion**: Auditor's overall assessment of ISMS effectiveness for the audited area
8. **Appendix**: Evidence references, interview log, document review log

### 9.2 Distribution

| Recipient | Report Type | Timing |
|-----------|------------|--------|
| CISO | Full report | Within 5 business days of closing meeting |
| CEO / Executive Leadership | Executive summary | Within 5 business days of closing meeting |
| Auditees (process owners) | Findings relevant to their area | Within 5 business days of closing meeting |
| Management review (MRR-001) | Summary for quarterly input | Per MRR-001 schedule |

---

## 10. Cross-Reference to Existing Audits

ClearCompliance has conducted several ad-hoc audits prior to establishing this formal programme. These audits provide baseline evidence and should be referenced in future audit planning:

| Document | Location | Date | Scope | Key Findings |
|----------|----------|------|-------|-------------|
| System Compliance Audit | `docs/audit/SYSTEM_COMPLIANCE_AUDIT.md` | 2026-02 | Full system compliance review | Comprehensive coverage of technical controls |
| Full Compliance Audit S10 | `docs/audit/FULL_COMPLIANCE_AUDIT_S10.md` | 2026-02 | Sprint 10 compliance verification | All sprint deliverables verified |
| Documentation Compliance Audit | `docs/audit/DOCUMENTATION_COMPLIANCE_AUDIT.md` | 2026-02 | Documentation completeness | 115+ documents; formatting standardisation needed |
| Control Catalogue Mapping | `docs/audit/A_CONTROL_CATALOGUE_MAPPING.md` | 2026-02 | Control inventory and mapping | Full control catalogue established |
| Gap Traceability Matrix | `docs/audit/B_GAP_TRACEABILITY_MATRIX.md` | 2026-02 | Gap identification and traceability | Gaps identified with remediation paths |
| Program Assurance Verdict | `docs/audit/H_PROGRAM_ASSURANCE_VERDICT.md` | 2026-02 | Overall programme assurance | Programme health assessment |
| ISO 27001 Gap Assessment | `docs/compliance/iso27001-gap-assessment.md` | 2026-02 | ISO 27001 clause-by-clause gaps | 5 High priority gaps identified (now addressed) |
| Quality Assurance Audit Report | `docs/assurance/audit-report.md` | 2026-02 | v1.43.0 QA audit | Overall PASS; 2,853+ tests; 0 failures |
| Risk Assessment | `docs/assurance/risk-assessment.md` | 2026-02 | 15 risks across 5 categories | 0 Critical/High residual; 9 Medium; 6 Low |

---

## 11. Programme Metrics

The effectiveness of the internal audit programme is measured through the following metrics (reported in SMR-001):

| Metric | Target | Measurement |
|--------|--------|-------------|
| Scheduled audits completed | 100% | Completed audits / planned audits per year |
| Audit findings closed within SLA | >= 90% | Findings closed within SLA / total findings |
| Major NC recurrence rate | 0% | Recurring major NCs / total major NCs |
| Time from finding to corrective action plan | <= 10 business days | Average days from finding raised to plan approved |
| Audit programme coverage | 100% of ISO clauses within 3-year cycle | Clauses audited / total applicable clauses |

---

## 12. Programme Governance

### 12.1 Programme Owner

The CISO is the overall owner of the internal audit programme and is responsible for:
- Maintaining the audit schedule
- Ensuring auditor independence and competence
- Reviewing and approving audit reports
- Tracking corrective actions to closure
- Reporting audit results to management review
- Updating the programme based on risk changes and audit outcomes

### 12.2 Annual Programme Review

At the Q4 management review each year, the audit programme is formally reviewed to:
- Assess programme effectiveness against objectives
- Update the 3-year rolling schedule for the next year
- Adjust audit frequency based on risk changes and findings
- Evaluate auditor performance and independence
- Confirm resource allocation for the next year

---

## Appendix A: Approval Record

| Role | Name | Signature | Date |
|------|------|-----------|------|
| CISO / Security Lead | [INPUT REQUIRED: Name] | | 2026-02-24 |
| CEO / Managing Director | [INPUT REQUIRED: Name] | | 2026-02-24 |

---

*This document was prepared in accordance with ISO/IEC 27001:2022 Clause 9.2 and supports the ClearCompliance ISMS internal audit programme.*
