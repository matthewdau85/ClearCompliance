# GitHub Documentation Triage — What Should Stay and What Should Go

**Date:** 25 February 2026
**Total Files Audited:** 281 markdown files
**Repository:** matthewdau85/ClearCompliance (currently private)

---

## Executive Summary

62 of 281 documentation files contain sensitive business, legal, financial, or IP information that **must not be in a public repository**. If the repo were ever made public (or shared with external parties), these files need to be removed or moved to a separate private location.

---

## Category Breakdown

| Category | Count | Verdict |
|----------|-------|---------|
| **Public/README** | 18 | Safe for any GitHub repo |
| **Technical/Architecture** | 102 | Safe for GitHub (private repo preferred) |
| **Operational** | 42 | Borderline — review for hardcoded secrets |
| **Compliance/Governance** | 57 | Borderline — useful for transparency but contains gap assessments |
| **Internal/Sensitive** | 62 | **Must NOT be public** |

---

## Category 1: PUBLIC/README (18 files) — KEEP

Standard project housekeeping files. Safe in any context.

- `README.md`, `CHANGELOG.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `SECURITY.md`
- `DISTRIBUTION.md`, `WINDOWS_INSTALLER.md`, `MOBILE_APPS.md`
- `.github/ISSUE_TEMPLATE/bug_report.md`, `.github/ISSUE_TEMPLATE/feature_request.md`, `.github/pull_request_template.md`
- `docs/README.md`, `docs/INDEX.md`, `docs/QUICKSTART.md`, `docs/USER_GUIDE.md`
- `docs/adr/README.md`, `fixtures/demo/v1/README.md`, `tests/load/README.md`

---

## Category 2: TECHNICAL/ARCHITECTURE (102 files) — KEEP

Architecture docs, API specs, ADRs, security architecture, test plans, technical assessments. All appropriate for a GitHub repository. Includes:

- **ADRs** (13): `docs/adr/0001-period-model.md` through `0012-api-versioning-strategy.md`
- **Architecture** (10): `ARCHITECTURE.md`, `API_REFERENCE.md`, `PLUGIN_SPECIFICATION.md`, `TECHNICAL_WALKTHROUGH.md`, `data-flow.md`, etc.
- **Integrity** (3): `determinism-proof.md`, `ledger-design.md`, `reconciliation.md`
- **Security** (11): `auth-model.md`, `threat-model.md`, `permissions.md`, `SBOM.md`, etc.
- **Specs** (2): `BAS_WORKFLOW_ENHANCEMENT.md`, `UX_PHASED_DELIVERY_PLAN.md`
- **Technical assessments** (32): Backend/frontend audits, UX audits, test reports, etc.
- **Audit** (14): Control catalogue, gap traceability, delivery plan, etc.
- **Demo/testing** (3): `DEMO_GUIDE.md`, `DEMO-SCRIPT.md`, `STRESS_AND_EDGE_CASES.md`
- **Misc technical** (7): `AUDIT-react-mutations-context.md`, `STRESS_TEST_REPORT.md`, GitHub tooling files

---

## Category 3: INTERNAL/SENSITIVE (62 files) — MUST REMOVE IF PUBLIC

### Highest Risk (immediate removal required if repo becomes public)

| File | Risk | Why |
|------|------|-----|
| `docs/internal/TRADE_SECRET_REGISTER.md` | **CRITICAL** | Publishing destroys trade secret protection |
| `docs/legal/PATENT_SPECIFICATION.md` | **CRITICAL** | Publishing before filing destroys novelty |
| `docs/csf/CSF_OFFER_DOCUMENT.md` | **CRITICAL** | Draft securities offering — legal liability |
| `docs/executive/MONETIZATION_ARCHITECTURE_AND_REGULATORY_SAFEGUARDS.md` | **HIGH** | Classified "CONFIDENTIAL — Board & Legal Review Only" |
| `docs/executive/PITCH_DECK.md` | **HIGH** | Classified "Commercial-in-Confidence" |
| `docs/executive/FINANCIAL_MODEL_TEMPLATE.md` | **HIGH** | Revenue projections, unit economics |
| `docs/executive/EXIT_AND_MARKET_STRATEGIES.md` | **HIGH** | Classified "Founder-only strategic document" |

### Full List by Directory

**`docs/executive/` (12 files) — ALL SENSITIVE**

| File | Classification |
|------|---------------|
| `PITCH_DECK.md` | Commercial-in-Confidence — fundraising narrative, competitive positioning |
| `FINANCIAL_MODEL_TEMPLATE.md` | Commercial-in-Confidence — revenue projections, unit economics |
| `EXIT_AND_MARKET_STRATEGIES.md` | Founder-only — exit strategies, acquisition targets |
| `INVESTOR-EVALUATION.md` | Internal — investment committee evaluation with valuations |
| `BUSINESS_PARTNER_PACKAGE.md` | Commercial-in-Confidence — discloses zero-revenue status |
| `MONETIZATION_ARCHITECTURE_AND_REGULATORY_SAFEGUARDS.md` | Board & Legal Review Only — pricing strategies |
| `INSURANCE_COVERAGE_SUMMARY.md` | Commercial-in-Confidence — policy details, premiums |
| `EXECUTION-PLAN.md` | Internal — hiring, budget, go-to-market timelines |
| `REVIEW-BOARD-ASSESSMENT.md` | Internal — candid weaknesses and gaps |
| `board-briefing.md` | Internal — board briefing on status |
| `executive-summary.md` | Borderline — typically shared under NDA |
| `PRODUCTION_ROADMAP.md` | Internal — reveals what is not yet built |

**`docs/csf/` (9 files) — ALL SENSITIVE**

| File | Classification |
|------|---------------|
| `CSF_OFFER_DOCUMENT.md` | Draft securities offering document |
| `campaign/BIRCHAL_CAMPAIGN_COPY.md` | Named platform campaign copy |
| `data-room/CAP_TABLE_TEMPLATE.md` | Equity structure |
| `data-room/CORPORATE_STRUCTURE.md` | Entity hierarchy |
| `data-room/GOVERNANCE_SUMMARY_TEMPLATE.md` | Board composition |
| `data-room/RISK_REGISTER_TEMPLATE.md` | Business risks |
| `data-room/USE_OF_FUNDS_TEMPLATE.md` | Capital allocation |
| `investor-comms/MONTHLY_UPDATE_TEMPLATE.md` | Confidential investor updates |
| `investor-comms/QUARTERLY_UPDATE_TEMPLATE.md` | Confidential investor updates |
| `investor-comms/BAD_NEWS_UPDATE_TEMPLATE.md` | Crisis communication |

**`docs/partnerships/` (2 files) — ALL SENSITIVE**

| File | Classification |
|------|---------------|
| `SAVVYWISE_PARTNERSHIP_PROPOSAL.md` | Named party, specific terms |
| `SAVVYWISE_ACCELERATOR_PROPOSAL.md` | Named party, specific deliverables |

**`docs/marketing/` (2 files) — ALL SENSITIVE**

| File | Classification |
|------|---------------|
| `PRICING_AND_PRODUCT.md` | Pricing tiers, feature-gating |
| `MARKETING_COPY.md` | Pre-launch positioning and claims |

**`docs/legal/` (9 files) — ALL SENSITIVE**

| File | Classification |
|------|---------------|
| `AFSL_APPLICABILITY_OPINION.md` | Internal legal analysis — could be used adversarially |
| `AML_CTF_RISK_ASSESSMENT.md` | Internal risk ratings and mitigation gaps |
| `TASA_2009_APPLICABILITY_ASSESSMENT.md` | Regulatory exposure areas |
| `PATENT_SPECIFICATION.md` | Draft patent — pre-filing, novelty at risk |
| `LEGAL_REQUIREMENTS_GUIDE.md` | Compliance gaps identified |
| `DATA_PROCESSING_AGREEMENT.md` | DPA template (borderline) |
| `EULA.md` | EULA (borderline — typically published on website) |
| `SLA_TEMPLATE.md` | Uptime commitments, penalty structures |
| `TERMS_OF_USE.md` | Terms of use (borderline) |

**`docs/internal/` (1 file) — SENSITIVE**

| File | Classification |
|------|---------------|
| `TRADE_SECRET_REGISTER.md` | RESTRICTED — catalogues what company considers trade secrets |

**`docs/assessments/` (20 files) — SENSITIVE SUBSET**

| File | Classification |
|------|---------------|
| `TRADE_SECRET_AND_DEBT_MANAGEMENT_STRATEGY_2026-02-21.md` | IP protection strategy |
| `PATENT_IP_ASSESSMENT_2026-02-21.md` | Patentable features assessment |
| `VIBE_CODING_IMPACT_ASSESSMENT_2026-02-21.md` | AI-assisted development impact on valuation |
| `VALUATION_ASSESSMENT_2026-02-21.md` | Specific valuation figures |
| `COMPETITIVE_FEATURE_ANALYSIS.md` | Named competitor comparisons |
| `COMPETITIVE_GAP_ANALYSIS_2026-02-21.md` | Competitive moat assessment |
| `DEVELOPMENT_EFFORT_ESTIMATE.md` | Resource constraints, burn rate |
| `STRATEGIC-SYNTHESIS.md` | Unified decision-grade strategic analysis |
| `PILLAR_ASSESSMENT_2026-02-21.md` | Strengths and weaknesses |
| `SPECIALIST_PLATFORM_ASSESSMENT.md` | Candid gap analysis |
| `PRODUCTION_READINESS_ASSESSMENT.md` | What is NOT production-ready |
| `PROTOTYPE_READINESS_2026-02-17.md` | Fundraising readiness gaps |
| `PILOT_PROGRAMME_GUIDE_2026-02-21.md` | What needs to be built before customers |
| `SECURITY_PRIVACY_LEGAL_ASSESSMENT.md` | Compliance gaps |
| `CERTIFICATION_AUDIT_2026-02-20.md` | Specific deficiencies |
| `TAX_KNOWLEDGE_ASSESSMENT_2026-02-21.md` | Knowledge completeness gaps |
| `ASSESSMENT_CURRENCY_REPORT_2026-02-24.md` | Staleness of all assessments |
| `CONSOLIDATED_GAP_IMPLEMENTATION_PLAN_2026-02-24.md` | All known gaps |
| `UNIFIED_GAP_REMEDIATION_PLAN_2026-02-24.md` | All deficiencies |
| `USER_INPUT_REQUIRED_REGISTER.md` | Pending founder decisions |

**`docs/governance/` (3 files) — SENSITIVE SUBSET**

| File | Classification |
|------|---------------|
| `management-review-records.md` | Internal ISMS meeting records |
| `security-metrics-report.md` | Vulnerability counts, remediation timelines |
| `competency-matrix.md` | Organisational capabilities and gaps |

**`docs/compliance/` (1 file) — SENSITIVE**

| File | Classification |
|------|---------------|
| `REGULATORY-AUDIT.md` | Simulated regulatory assessment revealing compliance shortfalls |

**Root level (1 file)**

| File | Classification |
|------|---------------|
| `CONFIDENTIALITY.md` | Confidentiality notice (actually OK as a warning) |

---

## Category 4: OPERATIONAL (42 files) — KEEP (review for secrets)

Operations guides, runbooks, deployment docs. All 42 files in `docs/operations/`, `docs/runbooks/`, and operational governance files are appropriate for GitHub provided no hardcoded credentials, endpoints, or API keys are embedded.

---

## Category 5: COMPLIANCE/GOVERNANCE (57 files) — KEEP (borderline)

Compliance frameworks, regulatory mappings, ISO 27001 documentation, SOC 2 descriptions, privacy policies, and archived roadmaps. These are useful for demonstrating compliance maturity and are appropriate for a private GitHub repository. If the repo were made public, these would reveal internal compliance posture — acceptable risk for an enterprise SaaS but worth noting.

---

## Recommended Action Plan

### Phase 1: Immediate (if making repo public)

1. **Move 62 sensitive files** to a separate private repo (`ClearCompliance-internal`) or a private documentation platform (Notion, Confluence)
2. **Add to `.gitignore`**: `docs/executive/`, `docs/csf/`, `docs/partnerships/`, `docs/marketing/`, `docs/internal/`, `docs/legal/`
3. **Scrub git history** with `git filter-repo` to remove sensitive files from all historical commits

### Phase 2: Reorganisation

4. **Rename `docs/assessments/`** — Split into:
   - `docs/assessments/technical/` (32 files, safe)
   - `docs/assessments/strategic/` (20 files, sensitive → move to private)
5. **Rename `docs/governance/`** — Split into:
   - `docs/governance/policies/` (safe)
   - `docs/governance/internal/` (3 files, sensitive → move to private)

### Phase 3: Ongoing

6. **Establish a classification policy**: Every new doc must be tagged with a classification level (PUBLIC, INTERNAL, CONFIDENTIAL, RESTRICTED) in its header
7. **Add a pre-commit hook** or CI check that flags files in sensitive directories
8. **Annual review** of documentation classification

---

## Summary

| Action | Files | Effort |
|--------|-------|--------|
| Keep as-is | 219 | None |
| Must remove if public | 62 | Move to private repo/platform |
| Review for secrets | 42 | Grep for API keys, endpoints |

**While the repo remains private, all 281 files are fine where they are.** This triage becomes critical only if the repo is made public, shared with external auditors, or included in an open-source release.

---

**Prepared:** 25 February 2026
