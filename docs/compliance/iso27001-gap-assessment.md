# ISO 27001:2022 Gap Assessment

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** Content verified

**Standard:** ISO/IEC 27001:2022
**GitHub Issue:** #72
**Status:** In Progress

---

## Clause-by-Clause Assessment

### Clause 4: Context of the Organisation

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 4.1 | Understanding the organisation and its context | Partial | System overview docs | Formal context analysis needed |
| 4.2 | Understanding needs and expectations of interested parties | Partial | Stakeholder references in docs | Formal stakeholder register needed |
| 4.3 | Determining scope of the ISMS | Partial | Architecture docs | Formal ISMS scope statement needed |
| 4.4 | Information security management system | Partial | Policies exist | Formal ISMS process documentation needed |

### Clause 5: Leadership

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 5.1 | Leadership and commitment | Partial | Executive docs | Formal management commitment statement |
| 5.2 | Information security policy | Implemented | security-architecture.md, access-policy.md | None |
| 5.3 | Organisational roles, responsibilities and authorities | Partial | RBAC docs | Formal ISMS roles assignment |

### Clause 6: Planning

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 6.1 | Actions to address risks and opportunities | Implemented | risk-assessment.md | None |
| 6.2 | Information security objectives | Partial | Referenced in docs | Formal measurable objectives needed |
| 6.3 | Planning of changes | Implemented | change-management.md | None |

### Clause 7: Support

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 7.1 | Resources | Partial | Team structure | Formal resource allocation |
| 7.2 | Competence | Partial | ClearLearn module | Formal competency records |
| 7.3 | Awareness | Partial | ClearLearn courses | Formal awareness programme |
| 7.4 | Communication | Partial | Incident response plan | Formal communication plan |
| 7.5 | Documented information | Implemented | 115+ docs in docs/ | None |

### Clause 8: Operation

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 8.1 | Operational planning and control | Implemented | Runbooks, deployment docs | None |
| 8.2 | Information security risk assessment | Implemented | risk-assessment.md | None |
| 8.3 | Information security risk treatment | Implemented | Controls documented | None |

### Clause 9: Performance Evaluation

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 9.1 | Monitoring, measurement, analysis and evaluation | Partial | Monitoring docs | Formal metrics programme |
| 9.2 | Internal audit | Not Started | — | Internal audit programme needed |
| 9.3 | Management review | Not Started | — | Management review process needed |

### Clause 10: Improvement

| Sub-clause | Requirement | Status | Evidence | Gap |
|-----------|-------------|--------|----------|-----|
| 10.1 | Continual improvement | Partial | Tech debt tracking | Formal improvement process |
| 10.2 | Nonconformity and corrective action | Partial | Incident response | Formal corrective action process |

---

## Annex A Controls Summary

See [ISO 27001 Statement of Applicability](iso27001-soa.md) for full control mapping.

| Control Area | Controls | Implemented | Partial | Not Started |
|-------------|----------|-------------|---------|-------------|
| A.5 Organisational | 8 | 5 | 3 | 0 |
| A.6 People | 4 | 2 | 2 | 0 |
| A.7 Physical | 4 | 0 | 1 | 3 |
| A.8 Technological | 14 | 10 | 3 | 1 |

---

## Remediation Tracker

| Gap ID | Clause | Description | Priority | Status |
|--------|--------|-------------|----------|--------|
| G-01 | 4.1 | Formal context analysis | Medium | Open |
| G-02 | 4.2 | Stakeholder register | Medium | Open |
| G-03 | 4.3 | ISMS scope statement | High | Open |
| G-04 | 9.2 | Internal audit programme | High | Open |
| G-05 | 9.3 | Management review process | High | Open |

*All gaps owned by CTO or Compliance. Target dates: TBD.*

---

## Related Documents

- [ISO 27001 SoA](iso27001-soa.md)
- [Certification Status](../assurance/certification-status.md)
- [Asset Register](../governance/asset-register.md)
