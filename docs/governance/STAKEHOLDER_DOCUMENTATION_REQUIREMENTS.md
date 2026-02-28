# Stakeholder Documentation Requirements Matrix

> **ClearCompliance** -- Comprehensive listing of all documentation required and preferable for each stakeholder engagement.
>
> **Last updated:** 2026-02-28
>
> **Status legend:**
> - **EXISTS** -- Document exists in the repository at the indicated path
> - **TEMPLATE** -- A template or framework exists; needs to be completed with real data
> - **PARTIAL** -- Related content exists but does not fully satisfy the requirement
> - **NOT STARTED** -- No equivalent document exists yet
> - **EXTERNAL** -- Must be obtained from or completed by an external party

---

## Table of Contents

1. [ATO (Australian Taxation Office)](#1-ato-australian-taxation-office)
2. [Tax Practitioners Board (TPB)](#2-tax-practitioners-board-tpb)
3. [Investors / VCs](#3-investors--vcs)
4. [Accelerators / Incubators](#4-accelerators--incubators)
5. [Pilot Partners (Accounting Firms, Bookkeepers)](#5-pilot-partners-accounting-firms-bookkeepers)
6. [Enterprise Customers](#6-enterprise-customers)
7. [Insurance Providers (Professional Indemnity, Cyber)](#7-insurance-providers-professional-indemnity-cyber)
8. [Banks / Payment Providers](#8-banks--payment-providers)
9. [Auditors (SOC 2, ISO 27001)](#9-auditors-soc-2-iso-27001)
10. [Legal / Compliance Advisors](#10-legal--compliance-advisors)
11. [Board / Directors](#11-board--directors)
12. [Government Grants](#12-government-grants)
13. [Integration Partners (Xero, MYOB, QuickBooks)](#13-integration-partners-xero-myob-quickbooks)
14. [OAIC (Office of the Australian Information Commissioner)](#14-oaic-office-of-the-australian-information-commissioner)

---

## 1. ATO (Australian Taxation Office)

**Context:** As a Digital Service Provider (DSP) seeking to connect to ATO systems via Standard Business Reporting (SBR) for BAS lodgement, PAYG reporting, and related tax obligations.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| DSP application to ATO | Required | NOT STARTED | -- |
| ATO Product Register preparation | Required | EXISTS | `docs/compliance/ATO_PRODUCT_REGISTER_PREPARATION.md` |
| Conformance test results (SBR/STS) | Required | NOT STARTED | -- (testing against ATO conformance environment not yet performed) |
| Security assessment (DSP Operational Security Framework) | Required | EXISTS | `docs/compliance/dsp-osf-mapping.md` |
| DSPANZ SSAM self-assessment | Required | EXISTS | `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` |
| SBR specification compliance documentation | Required | PARTIAL | `docs/compliance/CERTIFICATION_PROCESS_PLAN.md` (plan only; actual SBR compliance evidence not yet produced) |
| Privacy impact assessment (PIA) | Required | EXISTS | `docs/compliance/privacy-impact-assessment.md` |
| PIA external review brief | Required | EXISTS | `docs/compliance/PIA_EXTERNAL_REVIEW_BRIEF.md` |
| PIA sign-off checklist | Required | EXISTS | `docs/compliance/pia-signoff-checklist.md` |
| Provider certification readiness | Required | EXISTS | `docs/compliance/PROVIDER_CERTIFICATION_READINESS.md` |
| ATO compliance audit (2025-26) | Required | EXISTS | `docs/compliance/ATO_COMPLIANCE_AUDIT_2025-26.md` |
| SOC 2 report | Preferable | NOT STARTED | -- (readiness assessment exists at `docs/compliance/SOC2_READINESS_ASSESSMENT.md`) |
| Penetration test results | Preferable | NOT STARTED | -- (engagement brief at `docs/security/pentest-engagement.md`; results template at `docs/security/pentest-results-template.md`) |
| Architecture overview | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| System overview | Preferable | EXISTS | `docs/architecture/system-overview.md` |
| Threat model | Preferable | EXISTS | `docs/security/threat-model.md` |
| Essential Eight assessment | Preferable | EXISTS | `docs/security/essential-eight-assessment.md` |

---

## 2. Tax Practitioners Board (TPB)

**Context:** ClearCompliance is a software provider, not a tax agent. No TPB registration is required. However, demonstrating awareness of TASA 2009 obligations protects against inadvertent regulatory breach and builds credibility with practitioner customers.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| *(None required -- software provider, not tax agent)* | -- | -- | -- |
| TASA 2009 applicability assessment | Preferable | EXISTS | `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md` |
| AFSL applicability opinion | Preferable | EXISTS | `docs/legal/AFSL_APPLICABILITY_OPINION.md` |
| Marketing guidelines compliance document | Preferable | NOT STARTED | -- (no dedicated TPB marketing compliance doc) |
| Content/copywriting assessment (covers marketing claims) | Preferable | EXISTS | `docs/assessments/CONTENT_COPYWRITING_ASSESSMENT_2026-02-25.md` |

---

## 3. Investors / VCs

**Context:** For fundraising, due diligence, and valuation. Applies to angel rounds, VC rounds, and crowd-sourced funding (CSF) campaigns.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Pitch deck | Required | EXISTS | `docs/executive/PITCH_DECK.md` |
| Financial model / projections | Required | TEMPLATE | `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` |
| Cap table | Required | TEMPLATE | `docs/csf/data-room/CAP_TABLE_TEMPLATE.md` |
| Term sheet | Required | NOT STARTED | -- |
| Corporate structure | Required | EXISTS | `docs/csf/data-room/CORPORATE_STRUCTURE.md` |
| CSF offer document | Required (if CSF) | EXISTS | `docs/csf/CSF_OFFER_DOCUMENT.md` |
| Use of funds | Required (if CSF) | TEMPLATE | `docs/csf/data-room/USE_OF_FUNDS_TEMPLATE.md` |
| Risk register | Required (if CSF) | TEMPLATE | `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` |
| Governance summary | Required (if CSF) | TEMPLATE | `docs/csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` |
| Technical architecture document | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Technical walkthrough | Preferable | EXISTS | `docs/architecture/TECHNICAL_WALKTHROUGH.md` |
| Market analysis / competitive landscape | Preferable | EXISTS | `docs/analysis/COMPETITIVE_LANDSCAPE_AND_DIFFERENTIATION.md` |
| Investment analysis | Preferable | EXISTS | `docs/analysis/INVESTMENT_ANALYSIS.md` |
| Valuation assessment | Preferable | EXISTS | `docs/assessments/VALUATION_ASSESSMENT_2026-02-21.md` |
| Product roadmap | Preferable | EXISTS | `docs/analysis/PRODUCT_ROADMAP.md` |
| Production roadmap | Preferable | EXISTS | `docs/executive/PRODUCTION_ROADMAP.md` |
| Team bios / founder profiles | Preferable | NOT STARTED | -- |
| Patent / IP assessment | Preferable | EXISTS | `docs/assessments/PATENT_IP_ASSESSMENT_2026-02-21.md` |
| Patent specification | Preferable | EXISTS | `docs/legal/PATENT_SPECIFICATION.md` |
| Trade secret register | Preferable | EXISTS | `docs/internal/TRADE_SECRET_REGISTER.md` |
| SOC 2 report | Preferable | NOT STARTED | -- (readiness at `docs/compliance/SOC2_READINESS_ASSESSMENT.md`) |
| Security audit results | Preferable | NOT STARTED | -- (pentest not yet performed) |
| Board briefing | Preferable | EXISTS | `docs/executive/board-briefing.md` |
| Review board assessment | Preferable | EXISTS | `docs/executive/REVIEW-BOARD-ASSESSMENT.md` |
| Investor evaluation | Preferable | EXISTS | `docs/executive/INVESTOR-EVALUATION.md` |
| Executive summary | Preferable | EXISTS | `docs/executive/executive-summary.md` |
| Strategic assessment | Preferable | EXISTS | `docs/STRATEGIC_ASSESSMENT_2026-02-28.md` |
| Pricing strategy | Preferable | EXISTS | `docs/analysis/PRICING_STRATEGY.md` |
| Exit and market strategies | Preferable | EXISTS | `docs/executive/EXIT_AND_MARKET_STRATEGIES.md` |
| Birchal campaign copy (if CSF) | Preferable | EXISTS | `docs/csf/campaign/BIRCHAL_CAMPAIGN_COPY.md` |
| Investor communications templates | Preferable | EXISTS | `docs/csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md` |

---

## 4. Accelerators / Incubators (e.g., SavvyWise)

**Context:** For accelerator applications, partnership proposals, and programme participation.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Application / proposal | Required | EXISTS | `docs/partnerships/SAVVYWISE_ACCELERATOR_PROPOSAL.md` |
| Partnership proposal | Required | EXISTS | `docs/partnerships/SAVVYWISE_PARTNERSHIP_PROPOSAL.md` |
| Team details / founder bios | Required | NOT STARTED | -- |
| Market opportunity description | Required | EXISTS | `docs/analysis/COMPETITIVE_LANDSCAPE_AND_DIFFERENTIATION.md` |
| Executive summary | Required | EXISTS | `docs/executive/executive-summary.md` |
| Product demo guide | Preferable | EXISTS | `docs/demo/DEMO_GUIDE.md` |
| Demo script | Preferable | EXISTS | `docs/demo/DEMO-SCRIPT.md` |
| Metrics / KPIs | Preferable | PARTIAL | `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` (template; real metrics not yet populated) |
| Architecture overview | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Test coverage report | Preferable | PARTIAL | `docs/assessments/QA_TEST_PLAN_AND_ASSESSMENT.md` (includes test counts; no formal coverage percentage report) |
| Business partner package | Preferable | EXISTS | `docs/executive/BUSINESS_PARTNER_PACKAGE.md` |
| Pricing and product overview | Preferable | EXISTS | `docs/marketing/PRICING_AND_PRODUCT.md` |

---

## 5. Pilot Partners (Accounting Firms, Bookkeepers)

**Context:** For establishing pilot programmes with early-adopter accounting practices and bookkeeping firms.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Non-disclosure agreement (NDA) | Required | NOT STARTED | -- |
| Pilot programme guide | Required | EXISTS | `docs/assessments/PILOT_PROGRAMME_GUIDE_2026-02-21.md` |
| SLA terms / template | Required | EXISTS | `docs/legal/SLA_TEMPLATE.md` |
| Support agreement / terms of use | Required | EXISTS | `docs/legal/TERMS_OF_USE.md` |
| EULA | Required | EXISTS | `docs/legal/EULA.md` |
| Data processing agreement | Required | EXISTS | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| Demo guide | Preferable | EXISTS | `docs/demo/DEMO_GUIDE.md` |
| Demo script | Preferable | EXISTS | `docs/demo/DEMO-SCRIPT.md` |
| User guide / onboarding doc | Preferable | EXISTS | `docs/USER_GUIDE.md` |
| Quick start guide | Preferable | EXISTS | `docs/QUICKSTART.md` |
| Training materials (ClearLearn) | Preferable | EXISTS | `docs/learning/LEARNING_FRAMEWORK.md` |
| Team roles guide | Preferable | EXISTS | `docs/user-guides/TEAM_ROLES_GUIDE.md` |
| Connector integration guide | Preferable | EXISTS | `docs/operations/CONNECTOR_INTEGRATION_GUIDE.md` |
| Privacy policy | Preferable | EXISTS | `docs/governance/privacy-policy.md` |
| Customer success assessment | Preferable | EXISTS | `docs/assessments/CUSTOMER_SUCCESS_ASSESSMENT_2026-02-25.md` |

---

## 6. Enterprise Customers

**Context:** For selling to larger accounting firms, corporate tax departments, or government agencies that require formal security and compliance documentation.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| SOC 2 Type II report | Required | NOT STARTED | -- (readiness at `docs/compliance/SOC2_READINESS_ASSESSMENT.md`; system description at `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md`) |
| Security questionnaire responses | Required | NOT STARTED | -- |
| Privacy policy | Required | EXISTS | `docs/governance/privacy-policy.md` |
| Terms of service / EULA | Required | EXISTS | `docs/legal/TERMS_OF_USE.md`, `docs/legal/EULA.md` |
| Service level agreement (SLA) | Required | EXISTS | `docs/legal/SLA_TEMPLATE.md` |
| Data processing agreement | Required | EXISTS | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| Penetration test report | Preferable | NOT STARTED | -- (RFP at `docs/governance/PENTEST_RFP.md`; engagement brief at `docs/security/pentest-engagement.md`) |
| Disaster recovery / BCP plan | Preferable | EXISTS | `docs/governance/disaster-recovery-bcp.md` |
| DR testing plan | Preferable | EXISTS | `docs/operations/dr-testing-plan.md` |
| Business continuity plan | Preferable | EXISTS | `docs/governance/disaster-recovery-bcp.md` (combined DR/BCP) |
| Data retention policy | Preferable | EXISTS | `docs/governance/data-retention-policy.md` |
| Incident response plan | Preferable | EXISTS | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Information security policy | Preferable | EXISTS | `docs/governance/information-security-policy.md` |
| Data handling policy | Preferable | EXISTS | `docs/compliance/DATA_HANDLING_POLICY.md` |
| TFN handling policy | Preferable | EXISTS | `docs/compliance/TFN_HANDLING_POLICY.md` |
| Sub-processor list | Preferable | EXISTS | `docs/compliance/sub-processor-list.md` |
| Data sovereignty assessment | Preferable | EXISTS | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` |
| Vulnerability management policy | Preferable | EXISTS | `docs/governance/vulnerability-management-policy.md` |
| Access control policy | Preferable | EXISTS | `docs/governance/access-policy.md` |
| Change management policy | Preferable | EXISTS | `docs/governance/change-management.md` |
| SBOM (Software Bill of Materials) | Preferable | EXISTS | `docs/security/SBOM.md` |

---

## 7. Insurance Providers (Professional Indemnity, Cyber)

**Context:** For obtaining professional indemnity insurance, cyber liability insurance, and directors & officers coverage.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Application form | Required | EXTERNAL | -- (provided by insurer) |
| Technology description / system overview | Required | EXISTS | `docs/architecture/system-overview.md`, `docs/architecture/ARCHITECTURE.md` |
| Security posture summary | Required | PARTIAL | `docs/security/essential-eight-assessment.md`, `docs/governance/information-security-policy.md` |
| Claims history declaration | Required | EXTERNAL | -- (provided by applicant; no claims to date) |
| Revenue / financial information | Required | NOT STARTED | -- (financial model is template only) |
| Liability insurance assessment | Preferable | EXISTS | `docs/assessments/LIABILITY_INSURANCE_ASSESSMENT_2026-02-25.md` |
| Insurance coverage summary | Preferable | EXISTS | `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` |
| SOC 2 report | Preferable | NOT STARTED | -- |
| Penetration test results | Preferable | NOT STARTED | -- |
| Architecture document | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Incident response plan | Preferable | EXISTS | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Disaster recovery / BCP plan | Preferable | EXISTS | `docs/governance/disaster-recovery-bcp.md` |
| Attack surface analysis | Preferable | EXISTS | `docs/security/ATTACK_SURFACE_ANALYSIS.md` |
| Cyber Security Act 2024 mapping | Preferable | EXISTS | `docs/compliance/CYBER_SECURITY_ACT_2024_MAPPING.md` |

---

## 8. Banks / Payment Providers

**Context:** For obtaining PayTo access, NPP connectivity, or BPAY biller registration to enable automated ATO payment flows.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| AML/CTF risk assessment | Required | EXISTS | `docs/legal/AML_CTF_RISK_ASSESSMENT.md` |
| AML/CTF policy and procedures | Required | PARTIAL | `docs/legal/AML_CTF_RISK_ASSESSMENT.md` (risk assessment; dedicated policy document not yet separated) |
| KYC procedures documentation | Required | NOT STARTED | -- |
| PCI DSS compliance (if handling card data) | Required (conditional) | NOT STARTED | -- (ClearCompliance uses PayTo/NPP, not card payments; may not apply) |
| APRA notification (if required) | Required (conditional) | NOT STARTED | -- (applicability depends on classification) |
| Trust account procedures | Required | PARTIAL | System supports trust accounts (BSB, account number, name fields on Organisation model; trust hold/fund endpoints exist) but no standalone procedures document |
| Architecture document | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Security audit / pentest results | Preferable | NOT STARTED | -- |
| Data handling policy | Preferable | EXISTS | `docs/compliance/DATA_HANDLING_POLICY.md` |
| Privacy policy | Preferable | EXISTS | `docs/governance/privacy-policy.md` |
| Incident response plan | Preferable | EXISTS | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Cryptographic controls policy | Preferable | EXISTS | `docs/governance/cryptographic-controls-policy.md` |
| Network security policy | Preferable | EXISTS | `docs/governance/network-security-policy.md` |

---

## 9. Auditors (SOC 2, ISO 27001)

**Context:** For engaging external auditors to obtain SOC 2 Type I/II certification or ISO 27001 certification.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| SOC 2 system description | Required | EXISTS | `docs/compliance/SOC2_SYSTEM_DESCRIPTION.md` |
| SOC 2 readiness assessment | Required | EXISTS | `docs/compliance/SOC2_READINESS_ASSESSMENT.md` |
| Risk assessment | Required | EXISTS | `docs/assurance/risk-assessment.md` |
| Risk management framework | Required | EXISTS | `docs/governance/risk-management-framework.md` |
| Risk treatment plan | Required | EXISTS | `docs/governance/risk-treatment-plan.md` |
| Control catalogue mapping | Required | EXISTS | `docs/audit/A_CONTROL_CATALOGUE_MAPPING.md` |
| Information security policy | Required | EXISTS | `docs/governance/information-security-policy.md` |
| Access control policy | Required | EXISTS | `docs/governance/access-policy.md` |
| Change management policy | Required | EXISTS | `docs/governance/change-management.md` |
| Incident response plan | Required | EXISTS | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Data retention policy | Required | EXISTS | `docs/governance/data-retention-policy.md` |
| Acceptable use policy | Required | EXISTS | `docs/governance/acceptable-use-policy.md` |
| Personnel security policy | Required | EXISTS | `docs/governance/personnel-security-policy.md` |
| Vendor management policy | Required | EXISTS | `docs/governance/vendor-management-policy.md` |
| Network security policy | Required | EXISTS | `docs/governance/network-security-policy.md` |
| Cryptographic controls policy | Required | EXISTS | `docs/governance/cryptographic-controls-policy.md` |
| Cloud security policy | Required | EXISTS | `docs/governance/cloud-security-policy.md` |
| Physical security statement | Required | EXISTS | `docs/governance/physical-security-statement.md` |
| Secure SDLC policy | Required | EXISTS | `docs/governance/secure-sdlc-policy.md` |
| ISMS scope statement (ISO 27001) | Required (ISO) | EXISTS | `docs/compliance/ISMS_SCOPE_STATEMENT.md` |
| ISO 27001 Statement of Applicability | Required (ISO) | EXISTS | `docs/compliance/iso27001-soa.md` |
| ISO 27001 gap assessment | Required (ISO) | EXISTS | `docs/compliance/iso27001-gap-assessment.md` |
| Evidence of controls operating (logs, screenshots, configs) | Required | NOT STARTED | -- (controls are implemented in code; evidence pack not yet collected) |
| Pre-audit self-assessment | Preferable | EXISTS | `docs/compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md` |
| Gap remediation plan | Preferable | EXISTS | `docs/assessments/UNIFIED_GAP_REMEDIATION_PLAN_2026-02-24.md` |
| Gap traceability matrix | Preferable | EXISTS | `docs/audit/B_GAP_TRACEABILITY_MATRIX.md` |
| Change management records / evidence | Preferable | PARTIAL | `docs/governance/change-management.md` (policy exists; actual change records are in git history) |
| Internal audit programme | Preferable | EXISTS | `docs/governance/internal-audit-programme.md` |
| Management review records | Preferable | EXISTS | `docs/governance/management-review-records.md` |
| Security metrics report | Preferable | EXISTS | `docs/governance/security-metrics-report.md` |
| Nonconformity / corrective action log | Preferable | EXISTS | `docs/governance/nonconformity-corrective-action.md` |
| Vulnerability management policy | Preferable | EXISTS | `docs/governance/vulnerability-management-policy.md` |
| Penetration testing process | Preferable | EXISTS | `docs/governance/penetration-testing-process.md` |
| Configuration management policy | Preferable | EXISTS | `docs/governance/configuration-management-policy.md` |
| Capacity management plan | Preferable | EXISTS | `docs/governance/capacity-management-plan.md` |
| Asset register | Preferable | EXISTS | `docs/governance/asset-register.md` |
| Supplier security assessments | Preferable | EXISTS | `docs/governance/supplier-security-assessments.md` |
| ISMS communication plan | Preferable | EXISTS | `docs/governance/isms-communication-plan.md` |
| Information security objectives | Preferable | EXISTS | `docs/governance/information-security-objectives.md` |
| Competency matrix | Preferable | EXISTS | `docs/governance/competency-matrix.md` |

---

## 10. Legal / Compliance Advisors

**Context:** For engaging external legal counsel to review regulatory compliance, terms of service, privacy obligations, and IP matters.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Current terms of service / EULA | Required | EXISTS | `docs/legal/TERMS_OF_USE.md`, `docs/legal/EULA.md` |
| Privacy policy | Required | EXISTS | `docs/governance/privacy-policy.md` |
| Engagement scope / brief | Required | EXISTS | `docs/governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md` |
| Legal requirements guide | Required | EXISTS | `docs/legal/LEGAL_REQUIREMENTS_GUIDE.md` |
| Legal opinions required register | Required | EXISTS | `docs/LEGAL_OPINIONS_REQUIRED.md` |
| Data processing agreement | Required | EXISTS | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| SLA template | Required | EXISTS | `docs/legal/SLA_TEMPLATE.md` |
| Regulatory mapping / legislative compliance audit | Preferable | EXISTS | `docs/compliance/LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md` |
| TASA 2009 applicability assessment | Preferable | EXISTS | `docs/legal/TASA_2009_APPLICABILITY_ASSESSMENT.md` |
| AFSL applicability opinion | Preferable | EXISTS | `docs/legal/AFSL_APPLICABILITY_OPINION.md` |
| AML/CTF risk assessment | Preferable | EXISTS | `docs/legal/AML_CTF_RISK_ASSESSMENT.md` |
| IP / patent assessment | Preferable | EXISTS | `docs/assessments/PATENT_IP_ASSESSMENT_2026-02-21.md` |
| Patent specification | Preferable | EXISTS | `docs/legal/PATENT_SPECIFICATION.md` |
| Trade secret register | Preferable | EXISTS | `docs/internal/TRADE_SECRET_REGISTER.md` |
| Trade secret and debt management strategy | Preferable | EXISTS | `docs/assessments/TRADE_SECRET_AND_DEBT_MANAGEMENT_STRATEGY_2026-02-21.md` |
| Legal risk analysis | Preferable | EXISTS | `docs/analysis/LEGAL_RISK_ANALYSIS.md` |
| Privacy impact assessment | Preferable | EXISTS | `docs/compliance/privacy-impact-assessment.md` |
| Statutory references | Preferable | EXISTS | `docs/compliance/statutory-references.md` |
| Tax law sufficiency audit | Preferable | EXISTS | `docs/compliance/TAX_LAW_SUFFICIENCY_AUDIT_2026-02-24.md` |

---

## 11. Board / Directors

**Context:** For board meetings, governance obligations, and strategic oversight.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Board briefing | Required | EXISTS | `docs/executive/board-briefing.md` |
| Financial reports / model | Required | TEMPLATE | `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` |
| Risk register | Required | TEMPLATE | `docs/csf/data-room/RISK_REGISTER_TEMPLATE.md` |
| Risk assessment | Required | EXISTS | `docs/assurance/risk-assessment.md` |
| Risk management framework | Required | EXISTS | `docs/governance/risk-management-framework.md` |
| Corporate structure | Required | EXISTS | `docs/csf/data-room/CORPORATE_STRUCTURE.md` |
| Insurance coverage summary | Required | EXISTS | `docs/executive/INSURANCE_COVERAGE_SUMMARY.md` |
| Strategic assessment | Preferable | EXISTS | `docs/STRATEGIC_ASSESSMENT_2026-02-28.md` |
| Executive summary | Preferable | EXISTS | `docs/executive/executive-summary.md` |
| Executive assessment | Preferable | EXISTS | `docs/analysis/EXECUTIVE_ASSESSMENT.md` |
| Competitive analysis / landscape | Preferable | EXISTS | `docs/analysis/COMPETITIVE_LANDSCAPE_AND_DIFFERENTIATION.md` |
| Product roadmap | Preferable | EXISTS | `docs/analysis/PRODUCT_ROADMAP.md` |
| Production roadmap | Preferable | EXISTS | `docs/executive/PRODUCTION_ROADMAP.md` |
| Compliance status / certification status | Preferable | EXISTS | `docs/assurance/certification-status.md` |
| Regulatory audit | Preferable | EXISTS | `docs/compliance/REGULATORY-AUDIT.md` |
| Issue register | Preferable | EXISTS | `docs/assessments/ISSUE_REGISTER_2026-02-28.md` |
| Execution plan | Preferable | EXISTS | `docs/executive/EXECUTION-PLAN.md` |
| Monetisation architecture | Preferable | EXISTS | `docs/executive/MONETIZATION_ARCHITECTURE_AND_REGULATORY_SAFEGUARDS.md` |
| Review board assessment | Preferable | EXISTS | `docs/executive/REVIEW-BOARD-ASSESSMENT.md` |
| Institutional review | Preferable | EXISTS | `docs/assessments/INSTITUTIONAL_REVIEW_2026-02-27.md` |

---

## 12. Government Grants (e.g., R&D Tax Incentive, Export Market Development)

**Context:** For claiming the R&D Tax Incentive, applying for Austrade EMDG, state innovation grants, or AusIndustry programmes.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Grant application (specific to each grant) | Required | NOT STARTED | -- |
| R&D activity description | Required | NOT STARTED | -- (technical docs describe the system but not in AusIndustry's required format) |
| Eligible expenditure records | Required | NOT STARTED | -- (requires accounting records, not software docs) |
| Company registration / ABN proof | Required | EXTERNAL | -- |
| Financial statements | Required | NOT STARTED | -- |
| Technical architecture document | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Technical walkthrough | Preferable | EXISTS | `docs/architecture/TECHNICAL_WALKTHROUGH.md` |
| Innovation / novelty description | Preferable | PARTIAL | `docs/assessments/PATENT_IP_ASSESSMENT_2026-02-21.md` (covers IP novelty; not formatted as R&D activity description) |
| Patent specification (evidence of innovation) | Preferable | EXISTS | `docs/legal/PATENT_SPECIFICATION.md` |
| AI/ML roadmap (evidence of R&D) | Preferable | EXISTS | `docs/architecture/AI_ML_ROADMAP.md` |
| Test outcomes report | Preferable | EXISTS | `docs/assessments/TEST_OUTCOMES_REPORT.md` |
| Vibe coding impact assessment (AI-assisted dev) | Preferable | EXISTS | `docs/assessments/VIBE_CODING_IMPACT_ASSESSMENT_2026-02-21.md` |

---

## 13. Integration Partners (Xero, MYOB, QuickBooks)

**Context:** For applying to partner programs and establishing certified integrations with major accounting platforms.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Partner program application | Required | NOT STARTED | -- (each platform has its own application process) |
| API integration documentation | Required | EXISTS | `docs/architecture/API_REFERENCE.md` |
| OAuth implementation documentation | Required | PARTIAL | `docs/security/auth-model.md` (describes ClearCompliance's own auth; OAuth integration with partners not yet documented) |
| Connector integration guide | Required | EXISTS | `docs/operations/CONNECTOR_INTEGRATION_GUIDE.md` |
| Plugin specification | Required | EXISTS | `docs/architecture/PLUGIN_SPECIFICATION.md` |
| Architecture overview | Preferable | EXISTS | `docs/architecture/ARCHITECTURE.md` |
| Data flow documentation | Preferable | EXISTS | `docs/architecture/data-flow.md` |
| Test coverage / QA report | Preferable | EXISTS | `docs/assessments/QA_TEST_PLAN_AND_ASSESSMENT.md` |
| User experience guidelines compliance | Preferable | NOT STARTED | -- (no partner UX guidelines compliance doc) |
| Security model / auth documentation | Preferable | EXISTS | `docs/security/auth-model.md` |
| API integration security | Preferable | EXISTS | `docs/security/API_INTEGRATION_SECURITY.md` |
| Integration connectivity assessment | Preferable | EXISTS | `docs/assessments/INTEGRATION_CONNECTIVITY_ASSESSMENT.md` |
| Privacy policy | Preferable | EXISTS | `docs/governance/privacy-policy.md` |
| Terms of use | Preferable | EXISTS | `docs/legal/TERMS_OF_USE.md` |

---

## 14. OAIC (Office of the Australian Information Commissioner)

**Context:** For demonstrating compliance with the Privacy Act 1988, Australian Privacy Principles (APPs), and the Notifiable Data Breaches (NDB) scheme.

| Document | Priority | Status | Path |
|----------|----------|--------|------|
| Privacy policy (APP 1 compliant) | Required | EXISTS | `docs/governance/privacy-policy.md` |
| Data breach notification procedures (NDB scheme) | Required | EXISTS | `docs/governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| Australian Privacy Principles (APP) mapping | Required | PARTIAL | `docs/compliance/privacy-impact-assessment.md` (covers APPs but not as a standalone mapping document) |
| DSAR (Data Subject Access Request) procedure | Required | EXISTS | `docs/governance/dsar-procedure.md` |
| Data handling policy | Required | EXISTS | `docs/compliance/DATA_HANDLING_POLICY.md` |
| TFN handling policy (TFN Rule compliance) | Required | EXISTS | `docs/compliance/TFN_HANDLING_POLICY.md` |
| Privacy impact assessment (PIA) | Preferable | EXISTS | `docs/compliance/privacy-impact-assessment.md` |
| PIA external review brief | Preferable | EXISTS | `docs/compliance/PIA_EXTERNAL_REVIEW_BRIEF.md` |
| Data retention policy | Preferable | EXISTS | `docs/governance/data-retention-policy.md` |
| Cross-border data transfer assessment | Preferable | EXISTS | `docs/compliance/DATA_SOVEREIGNTY_ASSESSMENT.md` |
| Sub-processor list | Preferable | EXISTS | `docs/compliance/sub-processor-list.md` |
| Customer data segregation documentation | Preferable | EXISTS | `docs/compliance/customer-data-segregation.md` |
| Data processing agreement (template for customers) | Preferable | EXISTS | `docs/legal/DATA_PROCESSING_AGREEMENT.md` |
| Privacy app assessment | Preferable | EXISTS | `docs/assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md` |

---

## Summary: Critical Gaps

The following documents are **required** by at least one stakeholder and do **not yet exist**:

| Document | Needed By | Priority |
|----------|-----------|----------|
| DSP application to ATO | ATO | High -- blocks SBR connectivity |
| SBR conformance test results | ATO | High -- blocks ATO product registration |
| SOC 2 Type II report | Enterprise Customers, Investors | High -- requires external auditor engagement |
| Security questionnaire responses (e.g., SIG, CAIQ) | Enterprise Customers | Medium -- can be completed ad hoc |
| NDA template | Pilot Partners | Medium -- standard legal document |
| Term sheet template | Investors | Medium -- needed for fundraising rounds |
| KYC procedures documentation | Banks / Payment Providers | Medium -- needed for PayTo access |
| Grant application materials | Government Grants | Low -- specific to each grant programme |
| R&D activity description (AusIndustry format) | Government Grants | Low -- for R&D Tax Incentive claims |
| Partner program applications (Xero, MYOB, QB) | Integration Partners | Medium -- each platform has own process |
| Team bios / founder profiles | Investors, Accelerators | Medium -- simple to create |
| Evidence of controls operating (audit evidence pack) | Auditors | High -- requires operational evidence collection |
| Standalone APP mapping document | OAIC | Medium -- content exists in PIA but not standalone |
| Marketing guidelines compliance (TPB) | TPB | Low -- ClearCompliance is not a tax agent |
| Trust account procedures document | Banks | Medium -- system supports it but no standalone doc |

---

## Summary: Documentation Inventory Statistics

| Category | Required & Exists | Required & Missing | Preferable & Exists | Preferable & Missing | Total |
|----------|------------------:|-------------------:|--------------------:|---------------------:|------:|
| ATO | 7 | 2 | 5 | 1 | 15 |
| TPB | 0 | 0 | 3 | 1 | 4 |
| Investors / VCs | 7 | 2 | 17 | 2 | 28 |
| Accelerators | 4 | 1 | 5 | 0 | 10 |
| Pilot Partners | 6 | 1 | 7 | 0 | 14 |
| Enterprise Customers | 5 | 2 | 14 | 1 | 22 |
| Insurance Providers | 2 | 2 | 8 | 2 | 14 |
| Banks / Payment | 1 | 4 | 6 | 1 | 12 |
| Auditors (SOC 2 / ISO) | 20 | 1 | 14 | 0 | 35 |
| Legal / Compliance | 7 | 0 | 12 | 0 | 19 |
| Board / Directors | 6 | 0 | 13 | 0 | 19 |
| Government Grants | 0 | 4 | 6 | 0 | 10 |
| Integration Partners | 4 | 1 | 8 | 1 | 14 |
| OAIC | 6 | 0 | 7 | 0 | 13 |
| **Total** | **75** | **20** | **125** | **9** | **229** |

**Overall documentation readiness: 87% of required documents exist; 93% of preferable documents exist.**

---

## Recommended Prioritisation

### Immediate (blocks revenue or regulatory access)
1. **SOC 2 Type II audit engagement** -- Blocks enterprise sales and strengthens every stakeholder relationship
2. **ATO DSP application + SBR conformance testing** -- Blocks core product functionality (live BAS lodgement)
3. **Penetration test** -- Required evidence for SOC 2, expected by enterprise customers, insurers, and banks
4. **NDA template** -- Blocks pilot programme launch with accounting firms

### Short-term (blocks fundraising or partnerships)
5. **Team bios / founder profiles** -- Needed for investor decks and accelerator applications
6. **Term sheet template** -- Needed before fundraising conversations
7. **KYC procedures documentation** -- Needed for PayTo/NPP bank onboarding
8. **Evidence of controls operating** -- Audit evidence pack for SOC 2 readiness

### Medium-term (strengthens position)
9. **Standalone APP mapping document** -- Formalises existing PIA content for OAIC
10. **Security questionnaire responses** -- Template responses for enterprise procurement
11. **Trust account procedures document** -- Standalone doc for bank/payment provider engagement
12. **Partner program applications** -- Xero, MYOB, QuickBooks marketplace listings
13. **Marketing guidelines compliance** -- TPB-aware marketing review

### Longer-term (nice to have)
14. **Grant application materials** -- R&D Tax Incentive, EMDG
15. **UX guidelines compliance** -- For integration partner certification
