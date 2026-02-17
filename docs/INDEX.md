# Documentation Index

**Last updated:** 2026-02-16
**Active documents:** 125 | **Archived:** 9 (+design-extract) | **Total lines:** ~37,100

---

## Getting Started

| Document | Description |
|----------|-------------|
| [README.md](README.md) | Documentation hub — key documents and authority rules |
| [QUICKSTART.md](QUICKSTART.md) | Docker, local dev, and desktop app setup |
| [USER_GUIDE.md](USER_GUIDE.md) | End-user guide for the webapp |

---

## Architecture (8 docs)

System design, API surface, and technical specifications.

| Document | Lines | Description |
|----------|------:|-------------|
| [ARCHITECTURE.md](architecture/ARCHITECTURE.md) | 262 | High-level system architecture |
| [API_REFERENCE.md](architecture/API_REFERENCE.md) | 876 | All 169 HTTP endpoints |
| [system-overview.md](architecture/system-overview.md) | 206 | Domain model overview |
| [data-flow.md](architecture/data-flow.md) | 1,024 | Data flow through connectors, ledger, allocations |
| [invariants.md](architecture/invariants.md) | 399 | Ledger immutability, period locking, idempotency |
| [trust-boundaries.md](architecture/trust-boundaries.md) | 436 | Trust boundary analysis (network → auth → RBAC → data) |
| [architecture-diagrams.md](architecture/architecture-diagrams.md) | 960 | 20 Mermaid diagrams for all subsystems |
| [PLUGIN_SPECIFICATION.md](architecture/PLUGIN_SPECIFICATION.md) | 267 | Tax jurisdiction plugin interface |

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

## Security (7 docs)

Authentication, authorization, cryptography, and threat modelling.

| Document | Lines | Description |
|----------|------:|-------------|
| [threat-model.md](security/threat-model.md) | 547 | STRIDE threat model (19 threats, risk matrix) |
| [auth-model.md](security/auth-model.md) | 483 | JWT auth, refresh tokens, regulator tokens |
| [permissions.md](security/permissions.md) | 399 | RBAC capability matrix (6 roles, 94 actions) |
| [logging.md](security/logging.md) | 540 | Security audit logging and privilege monitoring |
| [CRYPTO_CANONICALIZATION.md](security/CRYPTO_CANONICALIZATION.md) | 167 | Canonical JSON, SHA-256, Ed25519 signing spec |
| [essential-eight-assessment.md](security/essential-eight-assessment.md) | — | ACSC Essential Eight maturity self-assessment |
| [pentest-engagement.md](security/pentest-engagement.md) | — | Penetration testing engagement plan and RFP template |

---

## Compliance (16 docs)

Regulatory standards mapping, tax rules, and privacy.

| Document | Lines | Description |
|----------|------:|-------------|
| [REGULATORY-AUDIT.md](compliance/REGULATORY-AUDIT.md) | 363 | Regulatory technical audit findings |
| [calculation-methodology.md](compliance/calculation-methodology.md) | 684 | PAYGW, GST, Super, FBT calculation methods |
| [rules-engine.md](compliance/rules-engine.md) | 429 | Tax rules engine and validation logic |
| [edge-cases.md](compliance/edge-cases.md) | 343 | Tax calculation edge cases and boundary conditions |
| [statutory-references.md](compliance/statutory-references.md) | 251 | Australian tax legislation references |
| [dsp-osf-mapping.md](compliance/dsp-osf-mapping.md) | 249 | ATO Digital Service Provider framework mapping |
| [customer-data-segregation.md](compliance/customer-data-segregation.md) | 206 | Multi-tenant data isolation controls |
| [soc2-tsc-mapping.md](compliance/soc2-tsc-mapping.md) | 178 | SOC 2 Trust Services Criteria mapping |
| [iso27001-soa.md](compliance/iso27001-soa.md) | 161 | ISO 27001 Statement of Applicability |
| [privacy-impact-assessment.md](compliance/privacy-impact-assessment.md) | 114 | Privacy Act 1988 impact assessment |
| [TAX_SPEC_CONTENTS.md](compliance/TAX_SPEC_CONTENTS.md) | 61 | Tax specification table of contents |
| [ATO_RATES_AND_RULES_VERIFICATION.md](compliance/ATO_RATES_AND_RULES_VERIFICATION.md) | 410 | ATO rates, rules, and thresholds verification |
| [annual-regulatory-review.md](compliance/annual-regulatory-review.md) | — | Annual regulatory review calendar |
| [iso27001-gap-assessment.md](compliance/iso27001-gap-assessment.md) | — | ISO 27001:2022 clause-by-clause gap assessment |
| [pia-signoff-checklist.md](compliance/pia-signoff-checklist.md) | — | Privacy Impact Assessment signoff checklist (APPs) |
| [soc2-engagement.md](compliance/soc2-engagement.md) | — | SOC 2 Type II engagement plan |

---

## Governance (21 docs)

Internal policies, frameworks, and access controls.

| Document | Lines | Description |
|----------|------:|-------------|
| [incident-response.md](governance/incident-response.md) | 211 | GOV-IR-001: Incident response plan with compliance playbooks |
| [risk-management-framework.md](governance/risk-management-framework.md) | 313 | Enterprise risk management framework |
| [security-architecture.md](governance/security-architecture.md) | 339 | Security architecture and control catalogue |
| [information-security-policy.md](governance/information-security-policy.md) | 223 | Information security policy |
| [disaster-recovery-bcp.md](governance/disaster-recovery-bcp.md) | 251 | Disaster recovery and business continuity |
| [access-policy.md](governance/access-policy.md) | 188 | Access management policy |
| [data-retention-policy.md](governance/data-retention-policy.md) | 185 | Data retention and disposal policy |
| [change-management.md](governance/change-management.md) | 185 | Change management procedures |
| [secure-sdlc-policy.md](governance/secure-sdlc-policy.md) | 183 | Secure software development lifecycle |
| [penetration-testing-process.md](governance/penetration-testing-process.md) | 183 | Penetration testing process |
| [privacy-policy.md](governance/privacy-policy.md) | 182 | Privacy policy |
| [vulnerability-management-policy.md](governance/vulnerability-management-policy.md) | 172 | Vulnerability management |
| [vendor-management-policy.md](governance/vendor-management-policy.md) | 168 | Third-party vendor management |
| [personnel-security-policy.md](governance/personnel-security-policy.md) | 164 | Personnel security policy |
| [acceptable-use-policy.md](governance/acceptable-use-policy.md) | 150 | Acceptable use policy |
| [BRANCH_PROTECTION.md](governance/BRANCH_PROTECTION.md) | 121 | Branch protection rules |
| [physical-security-statement.md](governance/physical-security-statement.md) | 118 | Physical security controls statement |
| [asset-register.md](governance/asset-register.md) | 90 | ISO 27001 A.8 information asset register (20 assets) |
| [DECISIONS.md](governance/DECISIONS.md) | 72 | Architecture decision records |
| [external-assessments.md](governance/external-assessments.md) | — | External assessment tracker (master schedule for all assessments) |
| [supplier-security-assessments.md](governance/supplier-security-assessments.md) | — | Supplier security assessment framework (ISO 27001 A.15) |

---

## Operations (11 docs)

Deployment, monitoring, and day-to-day operations.

| Document | Lines | Description |
|----------|------:|-------------|
| [deployment.md](operations/deployment.md) | 744 | Full deployment guide (Docker, AWS, K8s, GCP, Azure) |
| [AWS_DEPLOYMENT_ARCHITECTURE.md](operations/AWS_DEPLOYMENT_ARCHITECTURE.md) | 560 | AWS ECS Fargate architecture deep-dive |
| [failure-recovery.md](operations/failure-recovery.md) | 492 | Failure recovery procedures |
| [monitoring.md](operations/monitoring.md) | 449 | Monitoring, alerting, and observability |
| [runbooks.md](operations/runbooks.md) | 382 | 7 core operational runbooks (deploy, migrate, rotate, incident, restore, scale, demo) |
| [manual-test-checklist.md](operations/manual-test-checklist.md) | 353 | Pre-release manual test checklist |
| [OPERATIONS.md](operations/OPERATIONS.md) | 283 | Operational procedures overview |
| [PERFORMANCE.md](operations/PERFORMANCE.md) | 254 | Performance benchmarks and optimisation |
| [MIGRATIONS.md](operations/MIGRATIONS.md) | 226 | Database migration strategy |
| [GIT_WORKFLOW.md](operations/GIT_WORKFLOW.md) | 162 | Git workflow and tagging strategy |
| [dr-testing-plan.md](operations/dr-testing-plan.md) | — | Disaster recovery testing plan (ISO 27001 A.17) |

---

## Runbooks (7 docs)

Specialised operational procedures.

| Document | Lines | Description |
|----------|------:|-------------|
| [aws-operations.md](runbooks/aws-operations.md) | 639 | AWS-specific operational procedures |
| [BACKUP_RESTORE_RUNBOOK.md](runbooks/BACKUP_RESTORE_RUNBOOK.md) | 484 | Backup and restore procedures |
| [database-maintenance.md](runbooks/database-maintenance.md) | 244 | Database maintenance tasks |
| [certificate-renewal.md](runbooks/certificate-renewal.md) | 161 | TLS certificate renewal |
| [failover.md](runbooks/failover.md) | 155 | Failover procedures |
| [scaling.md](runbooks/scaling.md) | 151 | Scaling procedures |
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

## Assessments (8 docs)

Product evaluations, reviews, and strategic analyses.

| Document | Lines | Description |
|----------|------:|-------------|
| [QA_TEST_PLAN_AND_ASSESSMENT.md](assessments/QA_TEST_PLAN_AND_ASSESSMENT.md) | 756 | QA test plan and quality assessment |
| [COMPREHENSIVE_ASSESSMENT_2026.md](assessments/COMPREHENSIVE_ASSESSMENT_2026.md) | 605 | Comprehensive product assessment |
| [PRODUCTION-READINESS.md](assessments/PRODUCTION-READINESS.md) | 434 | Production readiness build guide |
| [PANEL-REVIEW.md](assessments/PANEL-REVIEW.md) | 421 | Independent critical panel review |
| [STRATEGIC-SYNTHESIS.md](assessments/STRATEGIC-SYNTHESIS.md) | 386 | Strategic synthesis (4-panel reconciliation) |
| [HOSTILE-STRESS-TEST.md](assessments/HOSTILE-STRESS-TEST.md) | 346 | Hostile red-team stress test |
| [PRODUCTION_READINESS_ASSESSMENT.md](assessments/PRODUCTION_READINESS_ASSESSMENT.md) | 186 | Market viability assessment |
| [REPO_HEALTH_AUDIT_2026-02-15.md](assessments/REPO_HEALTH_AUDIT_2026-02-15.md) | 127 | Repository health audit (8.5/10) |
| [PROCESS_MECHANICS_AUDIT.md](assessments/PROCESS_MECHANICS_AUDIT.md) | 283 | APGMS process mechanics audit (business logic, tax formulas) |

---

## Assurance (3 docs)

Audit reports, certification tracking, and risk assessment.

| Document | Lines | Description |
|----------|------:|-------------|
| [risk-assessment.md](assurance/risk-assessment.md) | 660 | Formal risk assessment |
| [audit-report.md](assurance/audit-report.md) | 341 | Quality assurance audit report |
| [certification-status.md](assurance/certification-status.md) | 313 | Certification readiness tracker |

---

## Audit (14 docs)

Compliance audit deliverables and control mappings.

| Document | Lines | Description |
|----------|------:|-------------|
| [A_CONTROL_CATALOGUE_MAPPING.md](audit/A_CONTROL_CATALOGUE_MAPPING.md) | 528 | Control catalogue to implementation mapping |
| [FULL_COMPLIANCE_AUDIT_S10.md](audit/FULL_COMPLIANCE_AUDIT_S10.md) | 493 | Full compliance audit (Sprint 10) |
| [F_API_SURFACE_ADDITIONS.md](audit/F_API_SURFACE_ADDITIONS.md) | 491 | API surface audit |
| [D_PHASED_DELIVERY_PLAN.md](audit/D_PHASED_DELIVERY_PLAN.md) | 457 | Phased delivery plan |
| [C_NEW_CONTROLS_SPECIFICATION.md](audit/C_NEW_CONTROLS_SPECIFICATION.md) | 451 | New controls specification |
| [G_TESTING_RELEASE_GATES.md](audit/G_TESTING_RELEASE_GATES.md) | 373 | Testing and release gate criteria |
| [E_DATA_MODEL_ADDITIONS.md](audit/E_DATA_MODEL_ADDITIONS.md) | 321 | Data model additions audit |
| [H_PROGRAM_ASSURANCE_VERDICT.md](audit/H_PROGRAM_ASSURANCE_VERDICT.md) | 257 | Program assurance final verdict |
| [AGENT_DIAGNOSTIC_REPORT.md](audit/AGENT_DIAGNOSTIC_REPORT.md) | 196 | Agent diagnostic report |
| [DOCUMENTATION_COMPLIANCE_AUDIT.md](audit/DOCUMENTATION_COMPLIANCE_AUDIT.md) | 186 | Documentation compliance audit |
| [SYSTEM_COMPLIANCE_AUDIT.md](audit/SYSTEM_COMPLIANCE_AUDIT.md) | 177 | System compliance audit |
| [REPO_SETUP_AUDIT.md](audit/REPO_SETUP_AUDIT.md) | 176 | Repository setup audit |
| [B_GAP_TRACEABILITY_MATRIX.md](audit/B_GAP_TRACEABILITY_MATRIX.md) | 97 | Gap traceability matrix |
| [PROGRAM_ASSURANCE_RESPONSE_PACK.md](audit/PROGRAM_ASSURANCE_RESPONSE_PACK.md) | 62 | Program assurance response pack |

---

## Executive (6 docs)

Strategic documents for leadership and investors.

| Document | Lines | Description |
|----------|------:|-------------|
| [EXECUTION-PLAN.md](executive/EXECUTION-PLAN.md) | 683 | 90-day execution plan |
| [PRODUCTION_ROADMAP.md](executive/PRODUCTION_ROADMAP.md) | 435 | Production roadmap |
| [REVIEW-BOARD-ASSESSMENT.md](executive/REVIEW-BOARD-ASSESSMENT.md) | 344 | Review board assessment |
| [INVESTOR-EVALUATION.md](executive/INVESTOR-EVALUATION.md) | 243 | Investment committee evaluation |
| [board-briefing.md](executive/board-briefing.md) | 87 | Board briefing |
| [executive-summary.md](executive/executive-summary.md) | 80 | Executive summary |

---

## Demo (3 docs)

Demo environment setup, scripts, and test scenarios.

| Document | Lines | Description |
|----------|------:|-------------|
| [DEMO-SCRIPT.md](demo/DEMO-SCRIPT.md) | 708 | Full demo recording script (48 scenes, OBS Studio) |
| [DEMO_GUIDE.md](demo/DEMO_GUIDE.md) | 296 | Demo setup guide (full stack and client-only modes) |
| [STRESS_AND_EDGE_CASES.md](demo/STRESS_AND_EDGE_CASES.md) | 292 | Stress test and edge case scenarios |

---

## Legal (3 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [LEGAL_REQUIREMENTS_GUIDE.md](legal/LEGAL_REQUIREMENTS_GUIDE.md) | 549 | Australian legal and regulatory requirements |
| [PATENT_SPECIFICATION.md](legal/PATENT_SPECIFICATION.md) | 425 | Patent specification |
| [TERMS_OF_USE.md](legal/TERMS_OF_USE.md) | 151 | Terms of use |

---

## Learning (1 doc)

| Document | Lines | Description |
|----------|------:|-------------|
| [LEARNING_FRAMEWORK.md](learning/LEARNING_FRAMEWORK.md) | 697 | ClearLearn education module framework |

---

## Marketing (2 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [PRICING_AND_PRODUCT.md](marketing/PRICING_AND_PRODUCT.md) | 284 | Pricing tiers and product positioning |
| [MARKETING_COPY.md](marketing/MARKETING_COPY.md) | 251 | Marketing copy and messaging |

---

## CSF — Crowd-Sourced Funding (10 docs)

| Document | Lines | Description |
|----------|------:|-------------|
| [CSF_OFFER_DOCUMENT.md](csf/CSF_OFFER_DOCUMENT.md) | 349 | CSF offer document (DRAFT) |
| [campaign/BIRCHAL_CAMPAIGN_COPY.md](csf/campaign/BIRCHAL_CAMPAIGN_COPY.md) | 168 | Birchal campaign copy |
| [investor-comms/QUARTERLY_UPDATE_TEMPLATE.md](csf/investor-comms/QUARTERLY_UPDATE_TEMPLATE.md) | 197 | Quarterly investor update template |
| [investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md](csf/investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md) | 151 | Adverse event update template |
| [investor-comms/MONTHLY_UPDATE_TEMPLATE.md](csf/investor-comms/MONTHLY_UPDATE_TEMPLATE.md) | 97 | Monthly investor update template |
| [data-room/GOVERNANCE_SUMMARY_TEMPLATE.md](csf/data-room/GOVERNANCE_SUMMARY_TEMPLATE.md) | 193 | Governance summary (data room) |
| [data-room/RISK_REGISTER_TEMPLATE.md](csf/data-room/RISK_REGISTER_TEMPLATE.md) | 80 | Risk register template |
| [data-room/USE_OF_FUNDS_TEMPLATE.md](csf/data-room/USE_OF_FUNDS_TEMPLATE.md) | 71 | Use of funds template |
| [data-room/CAP_TABLE_TEMPLATE.md](csf/data-room/CAP_TABLE_TEMPLATE.md) | 62 | Cap table template |
| [data-room/CORPORATE_STRUCTURE.md](csf/data-room/CORPORATE_STRUCTURE.md) | 61 | Corporate structure template |

---

## Archive (9 docs + design-extract)

Historical documents preserved for reference. These are superseded by current docs above.

| Document | Original Location | Reason Archived |
|----------|-------------------|-----------------|
| [COMPREHENSIVE_AUDIT_REPORT.md](archive/COMPREHENSIVE_AUDIT_REPORT.md) | assessments/ | Stale (v0.1.15 phase naming, Jan 2026) |
| [SESSION_REPORT_2026-02-03.md](archive/SESSION_REPORT_2026-02-03.md) | assessments/ | Superseded by later assessments |
| [MVP_ROADMAP.md](archive/MVP_ROADMAP.md) | apgms/ | Phases 0-2 complete |
| [PHASE_2_ROADMAP.md](archive/PHASE_2_ROADMAP.md) | executive/ | Phase 2 complete |
| [PHASE_3_ROADMAP.md](archive/PHASE_3_ROADMAP.md) | executive/ | Phase 3 complete |
| [audit/prototype-plan.md](archive/audit/prototype-plan.md) | audit/ | Early prototype planning |
| [audit/repo-gap-report.md](archive/audit/repo-gap-report.md) | audit/ | Gaps resolved |
| [audit/ux-acceptance-tests.md](archive/audit/ux-acceptance-tests.md) | audit/ | Tests now in codebase |
| [audit/ux-gap-report.md](archive/audit/ux-gap-report.md) | audit/ | Gaps resolved |
| [design-extract/](archive/design-extract/) | _design_extract/ | Historical Figma prototype (100+ files) |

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
| [DISTRIBUTION.md](../DISTRIBUTION.md) | Desktop app distribution guide |
| [LICENSE](../LICENSE) | Proprietary license |
