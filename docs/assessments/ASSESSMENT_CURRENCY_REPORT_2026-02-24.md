# Assessment Currency Report

**Date:** 24 February 2026
**Codebase Version:** v1.36.0 (commit 2a78bfd)
**Purpose:** Determine which assessment documents are current, stale, or missing

---

## Current Codebase Metrics (Ground Truth)

| Metric | Actual Value | Notes |
|--------|-------------|-------|
| Version | 1.36.0 | package.json |
| HTTP endpoints | ~167 | Counted from route registrations |
| Route files | 55 | apps/api-gateway/src/routes/*.ts |
| Source files (TS/TSX) | 416 | Across all packages |
| Test files | 99 | Across all packages |
| Prisma models | 41 | infra/prisma/schema.prisma |
| Prisma enums | 17 | infra/prisma/schema.prisma |
| Tenant-scoped models | 32 | TENANT_SCOPED_MODELS array |
| Tax types (au-2025 plugin) | 9 | PAYGW, GST, SUPER, FBT, PAYGI, MEDICARE, FTC, WET, LCT |
| Webapp pages | 50 | apps/webapp/src/pages/**/*.tsx |

---

## Document Inventory (153 documents)

| Category | Count |
|----------|-------|
| Assessments | 47 |
| Audits | 14 |
| Compliance | 23 |
| Governance | 23 |
| Legal | 3 |
| Assurance | 3 |
| Operations | 19 |
| Architecture | 10 |
| CSF/Fundraising | 11 |

---

## Currency Classification

### CURRENT (8 documents — dated 2026-02-24, written against v1.36.0)

| Document | Path |
|----------|------|
| Tax Law Sufficiency Audit | docs/compliance/TAX_LAW_SUFFICIENCY_AUDIT_2026-02-24.md |
| Legislative Compliance Audit | docs/compliance/LEGISLATIVE_COMPLIANCE_AUDIT_2026-02-24.md |
| Cyber Security Act 2024 Mapping | docs/compliance/CYBER_SECURITY_ACT_2024_MAPPING.md |
| TFN Handling Policy | docs/compliance/TFN_HANDLING_POLICY.md |
| Data Breach Response Plan | docs/governance/DATA_BREACH_RESPONSE_PLAN.md |
| Policy Change Pipeline | docs/operations/POLICY_CHANGE_PIPELINE.md |
| Vertical Slice Spec | docs/operations/VERTICAL_SLICE_SPEC.md |
| Persona Cross Reference | docs/assessments/PERSONA_CROSS_REFERENCE_AND_IMPROVEMENT_PLAN.md |

### SLIGHTLY STALE (12 documents — dated 2026-02-21, reference v1.33.0)

Conclusions remain valid. Version numbers, test counts, route file counts, and source file counts are outdated.

| Document | Stale Metrics |
|----------|---------------|
| Backend Services Audit | Version 1.33.0 → 1.36.0 |
| Competitive Gap Analysis | Version 1.33.0 → 1.36.0 |
| Evidence Pack Verifier Explained | Version 1.33.0 → 1.36.0 |
| Frontend State Audit | Version 1.33.0 → 1.36.0; pages 38 → 50 |
| Patent IP Assessment | "290+ source files" → 416; "158 endpoints" → 167 |
| Pillar Assessment | "2,211 tests" → 2,213+; version 1.33.0 → 1.36.0 |
| Pilot Programme Guide | Version 1.33.0 → 1.36.0 |
| Tax Coverage & Ingestion | "8 tax types" → 9 (MEDICARE added) |
| Tax Knowledge Assessment | Version 1.33.0 → 1.36.0 |
| Trade Secret & Debt Management | Version 1.33.0 → 1.36.0 |
| Valuation Assessment | Version 1.33.0 → 1.36.0 |
| VIBE Coding Impact Assessment | "290+ source files" → 416 |

### MODERATELY STALE (11 documents — dated 2026-02-13 to 2026-02-20)

Predate v1.34.0+ releases. Metric references may be significantly off.

| Document | Date | Key Stale Reference |
|----------|------|---------------------|
| Certification Audit | 2026-02-20 | v1.33.0 |
| UX Audit | 2026-02-18 | Pre-mobile, pre-desktop |
| URL Replacements | 2026-02-18 | Snapshot; may have new broken URLs |
| Prototype Readiness | 2026-02-17 | v1.33.0; "29 pages" → 50 |
| DSPANZ SSAM Self-Assessment | 2026-02-17 | Claims v1.36.0 but written at v1.33.0 |
| Repo Health Audit | 2026-02-15 | "30 route files" → 55; "169 endpoints" → 167 |
| Production Readiness Assessment | 2026-02-15 | "~190 endpoints" → 167; "38 pages" → 50 |
| Comprehensive Assessment 2026 | 2026-02-13 | "158 endpoints" → 167; dev branch |
| Assurance: Audit Report | 2026-02-13 | v1.33.0; "2,211 tests" → 2,213+ |
| Assurance: Certification Status | 2026-02-13 | v1.33.0 |
| Assurance: Risk Assessment | 2026-02-13 | v1.33.0 |

### UNDATED / VERY STALE (~80+ documents)

Documents across governance/, compliance/, operations/, architecture/, and csf/ directories with no explicit date or version reference. Created during earlier development sprints. Content may still be valid but cannot be verified without individual review.

---

## Common Metric Discrepancies Across Documents

| Metric | Values Found in Docs | Actual |
|--------|---------------------|--------|
| HTTP endpoints | 158, 169, ~190 | ~167 |
| Route files | 30, 32 | 55 |
| Source files | 290+ | 416 |
| Test count | 2,211, 2,213 | 2,213+ |
| Tenant-scoped models | 30, 32, 41, 49 | 32 |
| Prisma models | 40+, 49 | 41 |
| Prisma enums | 20+ | 17 |
| Webapp pages | 29, 38, 39 | 50 |
| Tax types | 8 | 9 (MEDICARE added in v1.36.0) |
| Version | 1.33.0 (most common) | 1.36.0 |

---

## Identified Gaps (30 total)

### Critical (6) — Affect Commercial Readiness

| # | Gap | Source | Type |
|---|-----|--------|------|
| 1 | No SBR integration | Tax Law Sufficiency Audit, Vertical Slice | Engineering |
| 2 | No refund verification state machine | Vertical Slice Spec (s 8AAZLGA) | Engineering |
| 3 | No TASA 2009 / TPB registration assessment | Tax Law Sufficiency Audit | Legal/Doc |
| 4 | No AFSL / non-cash payment facility opinion | Tax Law Sufficiency Audit | Legal/Doc |
| 5 | No AML/CTF assessment | Tax Law Sufficiency Audit | Legal/Doc |
| 6 | All connectors are mocks | Production Readiness Assessment | Engineering |

### Major (8) — Affect Audit Readiness

| # | Gap | Type |
|---|-----|------|
| 7 | Stale metric references across 100+ docs | Documentation |
| 8 | No Div 14 (non-cash benefits) / Div 16 (payer obligations) | Engineering |
| 9 | No Div 18 (PAYG credits/refunds) | Engineering |
| 10 | No Div 45 PAYG instalment variations | Engineering |
| 11 | No MFA enforcement | Engineering |
| 12 | No PostgreSQL RLS | Engineering |
| 13 | No external penetration test | External |
| 14 | No WCAG 2.1 AA accessibility audit | External |

### Minor (9) — Documentation / Polish

| # | Gap | Type |
|---|-----|------|
| 15 | ~40 undated governance/compliance docs | Documentation |
| 16 | Inconsistent tenant-scoped model counts | Documentation |
| 17 | Inconsistent endpoint counts | Documentation |
| 18 | Patent spec stale references | Documentation |
| 19 | Missing AML/CTF, AFSL, TASA documents | Documentation |
| 20 | CSF Offer Document placeholders | Documentation |
| 21 | No DR test results | External |
| 22 | Evidence pack CLI verifier not built | Engineering |
| 23 | No external timestamping for evidence packs | Engineering |

### Assessment Framework Meta-Gaps (7)

| # | Missing Assessment | Type |
|---|---|---|
| 24 | AML/CTF risk assessment | Legal/Doc |
| 25 | AFSL applicability legal opinion | Legal/Doc |
| 26 | TASA 2009 applicability assessment | Legal/Doc |
| 27 | WCAG 2.1 accessibility audit | External |
| 28 | Load/performance test results | Testing |
| 29 | Third-party security audit report | External |
| 30 | Data sovereignty assessment | Legal/Doc |

---

**Next action:** See CONSOLIDATED_GAP_IMPLEMENTATION_PLAN_2026-02-24.md for the phased remediation plan.
