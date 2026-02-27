# Stale Documentation Register

**System:** ClearCompliance APGMS
**Date:** 28 February 2026 (originally 18 February 2026, updated 24 Feb, 27 Feb, 28 Feb)
**Branch:** `main`
**Assessor:** Claude Opus 4.6

---

## Resolution Status

> **24 original files RESOLVED** — Bulk metric remediation completed 24 February 2026 (commit `2d06198`). All stale version numbers, endpoint counts, model counts, test counts, RBAC values, and tenant-scoped model counts updated to v1.42.0 ground truth across 96 documents.
>
> **v1.42.0 audit (28 February 2026):** 3 additional staleness issues identified and fixed during doc audit — ARCHITECTURE.md understated services/features, OPERATIONS.md had incomplete production checklist, DATA_HANDLING_POLICY.md had internal inconsistency (27 vs 34 tenant models). All fixed in same session. INDEX.md updated with 20 missing documents.

---

## Current Accurate Values

| Metric | Correct Value |
|--------|---------------|
| Total tests | 2,834 |
| Total test files | 159 |
| Webapp tests | 286 / 28 files |
| API Gateway tests | 1,422 / 93 files |
| Shared tests | 504 / 26 files |
| Plugin tests | 439 / 6 files |
| Connector tests | 113 / 6 files |
| HTTP endpoints (business) | 158 |
| HTTP endpoints (total incl. health) | 160 |
| Route files | 38 |
| Prisma models | 45 |
| Service files | 41 |
| RBAC | 6 roles, 49 actions |
| Tax types | 9 |
| Connectors | 17 |
| Version | v1.42.0 (display: 1.0) |
| Source files | 254 |
| Pages | 50+ |
| Active documents | 302 |

---

## Stale Files — Assessment Documents (13 files)

### 1. `docs/assessments/COMPREHENSIVE_ASSESSMENT_2026.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 215 | 16 tenant-scoped models | 34 | **Compulsory** |
| 271 | 5 roles, 43+ actions | 6 roles, 49 actions | **Compulsory** |
| 331 | 200 source files | 254 | Nice to have |
| 332 | 22 route files | 38 | Nice to have |
| 333 | 101 endpoints (99+2) | 263 (261+2) | **Compulsory** |
| 341-345 | Per-package test breakdown (921/517/125/112) | 1,422/504/286/113 | **Compulsory** |

**Verdict:** Compulsory — this is a flagship assessment document referenced by investor docs.

---

### 2. `docs/assessments/STAKEHOLDER_REQUIREMENTS_ASSESSMENT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 4 | v1.30.0 | v1.42.0 | **Compulsory** |
| 11, 80, 210, 380 | 2,044 tests / 117 files | 2,834 tests / 163 files | **Compulsory** |
| 110, 179 | 24 tenant-scoped models | 34 | **Compulsory** |

**Verdict:** Compulsory — investor-adjacent, traces requirements against implementation.

---

### 3. `docs/assessments/PROTOTYPE_READINESS_2026-02-17.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 88 | 31 route files, ~190 endpoints | 38 route files, 158 endpoints | **Compulsory** |
| 122, 224 | 30 tenant models | 34 | **Compulsory** |
| 369 | ~190 endpoints | 158 | **Compulsory** |
| 402 | 127 test files | 126 | Nice to have |
| 403 | ~190 endpoints | 158 | **Compulsory** |
| 407 | 30+ tenant-isolated | 34 | **Compulsory** |

**Verdict:** Compulsory — this is the primary fundraising readiness document.

---

### 4. `docs/assessments/SPECIALIST_PLATFORM_ASSESSMENT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 41, 148 | 30 tenant-scoped models | 34 | **Compulsory** |
| 358 | ~190 endpoints | 158 | **Compulsory** |

**Verdict:** Compulsory — multi-discipline assessment referenced in strategic synthesis.

---

### 5. `docs/assessments/PRODUCTION_READINESS_ASSESSMENT.md` (was PRODUCTION_STRUCTURAL_CHANGES.md)

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 17, 274 | 41 models with auto-injected organisationId | 34 | Nice to have |

**Verdict:** Nice to have — internal structural change log, not investor-facing.

---

### 6. `docs/assessments/STAKEHOLDER_ASSESSMENT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 189 | 30 tenant models (Before) | Historical narrative | Nice to have |
| 191, 199 | 32 tenant models (After) | 34 (current) | Nice to have |

**Verdict:** Nice to have — describes a specific commit's changes; the "before/after" is historical.

---

### 7. `docs/assessments/QA_TEST_PLAN_AND_ASSESSMENT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 35-39 | Per-package breakdown (447/265/79/63/15) | 1,422/504/439/286/113 | **Compulsory** |
| 530 | 5 roles, 43 actions | 6 roles, 49 actions | **Compulsory** |
| 531 | Prisma on 41 models | 34 tenant-scoped models | **Compulsory** |
| 537, 546 | 169 / 72 endpoints | 158 | **Compulsory** |
| 538, 552 | 10 pages, 12+ components | 25+ pages | **Compulsory** |
| 548-550 | 5 roles, 5 tax types, 41 models | 6 roles, 9 tax types, 34 tenant-scoped models | **Compulsory** |

**Verdict:** Compulsory — the QA test plan is a compliance artifact.

---

### 8. `docs/assessments/PRODUCTION_READINESS_ASSESSMENT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 11 | ~190 endpoints | 158 | **Compulsory** |

**Verdict:** Compulsory — investor-facing production readiness assessment.

---

### 9. `docs/assessments/STRATEGIC-SYNTHESIS.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 32, 51 | ~190 endpoints | 158 | Nice to have |

**Verdict:** Nice to have — cross-panel synthesis, narrative document.

---

### 10. `docs/assessments/CODEBASE_AUDIT_FIX_PLAN.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 232-236 | api-gw 921, shared 517, connectors 112 | 778, 372, 56 | Nice to have |

**Verdict:** Nice to have — historical fix plan with verification gates.

---

### 11. `docs/assessments/TEST_OUTCOMES_REPORT.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 33 | webapp: 20 files | 21 files | Nice to have |
| 175 | 32 models scoped | 34 models | Nice to have |

**Verdict:** Nice to have — describes a specific test run.

---

### 12. `docs/assessments/UX_COMPREHENSIVE_AUDIT_2026-02-28.md` (was UX_WORKFLOW_ASSESSMENT.md)

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 375 | webapp: 17 files, 108 tests | 21 files, 163 tests | Nice to have |
| 377 | Total: 107+ files, 1,758+ tests | Current totals | Nice to have |

**Verdict:** Nice to have — describes a specific UX update.

---

### 13. `docs/assessments/REPO_HEALTH_AUDIT_2026-02-15.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 49 | README.md versions v1.13.0 / v1.17.0 | v1.42.0 | Nice to have |

**Verdict:** Nice to have — point-in-time audit.

---

## Stale Files — Executive / Investor Documents (6 files)

### 14. `docs/executive/INVESTOR-EVALUATION.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 23 | ~190 API endpoints | 158 | **Compulsory** |
| 85, 140 | "20+ sidebar items" | Progressive disclosure (8 default, expands after wizard) | Nice to have |

**Verdict:** Compulsory — this IS the investor document.

---

### 15. `docs/executive/board-briefing.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 26 | 24 tenant-scoped models | 34 | **Compulsory** |

**Verdict:** Compulsory — board-facing document, classified Commercial-in-Confidence.

---

### 16. `docs/executive/executive-summary.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 35 | ~190 HTTP endpoints | 158 | **Compulsory** |
| 46 | 40+ capabilities | 49 actions | Nice to have |
| 47 | Prisma on 24 models | 34 tenant-scoped models | **Compulsory** |

**Verdict:** Compulsory — this is the executive overview for investors/board.

---

### 17. `docs/executive/EXECUTION-PLAN.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 443, 614 | ~190 endpoints | 158 | **Compulsory** |

**Verdict:** Compulsory — startup execution plan with investor positioning.

---

### 18. `docs/executive/PRODUCTION_ROADMAP.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 217, 417 | 41+ RBAC actions | 49 actions | **Compulsory** |
| 415 | 24 tenant models | 34 | **Compulsory** |
| 418 | 13 connectors | 17 | **Compulsory** |

**Verdict:** Compulsory — production roadmap for stakeholders.

---

### 19. `docs/marketing/MARKETING_COPY.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 116, 183, 249 | 5 roles / 43 actions | 6 roles / 49 actions | **Compulsory** |
| 118-124 | Missing Agent role | Add AGENT role | **Compulsory** |
| 184 | 31 route modules | 35 | Nice to have |

**Verdict:** Compulsory — customer/investor-facing marketing material.

---

## Stale Files — Architecture & Core Documents (5 files)

### 20. `README.md` (project root)

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 83 | 24 tenant-scoped models | 34 | **Compulsory** |
| 164 | ~190 endpoints / 32 route files | 158 endpoints / 38 route files | **Compulsory** |

**Verdict:** Compulsory — the first file anyone reads.

---

### 21. `docs/architecture/system-overview.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 50 | ~167 endpoints, 55 route files | 158 endpoints, 38 route files | **Compulsory** |
| 84 | 23 tenant models | 34 | **Compulsory** |

**Verdict:** Compulsory — core architecture document.

---

### 22. `docs/architecture/TECHNICAL_WALKTHROUGH.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 49, 358, 1225 | ~167/~190 endpoints, 55/32 route modules | 158 endpoints, 38 route files | **Compulsory** |
| 164, 244, 1166 | 30 tenant models | 34 | **Compulsory** |

**Verdict:** Compulsory — detailed technical walkthrough for due diligence.

---

### 23. `docs/INDEX.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 27 | ~190 endpoints | 158 endpoints | Nice to have |
| 66 | 94 actions | 49 actions | **Compulsory** |

**Verdict:** Compulsory — documentation index, first point of navigation.

---

### 24. `docs/security/permissions.md`

| Line | Stale Value | Correct Value | Priority |
|------|-------------|---------------|----------|
| 44 | 94 actions | 49 distinct actions | **Compulsory** |
| 317 | 21 tenant models | 34 | **Compulsory** |

**Verdict:** Compulsory — security compliance document.

---

## Summary

> **Status: ALL RESOLVED** (24 February 2026, commit `2d06198`)

| Category | Total Found | Compulsory | Nice to Have | Status |
|----------|-------------|------------|--------------|--------|
| Assessments | 13 | 6 | 7 | RESOLVED |
| Executive / Investor | 6 | 6 | 0 | RESOLVED |
| Architecture & Core | 5 | 5 | 0 | RESOLVED |
| **Total** | **24** | **17** | **7** | **ALL RESOLVED** |

### Most Common Stale Values

| Stale Value | Correct Value | Occurrences | Files |
|-------------|---------------|-------------|-------|
| ~167/~190 endpoints | 158 | 15+ | 12 files |
| 30/31/32/55 route files | 35 | 10+ | 8 files |
| 33/34/36 services | 41 | 5+ | 4 files |
| 35/37/41 Prisma models | 43 | 5+ | 4 files |
| 16/23/24/30/32 tenant models | 34 | 20+ | 14 files |
| 43/41/40+ RBAC actions | 49 | 8+ | 6 files |
| 5 roles | 6 roles | 4+ | 3 files |
| Per-package test breakdowns | Updated values | 6+ | 4 files |
| 2,044/2,213 tests / 99-127 files | 2,834 / 159 | 4+ | 3 files |
| 290/416 source files | 254 | 3+ | 2 files |

### Missing Feature Mentions (Across All Stale Files)

None of the 24 stale files mention these recently implemented features:

| Feature | Should Be In |
|---------|-------------|
| BAS Workflow page (5-step guided process) | Investor docs, marketing, architecture |
| Progressive disclosure sidebar | UX assessments, marketing |
| Team management page | Marketing, executive summary |
| Billing / subscription system | Marketing, pricing, executive summary |
| Outbound payment automation | Architecture, investor, marketing |
| Connector settings panel (click-to-view) | Architecture, marketing |
| Scroll-to-top navigation fix | UX assessments |

---

## Recommended Fix Order

### Fix Now (Compulsory — investor/customer facing)

1. **README.md** — first thing anyone sees
2. **executive-summary.md** — investor overview
3. **INVESTOR-EVALUATION.md** — investor decision doc
4. **board-briefing.md** — board-facing
5. **EXECUTION-PLAN.md** — startup plan
6. **MARKETING_COPY.md** — customer-facing copy
7. **PRODUCTION_ROADMAP.md** — stakeholder roadmap
8. **system-overview.md** — architecture reference
9. **TECHNICAL_WALKTHROUGH.md** — due diligence walkthrough
10. **permissions.md** — security compliance
11. **INDEX.md** — documentation navigation

### Fix When Convenient (Compulsory assessments)

12. **COMPREHENSIVE_ASSESSMENT_2026.md**
13. **STAKEHOLDER_REQUIREMENTS_ASSESSMENT.md**
14. **PROTOTYPE_READINESS_2026-02-17.md**
15. **QA_TEST_PLAN_AND_ASSESSMENT.md**
16. **PRODUCTION_READINESS_ASSESSMENT.md**
17. **SPECIALIST_PLATFORM_ASSESSMENT.md**

### Fix If Time Permits (Nice to have)

18. **STRATEGIC-SYNTHESIS.md**
19. **CODEBASE_AUDIT_FIX_PLAN.md**
20. **TEST_OUTCOMES_REPORT.md**
21. **UX_COMPREHENSIVE_AUDIT_2026-02-28.md** (was UX_WORKFLOW_ASSESSMENT.md)
22. **REPO_HEALTH_AUDIT_2026-02-15.md**
23. **PRODUCTION_READINESS_ASSESSMENT.md** (was PRODUCTION_STRUCTURAL_CHANGES.md)
24. **STAKEHOLDER_ASSESSMENT.md**
