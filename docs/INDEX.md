# Documentation Index

**Last updated:** 2026-02-28
**Version:** 1.42.0 | **Active documents:** 303 | **Archived:** 8 | **Total lines:** ~103,600

---

> **ACTION REQUIRED — Documents Needing Your Input**
>
> **[USER_INPUT_REQUIRED_REGISTER.md](assessments/USER_INPUT_REQUIRED_REGISTER.md)** is the master index of all ~608 placeholder fields across 43 files that need owner input before commercial launch. It is organised by priority (P1 company identity → P6 templates) with a 30-minute quick-start checklist. Start there.

---

## Getting Started

| Document | Lines | Description |
|----------|------:|-------------|
| [README.md](README.md) | 35 | Documentation hub — key documents and authority rules |
| [QUICKSTART.md](QUICKSTART.md) | 292 | Docker, local dev, and desktop app setup |
| [USER_GUIDE.md](USER_GUIDE.md) | 371 | End-user guide for the webapp |
| [LOCAL_PROTOTYPING.md](LOCAL_PROTOTYPING.md) | 217 | Local prototyping guide |

---

## Architecture (12 docs)

System design, API surface, and technical specifications.

| Document | Lines | Description |
|----------|------:|-------------|
| [ARCHITECTURE.md](architecture/ARCHITECTURE.md) | 288 | High-level system architecture |
| [TECHNICAL_WALKTHROUGH.md](architecture/TECHNICAL_WALKTHROUGH.md) | 1,226 | Full technical walkthrough of the platform |
| [API_REFERENCE.md](architecture/API_REFERENCE.md) | 1,008 | All ~261 HTTP endpoints |
| [data-flow.md](architecture/data-flow.md) | 1,024 | Data flow through connectors, ledger, allocations |
| [architecture-diagrams.md](architecture/architecture-diagrams.md) | 960 | 20 Mermaid diagrams for all subsystems |
| [AWS_KMS_MIGRATION.md](architecture/AWS_KMS_MIGRATION.md) | 622 | AWS KMS envelope encryption migration architecture |
| [BACKUP_IMMUTABILITY_ARCHITECTURE.md](architecture/BACKUP_IMMUTABILITY_ARCHITECTURE.md) | 707 | S3 Object Lock backup immutability architecture |
| [trust-boundaries.md](architecture/trust-boundaries.md) | 447 | Trust boundary analysis (network → auth → RBAC → data) |
| [invariants.md](architecture/invariants.md) | 412 | Ledger immutability, period locking, idempotency |
| [AI_ML_ROADMAP.md](architecture/AI_ML_ROADMAP.md) | 339 | AI/ML feature roadmap |
| [PLUGIN_SPECIFICATION.md](architecture/PLUGIN_SPECIFICATION.md) | 267 | Tax jurisdiction plugin interface |
| [system-overview.md](architecture/system-overview.md) | 213 | Domain model overview |

---

## Architecture Decision Records (14 docs)

Formal records of significant architectural decisions.

| Document | Description |
|----------|-------------|
| [README.md](adr/README.md) | ADR index, process, and lifecycle |
| [0000-template.md](adr/0000-template.md) | ADR template |
| [0001-period-model.md](adr/0001-period-model.md) | Period model (quarterly/monthly, lock lifecycle) |
| [0002-ledger-invariants.md](adr/0002-ledger-invariants.md) | Ledger immutability and determinism |
| [0003-idempotency.md](adr/0003-idempotency.md) | Idempotency across mutations |
| [0004-contract-validation.md](adr/0004-contract-validation.md) | Zod contract / schema validation |
| [0005-connector-credential-storage.md](adr/0005-connector-credential-storage.md) | Connector credential encryption |
| [0006-audit-log-integrity.md](adr/0006-audit-log-integrity.md) | Audit log hash-chain tamper protection |
| [0007-evidence-verification.md](adr/0007-evidence-verification.md) | Evidence pack verification |
| [0008-regulator-access.md](adr/0008-regulator-access.md) | Scoped regulator access tokens |
| [0009-demo-seed.md](adr/0009-demo-seed.md) | Demo seed strategy |
| [0010-testing-strategy.md](adr/0010-testing-strategy.md) | Testing strategy (Vitest + Playwright) |
| [0011-config-validation.md](adr/0011-config-validation.md) | Startup config validation |
| [0012-api-versioning-strategy.md](adr/0012-api-versioning-strategy.md) | API versioning strategy (Proposed) |

---

## Analysis (11 docs)

Strategic analyses, market evaluations, and readiness reviews.

| Document | Lines | Description |
|----------|------:|-------------|
| [GAP_CLOSURE_PLAN.md](analysis/GAP_CLOSURE_PLAN.md) | 860 | Gap closure phased plan |
| [LEGAL_RISK_ANALYSIS.md](analysis/LEGAL_RISK_ANALYSIS.md) | 847 | Comprehensive legal risk analysis |
| [PRICING_STRATEGY.md](analysis/PRICING_STRATEGY.md) | 832 | Pricing strategy |
| [PRODUCTION_READINESS_REVIEW.md](analysis/PRODUCTION_READINESS_REVIEW.md) | 697 | Production readiness review |
| [INVESTMENT_ANALYSIS.md](analysis/INVESTMENT_ANALYSIS.md) | 553 | Series A investment analysis |
| [PROCUREMENT_ANALYSIS.md](analysis/PROCUREMENT_ANALYSIS.md) | 413 | Multi-organisation procurement evaluation |
| [PRODUCT_ROADMAP.md](analysis/PRODUCT_ROADMAP.md) | 410 | Product roadmap |
| [PURPOSE_DRIFT_ANALYSIS.md](analysis/PURPOSE_DRIFT_ANALYSIS.md) | 386 | Purpose drift analysis |
| [COMPETITIVE_ANALYSIS.md](analysis/COMPETITIVE_ANALYSIS.md) | 281 | Market comparative analysis |
| [CRITICAL_ADOPTION_BLOCKERS.md](analysis/CRITICAL_ADOPTION_BLOCKERS.md) | 229 | Critical adoption blockers |
| [EXECUTIVE_ASSESSMENT.md](analysis/EXECUTIVE_ASSESSMENT.md) | 99 | Executive assessment |

---

## Security (11 docs)

Authentication, authorization, cryptography, and threat modelling.

| Document | Lines | Description |
|----------|------:|-------------|
| [API_INTEGRATION_SECURITY.md](security/API_INTEGRATION_SECURITY.md) | 628 | API integration security controls |
| [threat-model.md](security/threat-model.md) | 547 | STRIDE threat model (19 threats, risk matrix) |
| [logging.md](security/logging.md) | 540 | Security audit logging and privilege monitoring |
| [auth-model.md](security/auth-model.md) | 483 | JWT auth, refresh tokens, regulator tokens |
| [permissions.md](security/permissions.md) | 458 | RBAC capability matrix (6 roles, 49 actions) |
| [pentest-results-template.md](security/pentest-results-template.md) | 343 | Penetration test results template |
| [SBOM.md](security/SBOM.md) | 341 | Software Bill of Materials |
| [ATTACK_SURFACE_ANALYSIS.md](security/ATTACK_SURFACE_ANALYSIS.md) | 261 | Attack surface analysis |
| [CRYPTO_CANONICALIZATION.md](security/CRYPTO_CANONICALIZATION.md) | 167 | Canonical JSON, SHA-256, Ed25519 signing spec |
| [essential-eight-assessment.md](security/essential-eight-assessment.md) | 126 | ACSC Essential Eight maturity self-assessment |
| [pentest-engagement.md](security/pentest-engagement.md) | 82 | Penetration testing engagement plan and RFP template |

---

## AI (1 doc)

AI transparency and governance.

| Document | Lines | Description |
|----------|------:|-------------|
| [AI_TRANSPARENCY_REPORT.md](ai/AI_TRANSPARENCY_REPORT.md) | 180 | AI feature transparency report (APP 8 disclosure) |

---

## Compliance (33 docs)

Regulatory standards mapping, tax rules, and privacy.

| Document | Lines | Description |
|----------|------:|-------------|
| [ATO_COMPLIANCE_AUDIT_2025-26.md](compliance/ATO_COMPLIANCE_AUDIT_2025-26.md) | 889 | ATO compliance audit for 2025-26 FY |
| [DSPANZ_SSAM_SELF_ASSESSMENT.md](compliance/DSPANZ_SSAM_SELF_ASSESSMENT.md) | 881 | DSP ANZ Software Security Assessment Model |
| [PLATFORM_COMPLIANCE_ASSESSMENT.md](compliance/PLATFORM_COMPLIANCE_ASSESSMENT.md) | 853 | Platform compliance assessment |
| [LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md](compliance/LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md) | 738 | Legislative compliance audit |
| [calculation-methodology.md](compliance/calculation-methodology.md) | 684 | PAYGW, GST, Super, FBT calculation methods |
| [PROVIDER_CERTIFICATION_READINESS.md](compliance/PROVIDER_CERTIFICATION_READINESS.md) | 592 | Provider certification readiness assessment |
| [TAX_LAW_SUFFICIENCY_AUDIT_2026-02-24.md](compliance/TAX_LAW_SUFFICIENCY_AUDIT_2026-02-24.md) | 531 | Tax law sufficiency audit |
| [DATA_HANDLING_POLICY.md](compliance/DATA_HANDLING_POLICY.md) | 451 | Data handling and classification policy |
| [rules-engine.md](compliance/rules-engine.md) | 429 | Tax rules engine and validation logic |
| [REGULATORY-AUDIT.md](compliance/REGULATORY-AUDIT.md) | 415 | Regulatory technical audit findings |
| [SOC2_SYSTEM_DESCRIPTION.md](compliance/SOC2_SYSTEM_DESCRIPTION.md) | 392 | SOC 2 system description |
| [ATO_RATES_AND_RULES_VERIFICATION.md](compliance/ATO_RATES_AND_RULES_VERIFICATION.md) | 389 | ATO rates, rules, and thresholds verification |
| [edge-cases.md](compliance/edge-cases.md) | 362 | Tax calculation edge cases and boundary conditions |
| [ATO_PRODUCT_REGISTER_PREPARATION.md](compliance/ATO_PRODUCT_REGISTER_PREPARATION.md) | 332 | ATO Product Register preparation checklist |
| [ISMS_SCOPE_STATEMENT.md](compliance/ISMS_SCOPE_STATEMENT.md) | 326 | ISMS scope statement (ISO 27001) |
| [DATA_SOVEREIGNTY_ASSESSMENT.md](compliance/DATA_SOVEREIGNTY_ASSESSMENT.md) | 300 | Data sovereignty and Anthropic DPA assessment |
| [statutory-references.md](compliance/statutory-references.md) | 251 | Australian tax legislation references |
| [dsp-osf-mapping.md](compliance/dsp-osf-mapping.md) | 249 | ATO Digital Service Provider framework mapping |
| [sub-processor-list.md](compliance/sub-processor-list.md) | 219 | Sub-processor list |
| [customer-data-segregation.md](compliance/customer-data-segregation.md) | 206 | Multi-tenant data isolation controls |
| [soc2-tsc-mapping.md](compliance/soc2-tsc-mapping.md) | 178 | SOC 2 Trust Services Criteria mapping |
| [iso27001-soa.md](compliance/iso27001-soa.md) | 161 | ISO 27001 Statement of Applicability |
| [TFN_HANDLING_POLICY.md](compliance/TFN_HANDLING_POLICY.md) | 116 | TFN handling and security policy |
| [privacy-impact-assessment.md](compliance/privacy-impact-assessment.md) | 114 | Privacy Act 1988 impact assessment |
| [iso27001-gap-assessment.md](compliance/iso27001-gap-assessment.md) | 104 | ISO 27001:2022 clause-by-clause gap assessment |
| [CYBER_SECURITY_ACT_2024_MAPPING.md](compliance/CYBER_SECURITY_ACT_2024_MAPPING.md) | 93 | Cyber Security Act 2024 mapping |
| [soc2-engagement.md](compliance/soc2-engagement.md) | 82 | SOC 2 Type II engagement plan |
| [pia-signoff-checklist.md](compliance/pia-signoff-checklist.md) | 71 | Privacy Impact Assessment signoff checklist (APPs) |
| [TAX_SPEC_CONTENTS.md](compliance/TAX_SPEC_CONTENTS.md) | 63 | Tax specification table of contents |
| [SOC2_READINESS_ASSESSMENT.md](compliance/SOC2_READINESS_ASSESSMENT.md) | 466 | SOC 2 Type I readiness assessment (TSC criteria mapping) |
| [CERTIFICATION_PROCESS_PLAN.md](compliance/CERTIFICATION_PROCESS_PLAN.md) | 424 | Certification process plan (SOC 2, ISO 27001, ATO DSP) |
| [PIA_EXTERNAL_REVIEW_BRIEF.md](compliance/PIA_EXTERNAL_REVIEW_BRIEF.md) | 337 | PIA external review engagement brief |
| [annual-regulatory-review.md](compliance/annual-regulatory-review.md) | 62 | Annual regulatory review calendar |

---

## Governance (43 docs)

Internal policies, frameworks, and access controls.

| Document | Lines | Description |
|----------|------:|-------------|
| [network-security-policy.md](governance/network-security-policy.md) | 560 | Network security policy (NSP-001) |
| [capacity-management-plan.md](governance/capacity-management-plan.md) | 512 | Capacity management plan (CMP-001) |
| [employee-handbook.md](governance/employee-handbook.md) | 486 | Employee handbook |
| [DOCUMENT_FORMAT_AND_STANDARDS_GUIDE.md](governance/DOCUMENT_FORMAT_AND_STANDARDS_GUIDE.md) | 446 | Document format and standards guide |
| [BREACH_NOTIFICATION_PROCEDURE.md](governance/BREACH_NOTIFICATION_PROCEDURE.md) | 430 | Breach notification procedure (NDB scheme) |
| [cryptographic-controls-policy.md](governance/cryptographic-controls-policy.md) | 423 | Cryptographic controls policy (CCP-001) |
| [configuration-management-policy.md](governance/configuration-management-policy.md) | 422 | Configuration management policy |
| [dsar-procedure.md](governance/dsar-procedure.md) | 405 | Data Subject Access Request procedure |
| [security-awareness-training.md](governance/security-awareness-training.md) | 380 | Security awareness training programme |
| [management-review-records.md](governance/management-review-records.md) | 378 | ISMS management review records |
| [internal-audit-programme.md](governance/internal-audit-programme.md) | 373 | Internal audit programme |
| [cloud-security-policy.md](governance/cloud-security-policy.md) | 372 | Cloud security policy |
| [nonconformity-corrective-action.md](governance/nonconformity-corrective-action.md) | 351 | Nonconformity and corrective action (NCA-001) |
| [security-metrics-report.md](governance/security-metrics-report.md) | 351 | Security metrics report |
| [security-architecture.md](governance/security-architecture.md) | 339 | Security architecture and control catalogue |
| [risk-management-framework.md](governance/risk-management-framework.md) | 323 | Enterprise risk management framework |
| [information-security-objectives.md](governance/information-security-objectives.md) | 316 | Information security objectives |
| [competency-matrix.md](governance/competency-matrix.md) | 277 | Competency matrix |
| [isms-communication-plan.md](governance/isms-communication-plan.md) | 256 | ISMS communication plan (ICP-001) |
| [disaster-recovery-bcp.md](governance/disaster-recovery-bcp.md) | 251 | Disaster recovery and business continuity |
| [access-policy.md](governance/access-policy.md) | 245 | Access management policy |
| [risk-treatment-plan.md](governance/risk-treatment-plan.md) | 230 | Risk treatment plan |
| [information-security-policy.md](governance/information-security-policy.md) | 223 | Information security policy |
| [incident-response.md](governance/incident-response.md) | 211 | GOV-IR-001: Incident response plan with compliance playbooks |
| [data-retention-policy.md](governance/data-retention-policy.md) | 187 | Data retention and disposal policy |
| [change-management.md](governance/change-management.md) | 185 | Change management procedures |
| [penetration-testing-process.md](governance/penetration-testing-process.md) | 183 | Penetration testing process |
| [secure-sdlc-policy.md](governance/secure-sdlc-policy.md) | 183 | Secure software development lifecycle |
| [privacy-policy.md](governance/privacy-policy.md) | 182 | Privacy policy |
| [vulnerability-management-policy.md](governance/vulnerability-management-policy.md) | 172 | Vulnerability management |
| [vendor-management-policy.md](governance/vendor-management-policy.md) | 168 | Third-party vendor management |
| [personnel-security-policy.md](governance/personnel-security-policy.md) | 164 | Personnel security policy |
| [DATA_BREACH_RESPONSE_PLAN.md](governance/DATA_BREACH_RESPONSE_PLAN.md) | 162 | Data breach response plan |
| [acceptable-use-policy.md](governance/acceptable-use-policy.md) | 150 | Acceptable use policy |
| [BRANCH_PROTECTION.md](governance/BRANCH_PROTECTION.md) | 123 | Branch protection rules |
| [physical-security-statement.md](governance/physical-security-statement.md) | 118 | Physical security controls statement |
| [asset-register.md](governance/asset-register.md) | 115 | ISO 27001 A.8 information asset register (20 assets) |
| [EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md](governance/EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md) | 425 | External legal engagement brief (AFSL, AML, Banking, TASA) |
| [PENTEST_RFP.md](governance/PENTEST_RFP.md) | 354 | Penetration test RFP (CREST-certified vendor shortlist) |
| [WCAG_AUDIT_ENGAGEMENT_BRIEF.md](governance/WCAG_AUDIT_ENGAGEMENT_BRIEF.md) | 324 | WCAG 2.2 AA audit engagement brief |
| [supplier-security-assessments.md](governance/supplier-security-assessments.md) | 489 | Supplier security assessments — 8 vendors (ISO 27001 A.15) |
| [DECISIONS.md](governance/DECISIONS.md) | 76 | Architecture decision records |
| [external-assessments.md](governance/external-assessments.md) | 39 | External assessment tracker (master schedule) |

---

## Operations (26 docs)

Deployment, monitoring, and day-to-day operations.

| Document | Lines | Description |
|----------|------:|-------------|
| [CONNECTOR_INTEGRATION_GUIDE.md](operations/CONNECTOR_INTEGRATION_GUIDE.md) | 887 | Connector integration procedures |
| [deployment.md](operations/deployment.md) | 746 | Full deployment guide (Docker, AWS, K8s, GCP, Azure) |
| [AWS_DEPLOYMENT_ARCHITECTURE.md](operations/AWS_DEPLOYMENT_ARCHITECTURE.md) | 583 | AWS ECS Fargate architecture deep-dive |
| [AWS_TRANSITION_GUIDE.md](operations/AWS_TRANSITION_GUIDE.md) | 557 | AWS transition and migration guide |
| [failure-recovery.md](operations/failure-recovery.md) | 492 | Failure recovery procedures |
| [PWA_SETUP.md](operations/PWA_SETUP.md) | 453 | Progressive Web App setup guide |
| [monitoring.md](operations/monitoring.md) | 449 | Monitoring, alerting, and observability |
| [AWS_DEPLOYMENT_GUIDE.md](operations/AWS_DEPLOYMENT_GUIDE.md) | 436 | AWS deployment step-by-step guide |
| [runbooks.md](operations/runbooks.md) | 388 | 7 core operational runbooks (deploy, migrate, rotate, incident, restore, scale, demo) |
| [MOBILE_APPS.md](operations/MOBILE_APPS.md) | 366 | iOS/Android Capacitor mobile app guide |
| [manual-test-checklist.md](operations/manual-test-checklist.md) | 355 | Pre-release manual test checklist |
| [GITHUB_SECRETS_SETUP.md](operations/GITHUB_SECRETS_SETUP.md) | 323 | GitHub Actions secrets configuration |
| [postmortem-template.md](operations/postmortem-template.md) | 291 | Incident postmortem template |
| [OPERATIONS.md](operations/OPERATIONS.md) | 300 | Operational procedures overview |
| [AWS_PRODUCTION_ARCHITECTURE.md](operations/AWS_PRODUCTION_ARCHITECTURE.md) | 259 | AWS production architecture specification |
| [PERFORMANCE.md](operations/PERFORMANCE.md) | 256 | Performance benchmarks and optimisation |
| [DISTRIBUTION.md](operations/DISTRIBUTION.md) | 238 | Desktop app distribution guide |
| [MIGRATIONS.md](operations/MIGRATIONS.md) | 228 | Database migration strategy |
| [WINDOWS_INSTALLER.md](operations/WINDOWS_INSTALLER.md) | 221 | Windows NSIS installer build guide |
| [VERTICAL_SLICE_SPEC.md](operations/VERTICAL_SLICE_SPEC.md) | 210 | Vertical slice specification |
| [POLICY_CHANGE_PIPELINE.md](operations/POLICY_CHANGE_PIPELINE.md) | 203 | Tax policy change monitoring pipeline |
| [CODE_SIGNING.md](operations/CODE_SIGNING.md) | 179 | Code signing procedures |
| [GIT_WORKFLOW.md](operations/GIT_WORKFLOW.md) | 164 | Git workflow and tagging strategy |
| [PRODUCTION_READINESS.md](operations/PRODUCTION_READINESS.md) | 102 | Production readiness checklist |
| [SLO_DEFINITIONS.md](operations/SLO_DEFINITIONS.md) | 121 | Service Level Objective definitions |
| [dr-testing-plan.md](operations/dr-testing-plan.md) | 85 | Disaster recovery testing plan (ISO 27001 A.17) |

---

## Runbooks (8 docs)

Specialised operational procedures.

| Document | Lines | Description |
|----------|------:|-------------|
| [aws-operations.md](runbooks/aws-operations.md) | 639 | AWS-specific operational procedures |
| [BACKUP_RESTORE_RUNBOOK.md](runbooks/BACKUP_RESTORE_RUNBOOK.md) | 484 | Backup and restore procedures |
| [database-maintenance.md](runbooks/database-maintenance.md) | 244 | Database maintenance tasks |
| [certificate-renewal.md](runbooks/certificate-renewal.md) | 161 | TLS certificate renewal |
| [failover.md](runbooks/failover.md) | 155 | Failover procedures |
| [scaling.md](runbooks/scaling.md) | 151 | Scaling procedures |
| [BREAK_GLASS_PROCEDURE.md](runbooks/BREAK_GLASS_PROCEDURE.md) | 160 | Break-glass emergency access procedure |
| [key-rotation.md](runbooks/key-rotation.md) | 71 | Cryptographic key rotation |

---

## Integrity (3 docs)

Ledger design, determinism proofs, and reconciliation.

| Document | Lines | Description |
|----------|------:|-------------|
| [ledger-design.md](integrity/ledger-design.md) | 669 | Double-entry ledger architecture |
| [reconciliation.md](integrity/reconciliation.md) | 587 | Reconciliation engine design |
| [determinism-proof.md](integrity/determinism-proof.md) | 470 | Mathematical proof of calculation determinism |

---

## Assessments (74 docs)

Product evaluations, reviews, audits, and strategic analyses.

| Document | Lines | Description |
|----------|------:|-------------|
| [ASSESSOR_RECOMMENDATIONS_2026-02-25.md](assessments/ASSESSOR_RECOMMENDATIONS_2026-02-25.md) | 380 | Consolidated recommendations from all assessors — prioritised action plan |
| [REASSESSMENT_2026-02-25.md](assessments/REASSESSMENT_2026-02-25.md) | 340 | Multi-assessor reassessment at v1.40.0 (all 22 personas + 12 panels) |
| [PLATFORM_ASSESSMENT_PERSONAS.md](assessments/PLATFORM_ASSESSMENT_PERSONAS.md) | 1,102 | Platform assessment — 23 persona deep-dives |
| [INSTITUTIONAL_REVIEW_2026-02-27.md](assessments/INSTITUTIONAL_REVIEW_2026-02-27.md) | 1,022 | Unified institutional review (regulatory, investment, board, red team) |
| [PERSONA_CROSS_REFERENCE_AND_IMPROVEMENT_PLAN.md](assessments/PERSONA_CROSS_REFERENCE_AND_IMPROVEMENT_PLAN.md) | 894 | Persona cross-reference and improvement plan (33/33 resolved) |
| [QA_TEST_PLAN_AND_ASSESSMENT.md](assessments/QA_TEST_PLAN_AND_ASSESSMENT.md) | 762 | QA test plan and quality assessment |
| [**USER_INPUT_REQUIRED_REGISTER.md**](assessments/USER_INPUT_REQUIRED_REGISTER.md) | **667** | **Master index of ~608 placeholder fields across 43 files needing owner input** |
| [UX_AUDIT_PART3_A11Y_PERF.md](assessments/UX_AUDIT_PART3_A11Y_PERF.md) | 666 | UX audit part 3 — accessibility and performance |
| [COMPREHENSIVE_ASSESSMENT_2026.md](assessments/COMPREHENSIVE_ASSESSMENT_2026.md) | 606 | Comprehensive product assessment |
| [CONSOLIDATED_GAP_IMPLEMENTATION_PLAN_2026-02-24.md](assessments/CONSOLIDATED_GAP_IMPLEMENTATION_PLAN_2026-02-24.md) | 587 | Consolidated gap implementation plan |
| [UX_WORKFLOW_ASSESSMENT.md](assessments/UX_WORKFLOW_ASSESSMENT.md) | 549 | UX workflow assessment |
| [UNIFIED_GAP_REMEDIATION_PLAN_2026-02-24.md](assessments/UNIFIED_GAP_REMEDIATION_PLAN_2026-02-24.md) | 545 | Unified gap remediation plan |
| [UX_AUDIT_PART2_IA_FLOWS.md](assessments/UX_AUDIT_PART2_IA_FLOWS.md) | 526 | UX audit part 2 — information architecture and flows |
| [PRODUCTION-READINESS.md](assessments/PRODUCTION-READINESS.md) | 434 | Production readiness build guide |
| [PROTOTYPE_READINESS_2026-02-17.md](assessments/PROTOTYPE_READINESS_2026-02-17.md) | 415 | Prototype readiness assessment |
| [PANEL-REVIEW.md](assessments/PANEL-REVIEW.md) | 412 | Independent critical panel review |
| [STAKEHOLDER_ASSESSMENT.md](assessments/STAKEHOLDER_ASSESSMENT.md) | 411 | Stakeholder assessment |
| [STRATEGIC-SYNTHESIS.md](assessments/STRATEGIC-SYNTHESIS.md) | 403 | Strategic synthesis (4-panel reconciliation) |
| [STALE_DOCUMENTATION_REGISTER.md](assessments/STALE_DOCUMENTATION_REGISTER.md) | 395 | Stale documentation register |
| [STAKEHOLDER_REQUIREMENTS_ASSESSMENT.md](assessments/STAKEHOLDER_REQUIREMENTS_ASSESSMENT.md) | 386 | Stakeholder requirements assessment |
| [SPECIALIST_PLATFORM_ASSESSMENT.md](assessments/SPECIALIST_PLATFORM_ASSESSMENT.md) | 362 | Specialist platform assessment |
| [HOSTILE-STRESS-TEST.md](assessments/HOSTILE-STRESS-TEST.md) | 346 | Hostile red-team stress test |
| [TRADE_SECRET_AND_DEBT_MANAGEMENT_STRATEGY_2026-02-21.md](assessments/TRADE_SECRET_AND_DEBT_MANAGEMENT_STRATEGY_2026-02-21.md) | 343 | Trade secret and tech debt management strategy |
| [INTEGRATION_CONNECTIVITY_ASSESSMENT.md](assessments/INTEGRATION_CONNECTIVITY_ASSESSMENT.md) | 341 | Integration connectivity assessment |
| [UX_AUDIT_PART1_HEURISTICS.md](assessments/UX_AUDIT_PART1_HEURISTICS.md) | 339 | UX audit part 1 — heuristic evaluation |
| [CERTIFICATION_AUDIT_2026-02-20.md](assessments/CERTIFICATION_AUDIT_2026-02-20.md) | 337 | Certification readiness audit |
| [PLACEHOLDER_TEXT_AUDIT.md](assessments/PLACEHOLDER_TEXT_AUDIT.md) | 330 | Placeholder text audit |
| [PRODUCTION_STRUCTURAL_CHANGES.md](assessments/PRODUCTION_STRUCTURAL_CHANGES.md) | 310 | Production structural changes register |
| [PILLAR_ASSESSMENT_2026-02-21.md](assessments/PILLAR_ASSESSMENT_2026-02-21.md) | 307 | Pillar assessment |
| [SECURITY_PRIVACY_LEGAL_ASSESSMENT.md](assessments/SECURITY_PRIVACY_LEGAL_ASSESSMENT.md) | 305 | Security, privacy, and legal assessment |
| [PROCESS_MECHANICS_AUDIT.md](assessments/PROCESS_MECHANICS_AUDIT.md) | 283 | APGMS process mechanics audit (business logic, tax formulas) |
| [PILOT_PROGRAMME_GUIDE_2026-02-21.md](assessments/PILOT_PROGRAMME_GUIDE_2026-02-21.md) | 282 | Pilot programme guide |
| [FRONTEND_STATE_AUDIT_2026-02-21.md](assessments/FRONTEND_STATE_AUDIT_2026-02-21.md) | 282 | Frontend state management audit |
| [BACKEND_SERVICES_AUDIT_2026-02-21.md](assessments/BACKEND_SERVICES_AUDIT_2026-02-21.md) | 268 | Backend services audit |
| [TAX_KNOWLEDGE_ASSESSMENT_2026-02-21.md](assessments/TAX_KNOWLEDGE_ASSESSMENT_2026-02-21.md) | 255 | Tax knowledge assessment |
| [VIBE_CODING_IMPACT_ASSESSMENT_2026-02-21.md](assessments/VIBE_CODING_IMPACT_ASSESSMENT_2026-02-21.md) | 252 | AI-assisted development impact assessment |
| [LINK_INVENTORY.md](assessments/LINK_INVENTORY.md) | 250 | Documentation link inventory |
| [TAX_COVERAGE_AND_INGESTION_2026-02-21.md](assessments/TAX_COVERAGE_AND_INGESTION_2026-02-21.md) | 240 | Tax coverage and data ingestion assessment |
| [CODEBASE_AUDIT_FIX_PLAN.md](assessments/CODEBASE_AUDIT_FIX_PLAN.md) | 238 | Codebase audit fix plan |
| [PATENT_IP_ASSESSMENT_2026-02-21.md](assessments/PATENT_IP_ASSESSMENT_2026-02-21.md) | 233 | Patent and IP assessment |
| [GITHUB_DOCUMENTATION_TRIAGE.md](assessments/GITHUB_DOCUMENTATION_TRIAGE.md) | 233 | GitHub documentation triage |
| [STRESS_TEST_REPORT.md](assessments/STRESS_TEST_REPORT.md) | 232 | Full-stack stress test report |
| [GIT_AND_GITHUB_PRACTICES_AUDIT.md](assessments/GIT_AND_GITHUB_PRACTICES_AUDIT.md) | 222 | Git and GitHub practices audit |
| [AUDIT-react-mutations-context.md](assessments/AUDIT-react-mutations-context.md) | 218 | React mutations and context audit |
| [UX_AUDIT_2026-02-18.md](assessments/UX_AUDIT_2026-02-18.md) | 215 | UX audit (18 Feb 2026) |
| [VALUATION_ASSESSMENT_2026-02-21.md](assessments/VALUATION_ASSESSMENT_2026-02-21.md) | 210 | Valuation assessment |
| [COMPETITIVE_FEATURE_ANALYSIS.md](assessments/COMPETITIVE_FEATURE_ANALYSIS.md) | 207 | Competitive feature analysis |
| [COMPETITIVE_GAP_ANALYSIS_2026-02-21.md](assessments/COMPETITIVE_GAP_ANALYSIS_2026-02-21.md) | 200 | Competitive gap analysis |
| [DEVELOPMENT_EFFORT_ESTIMATE.md](assessments/DEVELOPMENT_EFFORT_ESTIMATE.md) | 196 | Development effort estimate |
| [TEST_OUTCOMES_REPORT.md](assessments/TEST_OUTCOMES_REPORT.md) | 195 | Test outcomes report |
| [TESTING_CONFIDENCE_FRAMEWORK.md](assessments/TESTING_CONFIDENCE_FRAMEWORK.md) | 188 | Testing confidence framework |
| [PRODUCTION_READINESS_ASSESSMENT.md](assessments/PRODUCTION_READINESS_ASSESSMENT.md) | 186 | Market viability assessment |
| [EVIDENCE_PACK_VERIFIER_EXPLAINED_2026-02-21.md](assessments/EVIDENCE_PACK_VERIFIER_EXPLAINED_2026-02-21.md) | 169 | Evidence pack verifier explained |
| [ASSESSMENT_CURRENCY_REPORT_2026-02-24.md](assessments/ASSESSMENT_CURRENCY_REPORT_2026-02-24.md) | 150 | Assessment currency report |
| [REPO_HEALTH_AUDIT_2026-02-15.md](assessments/REPO_HEALTH_AUDIT_2026-02-15.md) | 127 | Repository health audit (8.5/10) |
| [WIZARD_ASSESSMENT.md](assessments/WIZARD_ASSESSMENT.md) | 117 | Startup wizard assessment |
| [MOCK_VS_PRODUCTION.md](assessments/MOCK_VS_PRODUCTION.md) | 116 | Mock vs production gap analysis |
| [URL_REPLACEMENTS_2026-02-18.md](assessments/URL_REPLACEMENTS_2026-02-18.md) | 112 | URL replacements register |
| [DOCUMENTATION_GAP_ANALYSIS.md](assessments/DOCUMENTATION_GAP_ANALYSIS.md) | 111 | Documentation gap analysis |
| [PHASE_1_COMPLETION_REPORT.md](assessments/PHASE_1_COMPLETION_REPORT.md) | 102 | UX Phase 1 completion report |
| [WIZARD_PRODUCTION_GAPS.md](assessments/WIZARD_PRODUCTION_GAPS.md) | 102 | Wizard production gaps |
| [PHASE_3_COMPLETION_REPORT.md](assessments/PHASE_3_COMPLETION_REPORT.md) | 99 | UX Phase 3 completion report |
| [PHASE_2_COMPLETION_REPORT.md](assessments/PHASE_2_COMPLETION_REPORT.md) | 69 | UX Phase 2 completion report |
| [PRICING_STRATEGY_ASSESSMENT_2026-02-25.md](assessments/PRICING_STRATEGY_ASSESSMENT_2026-02-25.md) | 796 | Pricing strategy specialist assessment |
| [TECHNOLOGY_STACK_ASSESSMENT_2026-02-28.md](assessments/TECHNOLOGY_STACK_ASSESSMENT_2026-02-28.md) | 680 | Technology stack production suitability assessment |
| [PRIVACY_APP_ASSESSMENT_2026-02-25.md](assessments/PRIVACY_APP_ASSESSMENT_2026-02-25.md) | 719 | Privacy (APP) specialist assessment |
| [LIABILITY_INSURANCE_ASSESSMENT_2026-02-25.md](assessments/LIABILITY_INSURANCE_ASSESSMENT_2026-02-25.md) | 654 | Liability and insurance specialist assessment |
| [CUSTOMER_SUCCESS_ASSESSMENT_2026-02-25.md](assessments/CUSTOMER_SUCCESS_ASSESSMENT_2026-02-25.md) | 646 | Customer success specialist assessment |
| [CONTENT_COPYWRITING_ASSESSMENT_2026-02-25.md](assessments/CONTENT_COPYWRITING_ASSESSMENT_2026-02-25.md) | 610 | Content and copywriting specialist assessment |
| [ACCESSIBILITY_ASSESSMENT_2026-02-25.md](assessments/ACCESSIBILITY_ASSESSMENT_2026-02-25.md) | 604 | Accessibility specialist assessment |
| [APP_DESIGN_ASSESSMENT_2026-02-25.md](assessments/APP_DESIGN_ASSESSMENT_2026-02-25.md) | 239 | App design specialist assessment |
| [DESIGN_STRATEGY_ADVICE_2026-02-25.md](assessments/DESIGN_STRATEGY_ADVICE_2026-02-25.md) | 51 | Design strategy advice |
| [url-report.md](assessments/url-report.md) | 65 | URL audit report |

---

## Assurance (3 docs)

Audit reports, certification tracking, and risk assessment.

| Document | Lines | Description |
|----------|------:|-------------|
| [risk-assessment.md](assurance/risk-assessment.md) | 665 | Formal risk assessment |
| [audit-report.md](assurance/audit-report.md) | 342 | Quality assurance audit report |
| [certification-status.md](assurance/certification-status.md) | 314 | Certification readiness tracker |

---

## Audit (14 docs)

Compliance audit deliverables and control mappings.

| Document | Lines | Description |
|----------|------:|-------------|
| [A_CONTROL_CATALOGUE_MAPPING.md](audit/A_CONTROL_CATALOGUE_MAPPING.md) | 528 | Control catalogue to implementation mapping |
| [F_API_SURFACE_ADDITIONS.md](audit/F_API_SURFACE_ADDITIONS.md) | 511 | API surface audit |
| [FULL_COMPLIANCE_AUDIT_S10.md](audit/FULL_COMPLIANCE_AUDIT_S10.md) | 502 | Full compliance audit (Sprint 10) |
| [D_PHASED_DELIVERY_PLAN.md](audit/D_PHASED_DELIVERY_PLAN.md) | 478 | Phased delivery plan (10/10 phases complete) |
| [C_NEW_CONTROLS_SPECIFICATION.md](audit/C_NEW_CONTROLS_SPECIFICATION.md) | 451 | New controls specification |
| [G_TESTING_RELEASE_GATES.md](audit/G_TESTING_RELEASE_GATES.md) | 369 | Testing and release gate criteria |
| [E_DATA_MODEL_ADDITIONS.md](audit/E_DATA_MODEL_ADDITIONS.md) | 321 | Data model additions audit |
| [H_PROGRAM_ASSURANCE_VERDICT.md](audit/H_PROGRAM_ASSURANCE_VERDICT.md) | 257 | Program assurance final verdict |
| [AGENT_DIAGNOSTIC_REPORT.md](audit/AGENT_DIAGNOSTIC_REPORT.md) | 255 | Agent diagnostic report |
| [DOCUMENTATION_COMPLIANCE_AUDIT.md](audit/DOCUMENTATION_COMPLIANCE_AUDIT.md) | 186 | Documentation compliance audit |
| [SYSTEM_COMPLIANCE_AUDIT.md](audit/SYSTEM_COMPLIANCE_AUDIT.md) | 177 | System compliance audit |
| [REPO_SETUP_AUDIT.md](audit/REPO_SETUP_AUDIT.md) | 176 | Repository setup audit |
| [B_GAP_TRACEABILITY_MATRIX.md](audit/B_GAP_TRACEABILITY_MATRIX.md) | 141 | Gap traceability matrix |
| [PROGRAM_ASSURANCE_RESPONSE_PACK.md](audit/PROGRAM_ASSURANCE_RESPONSE_PACK.md) | 62 | Program assurance response pack |

---

## Executive (12 docs)

Strategic documents for leadership and investors.

| Document | Lines | Description |
|----------|------:|-------------|
| [MONETIZATION_ARCHITECTURE_AND_REGULATORY_SAFEGUARDS.md](executive/MONETIZATION_ARCHITECTURE_AND_REGULATORY_SAFEGUARDS.md) | 921 | Monetization architecture and regulatory safeguards |
| [EXECUTION-PLAN.md](executive/EXECUTION-PLAN.md) | 684 | 90-day execution plan |
| [PITCH_DECK.md](executive/PITCH_DECK.md) | 474 | Investor pitch deck |
| [PRODUCTION_ROADMAP.md](executive/PRODUCTION_ROADMAP.md) | 472 | Production roadmap |
| [REVIEW-BOARD-ASSESSMENT.md](executive/REVIEW-BOARD-ASSESSMENT.md) | 384 | Review board assessment |
| [INSURANCE_COVERAGE_SUMMARY.md](executive/INSURANCE_COVERAGE_SUMMARY.md) | 353 | Insurance coverage summary |
| [EXIT_AND_MARKET_STRATEGIES.md](executive/EXIT_AND_MARKET_STRATEGIES.md) | 331 | Routes to market, revenue, and exit strategies |
| [INVESTOR-EVALUATION.md](executive/INVESTOR-EVALUATION.md) | 330 | Investment committee evaluation |
| [FINANCIAL_MODEL_TEMPLATE.md](executive/FINANCIAL_MODEL_TEMPLATE.md) | 281 | Financial model template |
| [BUSINESS_PARTNER_PACKAGE.md](executive/BUSINESS_PARTNER_PACKAGE.md) | 136 | Business partner package (BAS agent one-pager) |
| [board-briefing.md](executive/board-briefing.md) | 107 | Board briefing |
| [executive-summary.md](executive/executive-summary.md) | 81 | Executive summary |

---

## Demo (3 docs)

Demo environment setup, scripts, and test scenarios.

| Document | Lines | Description |
|----------|------:|-------------|
| [DEMO-SCRIPT.md](demo/DEMO-SCRIPT.md) | 823 | Full demo recording script (48 scenes, OBS Studio) |
| [DEMO_GUIDE.md](demo/DEMO_GUIDE.md) | 302 | Demo setup guide (full stack and client-only modes) |
| [STRESS_AND_EDGE_CASES.md](demo/STRESS_AND_EDGE_CASES.md) | 226 | Stress test and edge case scenarios |

---

## Legal (9 docs)

Legal agreements, regulatory assessments, and compliance opinions.

| Document | Lines | Description |
|----------|------:|-------------|
| [PATENT_SPECIFICATION.md](legal/PATENT_SPECIFICATION.md) | 612 | Patent specification |
| [LEGAL_REQUIREMENTS_GUIDE.md](legal/LEGAL_REQUIREMENTS_GUIDE.md) | 549 | Australian legal and regulatory requirements |
| [DATA_PROCESSING_AGREEMENT.md](legal/DATA_PROCESSING_AGREEMENT.md) | 483 | Data Processing Agreement template (INPUT REQUIRED) |
| [EULA.md](legal/EULA.md) | 434 | End User License Agreement (INPUT REQUIRED) |
| [SLA_TEMPLATE.md](legal/SLA_TEMPLATE.md) | 409 | Service Level Agreement template (INPUT REQUIRED) |
| [AML_CTF_RISK_ASSESSMENT.md](legal/AML_CTF_RISK_ASSESSMENT.md) | 286 | AML/CTF risk assessment (INPUT REQUIRED) |
| [AFSL_APPLICABILITY_OPINION.md](legal/AFSL_APPLICABILITY_OPINION.md) | 280 | AFSL applicability opinion (INPUT REQUIRED) |
| [TASA_2009_APPLICABILITY_ASSESSMENT.md](legal/TASA_2009_APPLICABILITY_ASSESSMENT.md) | 279 | TASA 2009 applicability assessment (INPUT REQUIRED) |
| [TERMS_OF_USE.md](legal/TERMS_OF_USE.md) | 151 | Terms of use |

---

## Learning (14 docs)

ClearLearn education module framework and course content.

| Document | Lines | Description |
|----------|------:|-------------|
| [LEARNING_FRAMEWORK.md](learning/LEARNING_FRAMEWORK.md) | 697 | ClearLearn education module framework |
| [ClearLearn_Certification_Framework.txt](learning/ClearLearn_Certification_Framework.txt) | 220 | Certification framework and pathways |
| [GTL-201_Tax_System.txt](learning/GTL-201_Tax_System.txt) | 35 | Course: Australian Tax System |
| [GTL-202_Income_Tax.txt](learning/GTL-202_Income_Tax.txt) | 35 | Course: Income Tax |
| [GTL-203_GST_Law.txt](learning/GTL-203_GST_Law.txt) | 35 | Course: GST Law |
| [GTL-204_Employment_Tax.txt](learning/GTL-204_Employment_Tax.txt) | 35 | Course: Employment Tax |
| [GTL-205_TAA.txt](learning/GTL-205_TAA.txt) | 35 | Course: Tax Agent Administration |
| [GTL-206_Records.txt](learning/GTL-206_Records.txt) | 35 | Course: Record Keeping |
| [GTL-207_Agents.txt](learning/GTL-207_Agents.txt) | 35 | Course: Tax Agents |
| [ADP-108_Audits_Reviews.txt](learning/ADP-108_Audits_Reviews.txt) | 40 | Course: Audits and Reviews |
| [PBP-301_Monthly.txt](learning/PBP-301_Monthly.txt) | 33 | Course: Monthly Procedures |
| [PBP-302_BAS.txt](learning/PBP-302_BAS.txt) | 33 | Course: BAS Procedures |
| [PBP-303_Annual.txt](learning/PBP-303_Annual.txt) | 33 | Course: Annual Procedures |
| [PBP-304_Evidence.txt](learning/PBP-304_Evidence.txt) | 33 | Course: Evidence Procedures |
| [PBP-305_Technology.txt](learning/PBP-305_Technology.txt) | 33 | Course: Technology Procedures |

---

## Marketing (2 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [MARKETING_COPY.md](marketing/MARKETING_COPY.md) | 336 | Marketing copy and messaging |
| [PRICING_AND_PRODUCT.md](marketing/PRICING_AND_PRODUCT.md) | 321 | Pricing tiers and product positioning |

---

## Specs (3 docs)

Design specifications for planned and delivered features.

| Document | Lines | Description |
|----------|------:|-------------|
| [BAS_WORKFLOW_ENHANCEMENT.md](specs/BAS_WORKFLOW_ENHANCEMENT.md) | 1,145 | BAS workflow dropdown spacing and data pull design spec |
| [UX_PHASED_DELIVERY_PLAN.md](specs/UX_PHASED_DELIVERY_PLAN.md) | 614 | UX phased delivery plan (6 phases; all complete) |
| [UX_IMPLEMENTATION_PLAN.md](specs/UX_IMPLEMENTATION_PLAN.md) | 520 | UX implementation plan |

---

## User Guides (1 doc)

End-user documentation.

| Document | Lines | Description |
|----------|------:|-------------|
| [TEAM_ROLES_GUIDE.md](user-guides/TEAM_ROLES_GUIDE.md) | 223 | Team roles and permissions guide |

---

## Partnerships (2 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [SAVVYWISE_PARTNERSHIP_PROPOSAL.md](partnerships/SAVVYWISE_PARTNERSHIP_PROPOSAL.md) | 696 | SavvyWise partnership proposal |
| [SAVVYWISE_ACCELERATOR_PROPOSAL.md](partnerships/SAVVYWISE_ACCELERATOR_PROPOSAL.md) | 328 | SavvyWise accelerator proposal |

---

## Internal (1 doc)

| Document | Lines | Description |
|----------|------:|-------------|
| [TRADE_SECRET_REGISTER.md](internal/TRADE_SECRET_REGISTER.md) | 90 | Trade secret register |

---

## CSF — Crowd-Sourced Funding (10 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [CSF_OFFER_DOCUMENT.md](csf/CSF_OFFER_DOCUMENT.md) | 349 | CSF offer document (DRAFT — 54 INPUT REQUIRED fields) |
| [investor-comms/QUARTERLY_UPDATE_TEMPLATE.md](csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md) | 199 | Quarterly investor update template |
| [data-room/GOVERNANCE_SUMMARY_TEMPLATE.md](csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md) | 193 | Governance summary (data room) |
| [campaign/BIRCHAL_CAMPAIGN_COPY.md](csf/campaign/BIRCHAL_CAMPAIGN_COPY.md) | 168 | Birchal campaign copy |
| [investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md](csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md) | 153 | Adverse event update template |
| [investor-comms/MONTHLY_UPDATE_TEMPLATE.md](csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md) | 99 | Monthly investor update template |
| [data-room/RISK_REGISTER_TEMPLATE.md](csf/data-room/RISK_REGISTER_TEMPLATE.md) | 80 | Risk register template |
| [data-room/USE_OF_FUNDS_TEMPLATE.md](csf/data-room/USE_OF_FUNDS_TEMPLATE.md) | 73 | Use of funds template |
| [data-room/CAP_TABLE_TEMPLATE.md](csf/data-room/CAP_TABLE_TEMPLATE.md) | 66 | Cap table template |
| [data-room/CORPORATE_STRUCTURE.md](csf/data-room/CORPORATE_STRUCTURE.md) | 63 | Corporate structure template |

---

## Archive (8 docs)

Historical documents preserved for reference. These are superseded by current docs above.

| Document | Original Location | Reason Archived |
|----------|-------------------|-----------------|
| [COMPREHENSIVE_AUDIT_REPORT.md](archive/COMPREHENSIVE_AUDIT_REPORT.md) | assessments/ | Stale (v0.1.15 phase naming, Jan 2026) |
| [MVP_ROADMAP.md](archive/MVP_ROADMAP.md) | apgms/ | Phases 0-2 complete |
| [PHASE_2_ROADMAP.md](archive/PHASE_2_ROADMAP.md) | executive/ | Phase 2 complete |
| [PHASE_3_ROADMAP.md](archive/PHASE_3_ROADMAP.md) | executive/ | Phase 3 complete |
| [audit/prototype-plan.md](archive/audit/prototype-plan.md) | audit/ | Early prototype planning |
| [audit/repo-gap-report.md](archive/audit/repo-gap-report.md) | audit/ | Gaps resolved |
| [audit/ux-acceptance-tests.md](archive/audit/ux-acceptance-tests.md) | audit/ | Tests now in codebase |
| [audit/ux-gap-report.md](archive/audit/ux-gap-report.md) | audit/ | Gaps resolved |

---

## Root-Level Documents

These live at the repository root, not in `docs/`:

| Document | Description |
|----------|-------------|
| [README.md](../README.md) | Project overview and quick start |
| [CHANGELOG.md](../CHANGELOG.md) | Release history (git-cliff generated) |
| [SECURITY.md](../SECURITY.md) | Security policy and vulnerability reporting |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Contribution guidelines |
| [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) | Code of conduct |
| [CONFIDENTIALITY.md](../CONFIDENTIALITY.md) | Confidentiality notice and classification |
| [LICENSE](../LICENSE) | Proprietary license |

---

## Internal Mirror (`_internal/`)

The `_internal/` directory at the repository root contains a mirror of 60 sensitive documents that should **never be shared externally**. These are copies of docs from `docs/` that contain confidential business, legal, financial, or strategic information. Subdirectories mirror the `docs/` structure:

| Subdirectory | Files | Content |
|--------------|------:|---------|
| `_internal/assessments/` | 21 | Valuations, competitive analysis, IP, pilot plans |
| `_internal/executive/` | 12 | Pitch deck, financials, roadmap, board briefing |
| `_internal/csf/` | 10 | Crowd-sourced funding offers, investor comms, data room |
| `_internal/legal/` | 9 | EULA, DPA, SLA, patent, AFSL, AML/CTF, TASA |
| `_internal/governance/` | 3 | Competency matrix, management reviews, security metrics |
| `_internal/marketing/` | 2 | Marketing copy, pricing and product |
| `_internal/partnerships/` | 2 | SavvyWise proposals |
| `_internal/compliance/` | 1 | Regulatory audit |
| `_internal/` (root) | 1 | Trade secret register |

> **Note:** `GitHub/CLAUDE.md` contains the Claude Code project instructions and is auto-managed.
