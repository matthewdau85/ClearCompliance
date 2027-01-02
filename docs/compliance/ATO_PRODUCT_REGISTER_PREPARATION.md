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

> **ATO source check:** 30 November 2026 | **Codebase:** current branch | **Status:** Internal planning draft — no DSP approval or product listing

**Document ID:** APR-001
**Version:** 1.0
**Classification:** Internal — draft only
**Owner:** To be appointed
**Approved By:** Not approved
**Effective Date:** Not effective — planning draft
**Next Review:** Before any ATO DSP application

---

## 1. Purpose

This is an internal readiness plan for a proposed sole-trader applicant. No company has been registered for this project, and the operator's legal name, ABN, registered business name, IP ownership and authority to apply must be verified before submission. ClearCompliance is a product name, not a legal entity.

The ATO Product Register is a transparency listing for commercially available products that have met applicable DSP Operational Security Framework (OSF) requirements and are authorised to use relevant ATO digital wholesale services. The ATO expressly does not recommend or endorse listed products. Product Register listing is not the first step to access the non-live test environment and must not be described as ATO endorsement, accreditation or a guarantee of product suitability.

The current sequence is to register through Online services for DSPs, obtain access to specifications and the non-live EVTE, register the product/services, complete applicable OSF and conformance requirements, accept the relevant terms, complete production verification and obtain required whitelisting. Product Register listing follows the applicable ATO process. ClearCompliance currently has no confirmed DSP registration, EVTE Product ID, production credentials, production whitelist or Product Register listing. All SBR routes are disabled in this build.

---

## 2. ATO Product Register Overview

### 2.1 What Is the Product Register

The ATO describes the Product Register as a randomised list of commercially available products that have met DSP OSF security requirements and are authorised to use ATO digital wholesale services. ATO states that it does not recommend or endorse products on the register or guarantee the accuracy of vendor-supplied descriptions. Product/service-specific conformance and production requirements must be checked separately.

### 2.2 Potential Product Functionality (not official ATO category labels)

The following describes possible product functionality only; it does not assert that these are official ATO register categories. The exact product/service scope must be confirmed with the Digital Partnership Office:

| Functionality | Description | Current project status |
|----------|-------------|---------------------------|
| **BAS Preparation** | Software that prepares Business Activity Statements | Prototype BAS preparation code exists; field coverage, calculations, evidence controls and production suitability require independent verification |
| **PAYGW Calculation** | Software that calculates PAYGW withholding amounts | Tax calculation code exists; supported tax years, current ATO rates, edge cases and calculations require current independent verification |
| **Tax Record-Keeping** | Software that maintains tax records for compliance | Ledger and evidence-pack code exists; immutability, retention, deletion and audit controls are not independently verified |

### 2.3 Registration Benefits

- **Production API access**: only after applicable DSP registration, OSF, product/service registration, testing, production verification, terms and whitelisting
- **Transparency**: listing on the ATO Product Register after the applicable requirements are met; not an ATO recommendation or endorsement
- **Client transparency**: users can verify whether a product is listed; listing does not guarantee suitability or validate the vendor's product description
- **Competitive parity**: Major competitors (Xero, MYOB, Reckon) are registered

---

## 3. Prerequisites Checklist

### 3.1 Documentation and Self-Assessment

| # | Prerequisite | Status | Evidence / Notes |
|---|-------------|--------|------------------|
| 1 | DSP Operational Security Framework self-assessment completed | **NOT VERIFIED** | `docs/compliance/dsp-osf-mapping.md` (DSP-001) — internal draft only; all domains not independently verified |
| 2 | DSPANZ SSAM self-assessment completed | **NOT VERIFIED** | `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` (SSAM-001) — internal draft only; no independent assessment or certification |
| 3 | Provider certification readiness confirmed | **NOT VERIFIED** | `docs/compliance/PROVIDER_CERTIFICATION_READINESS.md` (PCR-001) — evidence and connector status require independent verification |
| 4 | Information Security Policy documented | **NOT VERIFIED** | `docs/governance/information-security-policy.md` (ISP-001) |
| 5 | Incident Response Plan documented | **NOT VERIFIED** | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` (IRP-001) |
| 6 | Data Breach Response Plan documented | **NOT VERIFIED** | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` (included) |
| 7 | Privacy Impact Assessment completed | **NOT VERIFIED** | `docs/compliance/privacy-impact-assessment.md` |
| 8 | ISMS Scope Statement defined | **NOT VERIFIED** | `docs/compliance/ISMS_SCOPE_STATEMENT.md` |

### 3.2 Security Certification

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 9 | Independent security certification (SOC 2 Type II or ISO 27001) | **PENDING** | No independent SOC 2 or ISO 27001 certification has been confirmed. Readiness/gap documents are internal planning only. Do not assume SOC 2 or ISO 27001 substitutes for the DSP OSF; confirm acceptable evidence with the DPO. |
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
| 16 | ATO conformance test environment access | **PENDING** | Register through Online services for DSPs to obtain the relevant non-live test environment access; confirm current access steps with the DPO. |
| 17 | Conformance test execution — BAS preparation | **PENDING** | Test BAS preparation against ATO-provided test scenarios with expected outcomes. |
| 18 | Conformance test execution — BAS lodgment | **PENDING** | End-to-end test: prepare BAS → lodge via SBR → receive acknowledgement. |
| 19 | User acceptance testing sign-off | **PENDING** | Internal UAT with ATO test data; stakeholder sign-off before production submission. |

### 3.5 Operational Readiness

| # | Prerequisite | Status | Notes |
|---|-------------|--------|-------|
| 20 | Production infrastructure deployed | **PENDING** | AWS architecture defined (Terraform/ECS Fargate). Production deployment pending. |
| 21 | Monitoring and alerting operational | **PENDING** | CloudWatch, Pino, Sentry defined; requires production activation. |
| 22 | Support process documented | **PENDING** | Client support process for ATO lodgment issues, error resolution, and escalation. |
| 23 | Data retention compliance confirmed | **NOT VERIFIED** | Retention period and technical enforcement are not verified. Do not claim seven-year compliance until the legal basis, deletion controls and backups are assessed. |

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
| BAS preparation engine | **Prototype — not independently verified** | Field coverage and calculations require tax-specialist review and passing tests |
| BAS lodgment workflow | **Manual confirmation only** | Users lodge separately; SBR routes are disabled; no ATO submission occurs |
| SBR2 message generation | **PENDING** | Must implement XML message builder conforming to SBR2 Activity Statement taxonomy |
| M2M certificate handling | **PENDING** | Must implement certificate storage, loading, and mutual TLS |
| ATO response processing | **PENDING** | Must parse acknowledgement, validation error, and business error responses |
| Outbound payment to ATO | **Disabled — prototype/simulation only** | Automatic BAS payment is disabled; no customer funds are transferred or ATO payment initiated |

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
| R3 | ATO conformance testing reveals calculation discrepancies | Low | High | Historical test count is not evidence of current passing tests or tax-calculation accuracy; 5 tax year plugins with comprehensive edge cases; reconcile against ATO test scenarios early |
| R4 | ATO processing delays extend timeline | Medium | Medium | Apply early; maintain regular contact with ATO liaison; prepare all documentation in advance |
| R5 | Security certification cost exceeds budget | Medium | Medium | Obtain quotes from multiple SOC 2 auditors; consider ISO 27001 if more cost-effective; budget $20-50K |
| R6 | Production deployment not ready when ATO grants access | Low | High | Parallel-track infrastructure and ATO registration; Terraform IaC already defined |
| R7 | Competitor enters market with ATO registration before ClearCompliance | Medium | Medium | Differentiate on evidence packs, deterministic calculations, and compliance-first positioning; registration is necessary but not the sole competitive advantage |

---

## 9. Prototype Capabilities Requiring Independent Evidence

The following prototype capabilities are identified for future assessment. Their existence in source code does not establish OSF compliance, SBR conformance, tax accuracy, security effectiveness or production readiness.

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
| Historical test count only; current passing CI status is not established | Comprehensive test coverage including edge cases and rounding |

### 9.3 Tax Record-Keeping

| Capability | Evidence |
|-----------|---------|
| Immutable ledger | Append-only with Prisma middleware enforcement; 8 entry types |
| Cryptographic snapshots | SHA-256 hash chain for period integrity |
| Retention and audit trail | Technical enforcement and legal retention basis not independently verified |
| Multi-tenant isolation | AsyncLocalStorage + Prisma middleware on 30+ models |
| Role-based access | 6 roles, 49 capabilities, enforced at API level |

---

## 10. Post-Registration Obligations

If the product is later listed and authorised for relevant ATO services, the operator must maintain:

| Obligation | Frequency | Owner |
|-----------|-----------|-------|
| Annual DSP OSF self-assessment | Annually | To be appointed |
| Security certification renewal | Per certification cycle, if obtained | To be appointed |
| ATO conformance re-testing (if required) | As required by ATO | To be appointed |
| Incident notification to ATO | As required by applicable ATO terms and incident rules | To be appointed |
| Product change notification | As required by applicable ATO terms | To be appointed |
| Annual review of Product Register listing | As required by current ATO process | To be appointed |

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

*ClearCompliance — ATO Product Register Preparation APR-001 v1.0 — internal draft, not approved*


## Official ATO references checked 30 November 2026

- [Getting started with ATO digital services](https://softwaredevelopers.ato.gov.au/getting_started)
- [DSP Operational Security Framework](https://softwaredevelopers.ato.gov.au/operational_framework)
- [Scope of the DSP OSF](https://softwaredevelopers.ato.gov.au/operational_framework/scope-dsp-operational-security-framework)
- [Meeting the requirements](https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements)
- [ATO Product Register](https://softwaredevelopers.ato.gov.au/product-register)
- [DSP conditions of use](https://softwaredevelopers.ato.gov.au/usingourservices/dsp-conditions-use)

> These links describe the ATO process; they do not establish that ClearCompliance has completed any stage.
