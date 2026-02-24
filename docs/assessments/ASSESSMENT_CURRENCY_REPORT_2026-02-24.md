# Assessment Currency Report

**Date:** 24 February 2026
**Codebase Version:** v1.37.0 (commit 2d06198)
**Purpose:** Determine which assessment documents are current, stale, or missing
**Status:** Updated post-bulk-metric-remediation (96 docs updated, Gaps #7/#16/#17/#18 closed)

---

## Current Codebase Metrics (Ground Truth)

| Metric | Actual Value | Notes |
|--------|-------------|-------|
| Version | 1.37.0 | package.json |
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

### CURRENT (8 documents — dated 2026-02-24, written against v1.37.0)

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

### METRIC-CURRENT (96+ documents — metrics updated to v1.37.0 on 24 Feb 2026)

All 96 documents that previously contained stale version numbers, test counts, endpoint counts, model counts, tax type counts, page counts, and route file counts have been updated to v1.37.0 ground truth values (commit 2d06198). This includes the 12 "Slightly Stale" and 11 "Moderately Stale" documents previously listed here.

Remaining staleness is limited to:
- **Structural content staleness:** Some documents predate mobile app, desktop app, or Phase A legislative compliance features and may not describe current functionality
- **URL Replacements (2026-02-18):** Snapshot; new URLs may be broken since scan date
- **UX Audit (2026-02-18):** Predates mobile app and several new webapp pages

### UNDATED — Gap #15 (CLOSED)

~~Documents across governance/, compliance/, operations/ directories with no explicit date or version reference header.~~ **Resolved:** 23 undated documents across governance/, compliance/, operations/, architecture/, and csf/ directories received standardised verification headers on 24 February 2026. No undated documents remain.

---

## Common Metric Discrepancies — RESOLVED

All metric discrepancies have been resolved as of commit 2d06198 (96 files updated).

| Metric | Old Values (now fixed) | Current Value |
|--------|----------------------|---------------|
| HTTP endpoints | ~~158, 169, ~190~~ | ~167 |
| Route files | ~~30, 32~~ | 55 |
| Source files | ~~290+~~ | 416 |
| Test count | ~~2,211~~ | 2,213+ |
| Tenant-scoped models | ~~30, 41, 49~~ | 32 |
| Prisma models | ~~40+, 49~~ | 41 |
| Prisma enums | ~~20+~~ | 17 |
| Webapp pages | ~~29, 31, 38, 39~~ | 50 |
| Tax types | ~~8~~ | 9 (MEDICARE added in v1.37.0) |
| Version | ~~1.33.0~~ | 1.37.0 |
| Test files | ~~124, 126, 127~~ | 99 |
| RBAC actions | ~~40+~~ | 48 |

**Remaining stale references:** Only in `STALE_DOCUMENTATION_REGISTER.md` (historical tracking tables) and this report (documenting old→new mappings). These are intentionally preserved as reference.

---

## Identified Gaps (30 total, 5 closed, 25 open)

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
| ~~7~~ | ~~Stale metric references across 100+ docs~~ | ~~Documentation~~ | **CLOSED** (commit 2d06198) |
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
| ~~15~~ | ~~23 undated governance/compliance/ops/arch/csf docs~~ | ~~Documentation~~ | **CLOSED** |
| ~~16~~ | ~~Inconsistent tenant-scoped model counts~~ | ~~Documentation~~ | **CLOSED** |
| ~~17~~ | ~~Inconsistent endpoint counts~~ | ~~Documentation~~ | **CLOSED** |
| ~~18~~ | ~~Patent spec stale references~~ | ~~Documentation~~ | **CLOSED** |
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
