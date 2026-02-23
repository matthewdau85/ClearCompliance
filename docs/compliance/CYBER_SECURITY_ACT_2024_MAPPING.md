# Cyber Security Act 2024 — Obligation Mapping

**Document ID:** CSA-001
**Version:** 1.0
**Date:** 24 February 2026
**Classification:** Internal — Compliance Mapping
**Legal Basis:** Cyber Security Act 2024 (Cth)

---

## 1. Overview

The Cyber Security Act 2024 introduces mandatory obligations for Australian entities regarding cyber security incidents. This document maps the Act's requirements to ClearCompliance's existing controls and identifies any gaps.

## 2. Key Obligations

### 2.1 Mandatory Cyber Incident Reporting (Part 2)

**Requirement:** Entities must report cyber security incidents to ASD/ACSC within 72 hours of becoming aware.

**Applicability:** Applies to ClearCompliance as an entity that stores and processes financial data for Australian businesses.

**Current Controls:**
- `SecurityAuditLog` model captures auth failures, rate limiting, suspicious requests (with risk scoring)
- `Incident` model tracks security events with status workflow
- `AiAnomalyAlert` model flags unusual patterns

**Gap:** No formal process to escalate security events to ASD/ACSC within 72 hours.

**Remediation:**
- Added ASD reporting step to Data Breach Response Plan (DBRP-001, Phase 3.2)
- Added `asdReportedAt` and `asdReferenceNumber` fields to Incident model
- Reporting threshold: any incident classified as HIGH or CRITICAL severity

### 2.2 Ransomware Payment Notification (Part 3)

**Requirement:** Entities must notify ASD before making a ransomware payment, or within 72 hours after if pre-notification not feasible.

**Applicability:** Applies if ClearCompliance is targeted by ransomware.

**Current Controls:**
- Database backups (documented in BCP)
- No documented policy on ransomware payments

**Gap:** No formal ransomware response policy.

**Remediation:**
- **Policy position:** ClearCompliance will not pay ransomware demands. Recovery will be from backups.
- This is documented in the BCP and communicated to all stakeholders.
- If payment were ever considered (e.g., under extreme circumstances), ASD notification would be made before payment.

### 2.3 Safe Harbour for Voluntary Reporting (Part 4)

**Requirement:** Entities that voluntarily report cyber incidents receive legal protection — information shared with ASD cannot be used against them in enforcement actions.

**Applicability:** Encourages proactive reporting.

**Action:** ClearCompliance will report all significant cyber incidents to ASD (not just those meeting the mandatory threshold) to benefit from safe harbour protections.

### 2.4 Security Standards for Smart Devices (Part 5)

**Requirement:** Mandatory security standards for internet-connected devices.

**Applicability:** **Not applicable.** ClearCompliance is a software platform, not a smart device manufacturer. The Electron desktop app runs on general-purpose hardware, not IoT/smart devices.

## 3. Mapping to Existing Controls

| Act Obligation | ClearCompliance Control | Status | Gap |
|---|---|---|---|
| 72-hour incident reporting to ASD | DBRP-001 Phase 3.2; Incident model fields | **Implemented** (policy) | Automated alerting not yet built |
| Ransomware payment notification | BCP no-payment policy | **Implemented** (policy) | — |
| Safe harbour voluntary reporting | Policy to report all significant incidents | **Implemented** (policy) | — |
| Smart device standards | N/A | **Not applicable** | — |

## 4. Integration with Existing Frameworks

| Framework | Interaction |
|---|---|
| **Privacy Act NDB scheme** | ASD report and OAIC notification run in parallel (within 72 hours) |
| **ATO DSP OSF D9** | Incident management requirements align; ASD reporting adds additional step |
| **ISO 27001 A.16** | Information security incident management clause covers same domain |
| **Essential Eight** | Patch management and application control reduce likelihood of incidents |

## 5. Monitoring

- Subscribe to ASD/ACSC advisory feeds for updated guidance on Act interpretation
- Review mapping annually or upon Act amendment
- Track ASD enforcement actions for precedent on reporting thresholds

---

**Approved by:** [Pending — requires CTO signature]
**Next Review:** August 2026
