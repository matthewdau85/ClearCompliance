# Nonconformity and Corrective Action Procedure

> **Last verified:** 25 February 2026 | **Codebase:** v1.37.0 | **Status:** New document

**Document ID:** NCA-001
**Version:** 1.0
**Classification:** Internal
**Owner:** CISO / Security Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-25
**Next Review:** 2026-08-25

---

## 1. Purpose

This procedure defines the process for identifying, documenting, investigating, and resolving nonconformities within the ClearCompliance Information Security Management System (ISMS). It ensures that corrective actions are taken to eliminate the causes of nonconformities and prevent recurrence, as required by ISO/IEC 27001:2022 Clause 10.2.

This procedure supports compliance with:

- **ISO 27001:2022 Clause 10.2** — Nonconformity and corrective action
- **ISO 27001:2022 Clause 10.1** — Continual improvement
- **SOC 2 CC4.2** — Monitoring of internal controls; remediation of deficiencies
- **ATO DSP OSF Domain D1** — Governance and risk management

---

## 2. Scope

This procedure applies to all nonconformities identified through:

- Internal audits (IAP-001)
- External audits and assessments
- Management reviews (MRR-001)
- Security incidents (IRP-001)
- Monitoring and measurement activities (SMR-001)
- Staff observations and reports
- Customer complaints or feedback
- Regulatory notifications or findings

---

## 3. Definitions

| Term | Definition |
|------|-----------|
| **Nonconformity (NC)** | Non-fulfilment of a requirement of the ISMS, including policies, procedures, controls, legal/regulatory requirements, or contractual obligations |
| **Observation (OBS)** | A finding that does not constitute a nonconformity but represents an opportunity for improvement or a potential future nonconformity |
| **Corrective Action** | Action to eliminate the cause of a nonconformity and prevent recurrence |
| **Root Cause** | The fundamental reason for the occurrence of a nonconformity |
| **Nonconformity Report (NCR)** | Formal documented record of a nonconformity, its investigation, and resolution |

---

## 4. Roles and Responsibilities

| Role | Responsibility |
|------|---------------|
| **CISO / Security Lead** | NCR register owner; assigns investigation owners; tracks resolution; reports to management review |
| **NCR Owner** | Investigates the nonconformity, identifies root cause, proposes and implements corrective action |
| **CEO / Managing Director** | Approves corrective actions with significant resource implications; reviews NCR status at management reviews |
| **Internal Auditor** | Identifies nonconformities during audits; verifies effectiveness of corrective actions |
| **All Personnel** | Report potential nonconformities to the CISO |

---

## 5. Procedure

### 5.1 Identification and Reporting

Any personnel member who identifies a potential nonconformity shall report it to the CISO via:

- Email to [INPUT REQUIRED: security/compliance email address]
- Incident reporting channel (for security-related nonconformities)
- Direct communication during audits or reviews

The CISO shall assess the report and determine whether it constitutes a nonconformity, an observation, or requires no action.

### 5.2 Classification

Nonconformities are classified by severity:

| Severity | Definition | Response Time |
|----------|-----------|---------------|
| **Major** | Significant failure of ISMS control, policy, or process. Absence of a required control. Systemic breakdown. Potential for material harm to information security. | Corrective action plan within 5 business days; resolution within 30 calendar days |
| **Minor** | Isolated or partial failure of a control. Single instance of non-compliance. Limited impact on information security. | Corrective action plan within 10 business days; resolution within 60 calendar days |
| **Observation** | Not a nonconformity. Opportunity for improvement. Potential future risk if not addressed. | Recorded in improvement register. Reviewed at next management review |

### 5.3 Nonconformity Report (NCR) Creation

For each confirmed nonconformity, the CISO creates an NCR using the template in Section 8. The NCR includes:

1. Unique NCR identifier (format: `NCR-YYYY-NNN`)
2. Date identified
3. Source (audit, incident, review, observation)
4. Description of the nonconformity
5. Affected ISMS clause, control, or policy
6. Severity classification (Major / Minor)
7. Assigned NCR Owner

### 5.4 Immediate Containment

If the nonconformity presents an immediate risk, the NCR Owner shall:

1. Take immediate action to control and contain the nonconformity
2. Mitigate the consequences of the nonconformity
3. Document all containment actions taken

### 5.5 Root Cause Analysis

The NCR Owner shall investigate the root cause of the nonconformity using one or more of the following techniques:

| Technique | When to Use |
|-----------|-------------|
| **5 Whys** | Simple, single-cause nonconformities |
| **Fishbone (Ishikawa) Diagram** | Complex nonconformities with multiple potential causes (People, Process, Technology, Environment) |
| **Timeline Analysis** | Incident-related nonconformities where sequence of events matters |
| **Barrier Analysis** | Control failures where existing safeguards were bypassed or insufficient |

The root cause analysis shall consider:

- Whether similar nonconformities exist or could exist elsewhere
- Whether the nonconformity is systemic or isolated
- What controls were in place and why they failed
- Whether the nonconformity was foreseeable

### 5.6 Corrective Action Planning

Based on the root cause analysis, the NCR Owner shall propose corrective actions that:

1. **Eliminate the root cause** — not just address the symptom
2. **Prevent recurrence** — ensure the same nonconformity cannot happen again
3. **Are proportionate** — to the severity and risk of the nonconformity
4. **Are measurable** — with clear success criteria

The corrective action plan shall include:

- Specific actions to be taken
- Responsible person(s)
- Required resources
- Target completion date
- Evidence of completion required
- Effectiveness verification method

### 5.7 Approval

| Severity | Approval Authority |
|----------|-------------------|
| Major | CEO / Managing Director (or delegate) |
| Minor | CISO / Security Lead |

### 5.8 Implementation

The NCR Owner implements the approved corrective actions and:

1. Documents all actions taken
2. Collects evidence of completion (screenshots, config changes, policy updates, test results)
3. Updates the NCR record with implementation details
4. Notifies the CISO upon completion

### 5.9 Effectiveness Verification

After the corrective action has been implemented and a reasonable period has elapsed (minimum 30 days for Major, 14 days for Minor), the CISO or internal auditor shall verify that:

1. The corrective action has been fully implemented
2. The root cause has been eliminated
3. The nonconformity has not recurred
4. No new risks have been introduced by the corrective action

Verification methods include:

- Follow-up audit of the affected area
- Review of monitoring data and metrics
- Testing or sampling
- Interviews with affected personnel

### 5.10 Closure

An NCR may be closed when:

1. Corrective actions have been fully implemented
2. Effectiveness has been verified
3. Evidence of completion is documented
4. The CISO (Minor) or CEO (Major) approves closure

If effectiveness verification fails, the NCR is reopened and the corrective action plan is revised.

---

## 6. NCR Register

The NCR Register is the central tracking mechanism for all nonconformities. It is maintained by the CISO and reviewed at each quarterly management review (MRR-001).

### 6.1 Register Summary

| NCR ID | Date | Source | Description | Severity | Owner | Status | Due Date |
|--------|------|--------|-------------|----------|-------|--------|----------|
| NCR-2026-001 | 2026-02-24 | Gap Assessment | No formal ISMS scope statement | Major | CISO | **Closed** | 2026-02-24 |
| NCR-2026-002 | 2026-02-24 | Gap Assessment | No management review process | Major | CISO | **Closed** | 2026-02-24 |
| NCR-2026-003 | 2026-02-24 | Gap Assessment | No formal security objectives | Major | CISO | **Closed** | 2026-02-24 |
| NCR-2026-004 | 2026-02-24 | Gap Assessment | No internal audit programme | Major | CISO | **Closed** | 2026-02-24 |
| NCR-2026-005 | 2026-02-24 | Gap Assessment | No security metrics programme | Minor | CISO | **Closed** | 2026-02-24 |
| NCR-2026-006 | 2026-02-24 | Gap Assessment | No formal risk treatment plan | Minor | CISO | **Closed** | 2026-02-24 |
| NCR-2026-007 | 2026-02-25 | Gap Assessment | No nonconformity procedure | Major | CISO | **Closed** | 2026-02-25 |
| NCR-2026-008 | 2026-02-25 | Gap Assessment | No ISMS communication plan | Major | CISO | **Closed** | 2026-02-25 |

### 6.2 Metrics

| Metric | Value |
|--------|-------|
| Total NCRs raised | 8 |
| Open Major | 0 |
| Open Minor | 0 |
| Closed | 8 |
| Average time to closure (Major) | <1 day |
| Average time to closure (Minor) | <1 day |
| Overdue | 0 |

---

## 7. Reporting and Escalation

### 7.1 Regular Reporting

The CISO shall report NCR status to the management review (MRR-001) quarterly, including:

- Number of NCRs raised, closed, and open
- Ageing analysis of open NCRs
- Trends and patterns
- Overdue corrective actions
- Effectiveness verification results

### 7.2 Escalation

| Condition | Escalation |
|-----------|-----------|
| Major NCR overdue by >10 business days | Escalate to CEO |
| Minor NCR overdue by >20 business days | Escalate to CEO |
| Pattern of recurring nonconformities | Report to management review with systemic analysis |
| NCR with regulatory implications | Notify legal counsel; assess notification obligations |

---

## 8. NCR Template

### Nonconformity Report

**NCR ID:** NCR-YYYY-NNN
**Date Identified:** [Date]
**Identified By:** [Name and role]
**Source:** [Audit / Incident / Review / Observation / Complaint]

---

**1. Nonconformity Description**

[Clear, factual description of the nonconformity. Include what was expected vs what was found. Reference the specific ISMS requirement, control, policy, or procedure that was not met.]

**Affected Requirement:** [ISO 27001 clause / Annex A control / Policy reference / Regulatory requirement]
**Severity:** [Major / Minor]

---

**2. Immediate Containment Actions**

| Action | Taken By | Date | Result |
|--------|----------|------|--------|
| | | | |

---

**3. Root Cause Analysis**

**Method Used:** [5 Whys / Fishbone / Timeline / Barrier Analysis]

[Document the analysis. For 5 Whys, list each why. For Fishbone, list causes under People, Process, Technology, Environment categories.]

**Root Cause:** [Concise statement of the fundamental cause]

**Similar Nonconformities Elsewhere?** [Yes/No — if yes, expand scope of corrective action]

---

**4. Corrective Action Plan**

| # | Action | Responsible | Target Date | Evidence Required | Status |
|---|--------|------------|-------------|-------------------|--------|
| 1 | | | | | Pending / In Progress / Complete |

**Resources Required:** [Budget, tools, external support, training]

---

**5. Approval**

| Role | Name | Signature | Date |
|------|------|-----------|------|
| NCR Owner | | | |
| Approver (CISO/CEO) | | | |

---

**6. Implementation Evidence**

[Attach or reference evidence: updated policies, configuration screenshots, test results, training records, etc.]

---

**7. Effectiveness Verification**

**Verification Date:** [Minimum 30 days after implementation for Major, 14 days for Minor]
**Verified By:** [Name and role — must be independent of NCR Owner]
**Verification Method:** [Audit / Review / Testing / Monitoring]

**Result:** [Effective / Not Effective — if not effective, reopen NCR]

**Evidence:** [Reference to verification evidence]

---

**8. Closure**

**Closed By:** [Name and role]
**Closure Date:** [Date]
**Approved By:** [CISO for Minor / CEO for Major]

---

## 9. Relationship to Other Documents

| Document | Relationship |
|----------|-------------|
| Internal Audit Programme (IAP-001) | Primary source of nonconformity identification |
| Management Review Records (MRR-001) | NCR status reported at each quarterly review |
| Risk Management Framework (RMF-001) | Nonconformities may indicate new or changed risks |
| Incident Response Plan (IRP-001) | Security incidents may generate nonconformities |
| Security Metrics Report (SMR-001) | Metrics may identify nonconformities |
| Information Security Objectives (ISO-001) | Failure to meet objectives generates nonconformities |
| ISMS Communication Plan (ICP-001) | Defines how NCR-related communications are handled |

---

## 10. Review History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-25 | CISO | Initial document; procedure established; gap assessment NCRs retrospectively documented |

---

*ClearCompliance Pty Ltd — Nonconformity and Corrective Action Procedure NCA-001 v1.0*
