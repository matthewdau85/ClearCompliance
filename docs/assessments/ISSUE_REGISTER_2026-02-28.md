# Issue Register — 2026-02-28

> Comprehensive register of every issue found across all assessment documents.
> Covers 81 assessment files, 40+ governance/compliance docs.

## Status Key

| Status | Meaning |
|--------|---------|
| RESOLVED | Fixed in code or documented as design choice |
| OPEN | Not yet addressed |
| DEFERRED | Intentionally postponed to later phase |
| PENDING EXTERNAL | Requires vendor/lawyer/auditor engagement |

---

## CRITICAL — Commercial Readiness (6 items)

| ID | Issue | Source Document | Status | Owner |
|----|-------|-----------------|--------|-------|
| C-01 | Zero customers, no revenue, no market validation | HOSTILE-STRESS-TEST.md, PANEL-REVIEW.md | OPEN | Founder |
| C-02 | No ATO DSP registration — cannot electronically lodge BAS or STP | PROVIDER_CERTIFICATION_READINESS.md | OPEN | Founder + ATO |
| C-03 | No formal legal opinions (TASA/AFSL/AML-CTF) — internal assessments only | EXTERNAL_LEGAL_ENGAGEMENT_BRIEF.md | PENDING EXTERNAL | Legal counsel |
| C-04 | PayTo is mock-only — no real payment gateway integration | PRODUCTION_READINESS_ASSESSMENT.md | OPEN | Engineering |
| C-05 | SBR/STP integration is framework-only — no real ATO submission code | ATO_COMPLIANCE_AUDIT_2025-26.md | OPEN | Engineering |
| C-06 | Solo founder risk — bus factor of 1 | HOSTILE-STRESS-TEST.md | OPEN | Founder |

---

## HIGH — Security & Compliance (12 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| H-01 | SOC 2 Type II certification not obtained | SOC2_READINESS_ASSESSMENT.md | PENDING EXTERNAL | Framework complete; auditor engagement needed ($15-30K) |
| H-02 | Penetration testing not conducted | PENTEST_RFP.md | PENDING EXTERNAL | RFP drafted; vendor shortlist ready ($10-25K) |
| H-03 | ISO 27001 certification not obtained | ISMS_SCOPE_STATEMENT.md | PENDING EXTERNAL | Controls implemented; certification audit needed |
| H-04 | Professional indemnity insurance not bound | LIABILITY_INSURANCE_ASSESSMENT_2026-02-25.md | PENDING EXTERNAL | Quote $4-8K/yr; policy awaiting SOC 2 |
| H-05 | WCAG 2.2 AA not achieved (currently ~80% 2.1 AA) | ACCESSIBILITY_ASSESSMENT_2026-02-25.md | OPEN | 10 accessibility issues remain (~30-40h) |
| H-06 | AWS KMS not implemented (env var encryption key) | AWS_KMS_MIGRATION.md | DEFERRED | Architecture documented; Phase 5 |
| H-07 | No Infrastructure as Code (Terraform drafted only) | REPO_HEALTH_AUDIT_2026-02-15.md | DEFERRED | Phase 5 |
| H-08 | No production monitoring/alerting stack | PRODUCTION_READINESS_ASSESSMENT.md | OPEN | Health endpoints exist; dashboards/SLOs missing |
| H-09 | No backup immutability (S3 Object Lock) | BACKUP_IMMUTABILITY_ARCHITECTURE.md | DEFERRED | Architecture documented; Phase 5 |
| H-10 | No external PIA sign-off | PIA_EXTERNAL_REVIEW_BRIEF.md | PENDING EXTERNAL | Internal PIA complete; lawyer review needed ($3-5K) |
| H-11 | No WCAG external audit | WCAG_AUDIT_ENGAGEMENT_BRIEF.md | PENDING EXTERNAL | Internal assessment complete ($5-10K) |
| H-12 | No disaster recovery testing | OPERATIONS.md | OPEN | DR plan documented; never tested |

---

## HIGH — Tax Law Gaps (11 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| T-01 | Priority rules for multiple withholding obligations missing | TAX_LAW_SUFFICIENCY_AUDIT G-01 | DEFERRED | Phase 4 |
| T-02 | Division 14 non-cash benefits not handled | TAX_LAW_SUFFICIENCY_AUDIT G-02 | DEFERRED | Rare edge case |
| T-03 | Foreign exchange conversion for imported transactions missing | TAX_LAW_SUFFICIENCY_AUDIT G-03 | DEFERRED | Phase 5 |
| T-04 | GIC calculator not integrated into main dashboard/alerts | TAX_LAW_SUFFICIENCY_AUDIT G-04 | OPEN | Standalone endpoint exists |
| T-05 | Payment summary / income statement generation missing | TAX_LAW_SUFFICIENCY_AUDIT G-05 | DEFERRED | Phase 4 |
| T-06 | Division 293 super surcharge not calculated | TAX_LAW_SUFFICIENCY_AUDIT G-06 | DEFERRED | Affects high earners only |
| T-07 | Mixed supply GST apportionment not implemented | TAX_LAW_SUFFICIENCY_AUDIT G-07 | DEFERRED | Complex; rare |
| T-08 | Margin scheme GST not supported | TAX_LAW_SUFFICIENCY_AUDIT G-08 | DEFERRED | Property-specific |
| T-09 | Reverse charge (9A) for imported services not implemented | TAX_LAW_SUFFICIENCY_AUDIT G-09 | DEFERRED | Phase 5 |
| T-10 | FBT benefit categories incomplete (only Type 1/2 gross-up) | TAX_LAW_SUFFICIENCY_AUDIT G-10 | DEFERRED | Phase 4 |
| T-11 | SGC penalty calculation (Part 7 SGAA) incomplete | TAX_LAW_SUFFICIENCY_AUDIT G-11 | DEFERRED | Basic SGC calc exists |

---

## MEDIUM — Product & UX (20 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| P-01 | No visual brand identity (raw Tailwind defaults) | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~10h design work |
| P-02 | Settings page: 15+ cards in single scroll | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | Needs tab-based redesign |
| P-03 | Dashboard: 6-8 scrolls to see all data | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | Needs collapsible sections |
| P-04 | Typography lacks hierarchy (inconsistent headings) | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~5h |
| P-05 | Form inputs inconsistent (no shared primitives) | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~8h |
| P-06 | Chart styling generic (no brand colours) | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~5h |
| P-07 | Empty states inconsistent across pages | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~4h |
| P-08 | Modal widths vary randomly | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~2h |
| P-09 | 23 jargon terms in user-facing UI | CONTENT_COPYWRITING_ASSESSMENT_2026-02-25.md | OPEN | 15 of 20 rewrites pending |
| P-10 | Error messages mixed quality (some generic, some helpful) | CONTENT_COPYWRITING_ASSESSMENT_2026-02-25.md | OPEN | ~8h |
| P-11 | No command palette / keyboard shortcuts | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | DEFERRED | Phase 6 |
| P-12 | Chart colour-blindness: colour-only data series | ACCESSIBILITY_ASSESSMENT_2026-02-25.md | OPEN | ~6h |
| P-13 | Disabled button opacity fails WCAG 1.4.11 contrast | ACCESSIBILITY_ASSESSMENT_2026-02-25.md | OPEN | ~2h |
| P-14 | Toast notifications lack screen reader support | ACCESSIBILITY_ASSESSMENT_2026-02-25.md | OPEN | ~4h |
| P-15 | Period selector duplicated across 3 locations | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~3h |
| P-16 | No loading skeleton states (just spinners) | UX_COMPREHENSIVE_AUDIT_2026-02-28.md | OPEN | ~6h |
| P-17 | Multi-client dashboard not sorted by due date | CUSTOMER_SUCCESS_ASSESSMENT_2026-02-25.md | OPEN | ~2h |
| P-18 | Reconciliation variance attribution unclear | CUSTOMER_SUCCESS_ASSESSMENT_2026-02-25.md | OPEN | ~4h |
| P-19 | Email verification missing in wizard | PRODUCTION_READINESS_ASSESSMENT.md | OPEN | ~8h |
| P-20 | No dark mode refinement (defaults only) | DESIGN_STRATEGY_ADVICE_2026-02-25.md | DEFERRED | Phase 6 |

---

## MEDIUM — Engineering & Architecture (15 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| E-01 | No BAS forecasting (linear regression mentioned but not implemented) | Platform exploration | OPEN | ~15h |
| E-02 | No anomaly detection in main auto-sweep flow | Platform exploration | OPEN | AI feature is separate/optional |
| E-03 | No cross-period reconciliation | Platform exploration | OPEN | Each period siloed |
| E-04 | No ATO debt register integration | Platform exploration | OPEN | Requires ATO API |
| E-05 | No debt accumulation visualisation | Platform exploration | OPEN | High-impact sales tool |
| E-06 | No partial payment workflows | Platform exploration | OPEN | ATO accepts partial |
| E-07 | No payment plan modelling | Platform exploration | OPEN | For existing debt |
| E-08 | Reconciliation threshold is static (1% for all tax types) | Platform exploration | OPEN | Needs per-type thresholds |
| E-09 | IngestSweepService tightly coupled to allocation | Platform exploration | OPEN | Hard to debug independently |
| E-10 | No compliance rule engine (edge case validation) | Platform exploration | OPEN | Phase 5 |
| E-11 | 7 of 17 connectors <70% production-ready | BACKEND_SERVICES_AUDIT_2026-02-21.md | OPEN | ATO, PayTo critical |
| E-12 | BAS amendment workflow missing | ATO_COMPLIANCE_AUDIT_2025-26.md | OPEN | Phase 4 |
| E-13 | No BAS refund retention handling | LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md | OPEN | Phase 4 |
| E-14 | No email delivery system (notifications) | COMPREHENSIVE_ASSESSMENT_2026.md | OPEN | Phase 5 |
| E-15 | Prisma 5.22.0 not upgraded to 7.x | DEPENDENCY_UPGRADE_2026-02-28.md | DEFERRED | Dedicated migration needed |

---

## MEDIUM — Connector Readiness (8 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| CN-01 | Xero connector: 70-75% ready (pagination done, OAuth needs testing) | BACKEND_SERVICES_AUDIT_2026-02-21.md | OPEN | Phase 5 |
| CN-02 | Basiq connector: 70% ready (CDR auth flow needs live testing) | BACKEND_SERVICES_AUDIT_2026-02-21.md | OPEN | Phase 5 |
| CN-03 | MYOB connector: 50% ready (API mapping incomplete) | BACKEND_SERVICES_AUDIT_2026-02-21.md | OPEN | Phase 5 |
| CN-04 | QuickBooks connector: 40% ready (basic skeleton only) | BACKEND_SERVICES_AUDIT_2026-02-21.md | DEFERRED | Phase 6 |
| CN-05 | KeyPay connector: 50% ready (payroll import partial) | BACKEND_SERVICES_AUDIT_2026-02-21.md | OPEN | Phase 5 |
| CN-06 | Employment Hero connector: 40% ready (basic skeleton) | BACKEND_SERVICES_AUDIT_2026-02-21.md | DEFERRED | Phase 6 |
| CN-07 | ATO Portal connector: Framework only (no real submission) | ATO_COMPLIANCE_AUDIT_2025-26.md | OPEN | P0 blocker |
| CN-08 | PayTo gateway: Mock only (Monoova/Zepto not integrated) | PRODUCTION_READINESS_ASSESSMENT.md | OPEN | P0 blocker |

---

## LOW — Documentation & Polish (12 items)

| ID | Issue | Source Document | Status | Notes |
|----|-------|-----------------|--------|-------|
| D-01 | API OpenAPI spec not published (generated but not hosted) | DOCUMENTATION_GAP_ANALYSIS.md | OPEN | ~2h |
| D-02 | User guides for 3 personas only 50% complete | DOCUMENTATION_GAP_ANALYSIS.md | OPEN | ~20h |
| D-03 | Video tutorials not produced (scripts drafted) | DOCUMENTATION_GAP_ANALYSIS.md | DEFERRED | Phase 6 |
| D-04 | Admin runbook framework only (not automated) | DOCUMENTATION_GAP_ANALYSIS.md | OPEN | ~10h |
| D-05 | 2 broken external links in docs | LINK_INVENTORY.md | OPEN | ~1h |
| D-06 | 3 undated docs in ops/engineering | STALE_DOCUMENTATION_REGISTER.md | OPEN | ~1h |
| D-07 | react-router-dom 6→7 migration pending | DEPENDENCY_UPGRADE_2026-02-28.md | DEFERRED | 50+ file changes |
| D-08 | tailwindcss 3→4 migration pending | DEPENDENCY_UPGRADE_2026-02-28.md | DEFERRED | Full CSS rewrite |
| D-09 | ESLint 9→10 migration pending | DEPENDENCY_UPGRADE_2026-02-28.md | DEFERRED | Plugin ecosystem |
| D-10 | Stale test counts in ~13 internal audit/governance docs | STALE_DOCUMENTATION_REGISTER.md | OPEN | Now 2,853 tests |
| D-11 | GitHub Actions not SHA-pinned | PLATFORM_ASSESSMENT_PERSONAS.md (#23) | OPEN | ~2h |
| D-12 | No merge queue enabled on GitHub | PLATFORM_ASSESSMENT_PERSONAS.md (#23) | OPEN | ~1h |

---

## Summary

| Severity | Total | Resolved | Open | Deferred | Pending External |
|----------|-------|----------|------|----------|-----------------|
| CRITICAL | 6 | 0 | 4 | 0 | 2 |
| HIGH (Security) | 12 | 0 | 3 | 3 | 6 |
| HIGH (Tax Law) | 11 | 0 | 1 | 10 | 0 |
| MEDIUM (UX) | 20 | 0 | 17 | 3 | 0 |
| MEDIUM (Engineering) | 15 | 0 | 13 | 2 | 0 |
| MEDIUM (Connectors) | 8 | 0 | 6 | 2 | 0 |
| LOW (Docs) | 12 | 0 | 8 | 4 | 0 |
| **Total Open** | **84** | **0** | **52** | **24** | **8** |

> Note: ~130 issues from previous assessments are already RESOLVED and not listed here.
> This register contains only currently open items.

---

*Generated 2026-02-28. Source: 81 assessment documents + platform codebase analysis.*
