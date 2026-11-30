> **CONTROL NOTICE — HISTORICAL PREPARATION DOCUMENT, NOT A CURRENT APPLICATION OR APPROVAL (30 November 2026).** This document contains outdated applicant details and unsupported claims about ATO registration/product-register status and completed controls. It must not be submitted as current evidence. The proposed applicant is now Matthew Donovan as sole trader; the ATO Product Register is a listing of commercial products that have met applicable OSF requirements and are authorised for ATO digital wholesale services, not an ATO endorsement or guarantee. Use [docs/ato-dsp-pack/README.md](../ato-dsp-pack/README.md) as the current working pack.

> [!WARNING]
> **HISTORICAL PREPARATION DOCUMENT — NOT AN ACCURATE STATEMENT OF CURRENT ATO STATUS OR PROCESS.**
>
> Do not rely on this document for an ATO application or public claims. It contains unsupported statements about “DONE” prerequisites, product-register status, certification, software capabilities and production access. It also describes the applicant as ClearCompliance Pty Ltd, whereas the current intended applicant is the sole-trader entity associated with ABN 88 530 452 016. The earlier request DSPPT-53522 was lodged under The Elite Vending Bros Pty Ltd and was later cancelled; it is not approval for the sole-trader applicant.
>
> The current ATO pathway and the evidence gaps are set out in docs/dsp/00-ATO-DSP-MASTER-PACK.md, docs/dsp/02-OSF-EVIDENCE-REGISTER.md and docs/dsp/06-SUBMISSION-CHECKLIST-AND-APPROVAL-GATES.md. Do not claim ATO registration, product certification, OSF approval, PVT completion or production whitelisting unless supported by current written ATO confirmation.
>
> ---
>
# ATO Product Register Preparation

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** New document

**Document ID:** APR-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Compliance Lead / Engineering Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document prepares ClearCompliance Pty Ltd for formal registration on the ATO Product Register as a recognised Digital Service Provider (DSP) product. Registration on the ATO Product Register is a prerequisite for:

- Accessing ATO production APIs (Standard Business Reporting)
- Being listed as a recognised tax and BAS software product
- Enabling clients to lodge BAS, PAYG withholding summaries, and other obligations directly to the ATO through the ClearCompliance platform
- Marketing the platform as "ATO-registered" or "ATO-recognised" software

Without Product Register listing, ClearCompliance can prepare BAS and calculate tax obligations, but cannot electronically lodge with the ATO or access ATO production data services.

---

## 2. ATO Product Register Overview

### 2.1 What Is the Product Register

The ATO Product Register is the ATO's official directory of software products approved for electronic interaction with ATO systems. Products on the register have demonstrated:

- Compliance with ATO technical and security requirements
- Correct implementation of SBR (Standard Business Reporting) messaging
- Successful completion of ATO conformance testing
- Adequate operational security posture (DSP OSF compliance)

### 2.2 Product Categories

ClearCompliance will seek registration in the following ATO Product Register categories:

| Category | Description | ClearCompliance Capability |
|----------|-------------|---------------------------|
| **BAS Preparation** | Software that prepares Business Activity Statements | BAS preparation with G1-G20, W1-W5, T1-T9, F1-F4, 5A/5B, 6A/6B, 7C fields; manual override support; evidence packs |
| **PAYGW Calculation** | Software that calculates PAYGW withholding amounts | NAT 1004 Schedule 1 coefficient-based calculator; 5 tax year plugins (AU 2021-2025); 9 tax types |
| **Tax Record-Keeping** | Software that maintains tax records for compliance | Immutable ledger (8 entry types); cryptographic period snapshots; 7-year audit trail; evidence pack generation |

### 2.3 Registration Benefits

- **Production API access**: SBR/SBDM connectivity for electronic BAS lodgment
- **Market credibility**: Listed on ato.gov.au as recognised software
- **Client confidence**: Businesses and BAS agents can verify registration status
- **Competitive parity**: Major competitors (Xero, MYOB, Reckon) are registered

---

## 3. Prerequisites Checklist

### 3.1 Documentation and Self-Assessment

| # | Prerequisite | Status | Evidence / Notes |
|---|-------------|--------|------------------|
| 1 | DSP Operational Security Framework self-assessment completed | **DONE** | `docs/compliance/dsp-osf-mapping.md` (DSP-001) — all domains assessed, compliant |
| 2 | DSPANZ SSAM self-assessment completed | **DONE** | `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` (SSAM-001) — all 8 domains PASS |
| 3 | Provider certification readiness confirmed | **DONE** | `docs/compliance/PROVIDER_CERTIFICATION_READINESS.md` (PCR-001) — 17 connectors assessed |
| 4 | Information Security Policy documented | **DONE** | `docs/governance/information-security-policy.md` (ISP-001) |
| 5 | Incident Response Plan documented | **DONE** | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` (IRP-001) |
| 6 | Data Breach Response Plan documented | **DONE** | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` (included) |
| 7 | Privacy Impact Assessment completed | **DONE** | `docs/compliance/privacy-impact-assessment.md` |
| 8 | ISMS Scope Statement defined | **DONE** | `docs/compliance/ISMS_SCOPE_STATEMENT.md` |

### 3.2 Security Certification

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 9 | Independent security certification (SOC 2 Type II or ISO 27001) | **PENDING** | SOC 2 Type I engagement planned; see `docs/compliance/SOC2_READINESS_ASSESSMENT.md`. ISO 27001 gap assessment completed (`docs/compliance/iso27001-gap-assessment.md`). ATO accepts either as evidence of security posture. |
| 10 | Penetration test completed by qualified assessor | **PENDING** | Process defined in `docs/governance/penetration-testing-process.md`. Must be completed before production deployment. |

### 3.3 Technical Implementation

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 11 | SBR (Standard Business Reporting) connectivity implemented | **PENDING** | Phase 5 of Unified Gap Remediation Plan. Requires SBR2/SBDM message implementation for BAS lodgment. |
| 12 | ATO digital certificate obtained (M2M) | **PENDING** | Machine-to-machine certificate required for SBR API authentication. Application process via ATO Developer Portal. |
| 13 | BAS lodgment message format implemented (SBR2) | **PENDING** | SBR2 XML message format for Activity Statement lodgment. Specification available from ATO Software Developers programme. |
| 14 | PAYG withholding summary reporting | **PENDING** | STP Phase 2 covers real-time reporting; SBR covers annual summaries. |
| 15 | Error handling for ATO responses | **PENDING** | Must correctly handle and display ATO business and technical errors from SBR responses. |

### 3.4 Conformance Testing

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 16 | ATO conformance test environment access | **PENDING** | Access via ATO Software Developers programme. Requires accepted DSP application. |
| 17 | Conformance test execution — BAS preparation | **PENDING** | Test BAS preparation against ATO-provided test scenarios with expected outcomes. |
| 18 | Conformance test execution — BAS lodgment | **PENDING** | End-to-end test: prepare BAS → lodge via SBR → receive acknowledgement. |
| 19 | User acceptance testing sign-off | **PENDING** | Internal UAT with ATO test data; stakeholder sign-off before production submission. |

### 3.5 Operational Readiness

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 20 | Production infrastructure deployed | **PENDING** | AWS architecture defined (Terraform/ECS Fargate). Production deployment pending. |
| 21 | Monitoring and alerting operational | **PENDING** | CloudWatch, Pino, Sentry defined; requires production activation. |
| 22 | Support process documented | **PENDING** | Client support process for ATO lodgment issues, error resolution, and escalation. |
| 23 | Data retention compliance confirmed | **DONE** | 7-year retention for tax records; immutable ledger entries; see `docs/governance/data-retention-policy.md`. |

---

## 4. ATO Software Developers Programme

### 4.1 Programme Overview

The ATO Software Developers programme is the formal channel for DSPs to engage with the ATO for product development, testing, and registration. Key resources:

| Resource | Description |
|----------|-------------|
| ATO Developer Portal | Online portal for managing DSP registration, accessing test environments, and downloading specifications |
| Software Developers Working Group | Industry forum for DSP technical discussions and ATO consultations |
| SBR/SBDM specifications | Technical specifications for Standard Business Reporting messaging |
| Conformance test suite | ATO-provided test cases for validating SBR message correctness |

### 4.2 Registration Process

```
Step 1: Apply to ATO Software Developers programme
    ↓
Step 2: Receive access to developer portal and test environment
    ↓
Step 3: Implement SBR connectivity (BAS lodgment messages)
    ↓
Step 4: Execute conformance testing against ATO test environment
    ↓
Step 5: Submit conformance test results to ATO
    ↓
Step 6: ATO security review (DSP OSF compliance evidence)
    ↓
Step 7: ATO grants production API credentials
    ↓
Step 8: Product listed on ATO Product Register
    ↓
Step 9: Ongoing compliance monitoring and annual review
```

### 4.3 ATO Contacts

| Contact | Detail |
|---------|--------|
| ATO Software Developers programme | softdev@ato.gov.au |
| Assigned ATO liaison | [INPUT REQUIRED: assigned ATO liaison contact if any — may not yet be assigned] |
| DSPANZ (Digital Service Providers Australia & New Zealand) | Industry body; SSAM self-assessment |
| ATO conformance testing team | Accessed via developer portal after Step 2 |

---

## 5. Required API Integrations

### 5.1 SBR (Standard Business Reporting)

SBR is the ATO's standard for electronic business-to-government reporting. ClearCompliance must implement:

| SBR Capability | Purpose | Priority |
|---------------|---------|----------|
| Activity Statement lodgment | Electronic BAS lodgment (G1-G20, W1-W5, T1-T9, F1-F4 fields) | P1 — core product value |
| Activity Statement amendment | Lodge amended BAS for prior periods | P1 |
| Lodgment acknowledgement processing | Receive and process ATO lodgment acknowledgement/rejection | P1 |
| Pre-fill data retrieval | Retrieve ATO pre-fill data for BAS preparation | P2 |
| Instalment activity statement | PAYG instalment lodgment | P2 |
| Lodgment status query | Check lodgment processing status | P2 |

### 5.2 SBR Technical Requirements

| Requirement | Detail |
|-------------|--------|
| **Protocol** | SBDM (Standard Business Document Model) over SBR2 |
| **Authentication** | Machine-to-machine (M2M) digital certificates (ATO-issued) |
| **Message format** | XML; SBR taxonomy-compliant |
| **Transport** | HTTPS with mutual TLS |
| **Signing** | XML digital signatures on business documents |
| **Encryption** | ATO public key encryption for sensitive fields |

### 5.3 Current Technical Readiness

| Component | Status | Gap |
|-----------|--------|-----|
| BAS preparation engine | **DONE** | Calculates all BAS fields; manual overrides for 14 fields; evidence packs |
| BAS lodgment workflow | **DONE** (internal) | DRAFT → REVIEWED → LODGED → PAID workflow; but lodgment is currently mock/manual |
| SBR2 message generation | **PENDING** | Must implement XML message builder conforming to SBR2 Activity Statement taxonomy |
| M2M certificate handling | **PENDING** | Must implement certificate storage, loading, and mutual TLS |
| ATO response processing | **PENDING** | Must parse acknowledgement, validation error, and business error responses |
| Outbound payment to ATO | **DONE** (mock) | PayTo → BPAY → NPP → EFT routing; `OutboundPaymentService`; production gateway pending |

---

## 6. ATO Conformance Testing Requirements

### 6.1 Test Scope

ATO conformance testing validates that the software:

| Test Area | Description |
|-----------|-------------|
| **Message correctness** | SBR messages conform to the required XML schema and taxonomy |
| **Calculation accuracy** | Tax calculations match ATO-expected outcomes for provided test scenarios |
| **Field mapping** | BAS form fields correctly map to SBR taxonomy elements |
| **Error handling** | Software correctly handles and displays ATO validation and business errors |
| **Edge cases** | Nil returns, amended returns, negative amounts, rounding |
| **Security** | M2M authentication, message signing, encryption of sensitive fields |

### 6.2 Test Environment

| Parameter | Detail |
|-----------|--------|
| Environment | ATO conformance test environment (non-production) |
| Access | Via ATO Developer Portal credentials |
| Test ABNs | ATO-provided test ABNs with pre-configured registration scenarios |
| Test periods | ATO-specified test periods with expected calculation outcomes |
| Submission format | Execute test scenarios, capture results, submit evidence to ATO |

### 6.3 ClearCompliance Test Plan

| Phase | Activity | Estimated Duration |
|-------|----------|-------------------|
| Phase A | Implement SBR2 message builder and parser | 4-6 weeks |
| Phase B | Implement M2M certificate handling and mutual TLS | 1-2 weeks |
| Phase C | Internal testing against SBR2 schema validation | 2 weeks |
| Phase D | ATO conformance test environment access and initial testing | 2-4 weeks |
| Phase E | Resolve conformance test failures and retest | 2-4 weeks |
| Phase F | Submit conformance test results to ATO | 1 week |
| Phase G | ATO review and feedback cycle | 4-8 weeks (ATO-dependent) |

---

## 7. Timeline and Milestones

This timeline aligns with the ClearCompliance Unified Gap Remediation Plan and Production Roadmap.

| Milestone | Target Date | Dependencies | Status |
|-----------|------------|--------------|--------|
| Complete SOC 2 Type I or ISO 27001 certification | [INPUT REQUIRED: target date] | Auditor engagement; control evidence collection | PENDING |
| Apply to ATO Software Developers programme | [INPUT REQUIRED: target date] | ABN registered; security certification in progress | PENDING |
| Receive ATO Developer Portal access | Target: 2-4 weeks after application | ATO processing time | PENDING |
| Production infrastructure deployed (AWS) | [INPUT REQUIRED: target date] | Terraform IaC; production environment | PENDING |
| SBR2 message implementation complete | [INPUT REQUIRED: target date] | Developer portal access; SBR specifications | PENDING |
| Penetration test completed | [INPUT REQUIRED: target date] | Production environment available | PENDING |
| ATO conformance testing — BAS lodgment | [INPUT REQUIRED: target date] | SBR2 implementation; test environment access | PENDING |
| Conformance test results submitted to ATO | [INPUT REQUIRED: target date] | Successful conformance testing | PENDING |
| ATO Product Register listing granted | [INPUT REQUIRED: target date — typically 4-8 weeks after submission] | All prerequisites met | PENDING |
| First production BAS lodgment | [INPUT REQUIRED: target date] | Product Register listing; production credentials | PENDING |

---

## 8. Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|------|-----------|--------|------------|
| R1 | ATO rejects registration due to insufficient security certification | Medium | High | Pursue SOC 2 Type I as minimum; ISO 27001 gap assessment already completed; maintain comprehensive policy documentation |
| R2 | SBR2 implementation takes longer than estimated | Medium | High | Allocate buffer time; engage with ATO developer support early; review SBR2 reference implementations |
| R3 | ATO conformance testing reveals calculation discrepancies | Low | High | 2,853+ tests validate calculations; 5 tax year plugins with comprehensive edge cases; reconcile against ATO test scenarios early |
| R4 | ATO processing delays extend timeline | Medium | Medium | Apply early; maintain regular contact with ATO liaison; prepare all documentation in advance |
| R5 | Security certification cost exceeds budget | Medium | Medium | Obtain quotes from multiple SOC 2 auditors; consider ISO 27001 if more cost-effective; budget $20-50K |
| R6 | Production deployment not ready when ATO grants access | Low | High | Parallel-track infrastructure and ATO registration; Terraform IaC already defined |
| R7 | Competitor enters market with ATO registration before ClearCompliance | Medium | Medium | Differentiate on evidence packs, deterministic calculations, and compliance-first positioning; registration is necessary but not the sole competitive advantage |

---

## 9. Current Platform Capabilities (Registration Evidence)

The following platform capabilities provide evidence of ClearCompliance's readiness for ATO Product Register categories:

### 9.1 BAS Preparation

| Capability | Evidence |
|-----------|---------|
| All BAS fields supported | G1-G20, W1-W5, T1-T9, F1-F4, 5A/5B, 6A/6B, 7C |
| Manual override support | 14-field manual overrides (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B, 6A/6B, 7C) |
| BAS workflow | DRAFT → REVIEWED → LODGED → PAID with role-based access (BAS_PREPARE, BAS_LODGE, BAS_READ) |
| BAS adjustment tracking | PATCH adjustments endpoint; collapsible adjustments UI |
| Evidence packs | Cryptographically signed (SHA-256) evidence bundles for each BAS period |

### 9.2 PAYGW Calculation

| Capability | Evidence |
|-----------|---------|
| NAT 1004 Schedule 1 | Coefficient-based calculator using ATO-published rates |
| 5 tax year plugins | AU 2021, 2022, 2023, 2024, 2025 — each with 9 tax types (including Medicare Levy) |
| 9 tax types | PAYGW, GST, Super, FBT, PAYGI, FTC, WET, LCT, Medicare Levy |
| 2,853+ automated tests | Comprehensive test coverage including edge cases and rounding |

### 9.3 Tax Record-Keeping

| Capability | Evidence |
|-----------|---------|
| Immutable ledger | Append-only with Prisma middleware enforcement; 8 entry types |
| Cryptographic snapshots | SHA-256 hash chain for period integrity |
| 7-year audit trail | Immutable audit log; data retention policy aligned with ATO requirements |
| Multi-tenant isolation | AsyncLocalStorage + Prisma middleware on 30+ models |
| Role-based access | 6 roles, 49 capabilities, enforced at API level |

---

## 10. Post-Registration Obligations

Once listed on the ATO Product Register, ClearCompliance must maintain:

| Obligation | Frequency | Owner |
|-----------|-----------|-------|
| Annual DSP OSF self-assessment | Annually | Compliance Lead |
| Security certification renewal | Per certification cycle (SOC 2: annual; ISO 27001: 3-year with annual surveillance) | CISO |
| ATO conformance re-testing (if required) | As required by ATO (typically on SBR specification changes) | Engineering Lead |
| Incident notification to ATO | Within 72 hours of any breach affecting ATO data or SBR connectivity | CISO |
| Product change notification | When significant platform changes affect ATO interactions | Engineering Lead |
| Annual review of Product Register listing | Annually | Compliance Lead |

---

## 11. Relationship to Other Documents

| Document | Relationship |
|----------|-------------|
| DSP OSF Mapping (DSP-001) | Security control evidence for ATO registration |
| DSPANZ SSAM Self-Assessment (SSAM-001) | Marketplace security compliance evidence |
| Provider Certification Readiness (PCR-001) | Partner-specific certification status |
| SOC 2 TSC Mapping | SOC 2 readiness evidence |
| ISO 27001 Gap Assessment | ISO 27001 readiness evidence |
| Production Roadmap | Timeline alignment for technical prerequisites |
| Unified Gap Remediation Plan | Phased approach to closing all readiness gaps |
| BAS Workflow Enhancement Spec | Detailed BAS lodgment technical design |

---

*ClearCompliance Pty Ltd — ATO Product Register Preparation APR-001 v1.0*
