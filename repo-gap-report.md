# ClearCompliance APGMS — Repo Gap Report

**Auditor Mode**: Enforcing — Declarative verdicts only
**Audit Date**: 2026-02-05
**Branch**: dev (commit f2484c6)

---

## Executive Summary

ClearCompliance APGMS is a multi-tenant compliance control plane for Australian PAYGW & GST management. The system demonstrates strong backend compliance primitives (deterministic hashing, hash-chained audit, plugin-based tax calculation) but has material gaps in immutability guarantees, authorization enforcement, evidence authenticity, and UX-compliance test coverage.

**Phase 1 Compliance Core: 81% — PARTIAL**
**UX-Compliance (Level 3+): 0% — NOT IMPLEMENTED** (all 8 controls at Level 1 only)
**Hard Invariant Gate: PARTIAL** (1 of 4 invariants fully IMPLEMENTED)

---

## Hard Invariant Gate

| Invariant | Status | Blocking Issue |
|-----------|--------|----------------|
| Period sealing | PARTIAL | Periods reversible via reopen. Snapshots cascade-delete. |
| Append-only ledger | PARTIAL | No DB triggers. Reopen breaks chronological guarantee. |
| Deterministic calculation & hashing | **IMPLEMENTED** | Canonical JSON + SHA-256 + golden fixture tests. Level 3. |
| Evidence pack generation & verification | PARTIAL | No verification endpoint. No cryptographic signatures. |

---

## Critical Gaps (Ordered by Severity)

| # | Gap | Severity | Location | Impact |
|---|-----|----------|----------|--------|
| G1 | No RBAC enforcement on routes | BLOCKER | routes/*.ts | All authenticated users have equal access to all operations |
| G2 | Auth middleware falls back to ADMIN for unknown users | BLOCKER | auth.ts:94-109 | Unknown users get admin privileges |
| G3 | Period lock is reversible via reopen | HIGH | periods.ts:128-163 | Sealed data can be modified |
| G4 | PeriodSnapshot cascade-deletes with period | HIGH | schema.prisma:82 | Historical evidence destroyed on period deletion |
| G5 | No evidence verification API endpoint | HIGH | — | Cannot verify evidence packs programmatically |
| G6 | Evidence packs unsigned (algorithm: 'NONE') | HIGH | evidenceService.ts:187 | Cannot prove evidence authenticity |
| G7 | No DB triggers on ledger_entries | HIGH | schema.prisma:150 | Direct DB access can modify ledger |
| G8 | CORS origin: true | HIGH | server.ts:40 | All origins accepted |
| G9 | No Obligation/Alert/Incident models | MEDIUM | schema.prisma | Search cannot index required types |
| G10 | No frontend component tests | MEDIUM | — | 0% UI test coverage |
| G11 | No tests for search.ts, actions.ts | MEDIUM | — | New routes untested |
| G12 | ZIP evidence format returns 501 | LOW | evidence.ts:33-40 | ZIP download not available |
| G13 | E2E tests non-functional | LOW | e2e/*.spec.ts | Playwright requires browser environment |

---

## Pillar Scores

| Pillar | Score | Level | Verdict |
|--------|-------|-------|---------|
| Period Lifecycle | 75% | L2 | PARTIAL |
| Append-Only Ledger | 70% | L2 | PARTIAL |
| Deterministic Calculation | 95% | L3 | IMPLEMENTED |
| Evidence Pack | 65% | L2 | PARTIAL |
| Audit Trail | 85% | L3 | IMPLEMENTED |
| Tax Calculation (Plugin) | 90% | L3 | IMPLEMENTED |
| Reconciliation | 80% | L2+ | PARTIAL |
| Multi-Tenancy | 90% | L3 | IMPLEMENTED |
| RBAC / Authorization | 20% | L1 | NOT IMPLEMENTED |
| UX-C1 Context Lock | — | L1 | PARTIAL |
| UX-C2 FSM Visibility | — | L1 | PARTIAL |
| UX-C3 Irreversible Guard | — | L2 | PARTIAL |
| UX-C4 Help System | — | L1 | PARTIAL |
| UX-C5 Explainable Alerts | — | L1 | PARTIAL |
| UX-C6 Next-Action Route | — | L1 | PARTIAL |
| UX-C7 Search | — | L1 | PARTIAL |
| UX-C8 Read-Only | — | L1 | PARTIAL |

---

## Test Coverage

| Category | Files | Tests | Passing | Level |
|----------|-------|-------|---------|-------|
| Backend Services | 16 | 526 | 526 | L2-L3 |
| Shared Utilities | 4 | ~80 | ~80 | L3 |
| Frontend Utils | 2 | ~15 | ~15 | L2 |
| Frontend Components | 0 | 0 | 0 | L0 |
| E2E (Playwright) | 8 | ~40 | 0 (env) | L0 |

---

## Convergence Roadmap

### Sprint 1 (Blockers)
1. RBAC enforcement middleware
2. Remove ADMIN fallback in auth
3. Fix snapshot cascade → Restrict
4. Evidence verification endpoint

### Sprint 2 (High Priority)
5. DB triggers on ledger_entries
6. Cryptographic signatures for evidence
7. Restrict CORS for production
8. UX component tests (all 8 controls)

### Sprint 3 (Test Coverage)
9. Backend tests for search/actions routes
10. Fix E2E test environment
11. Deterministic UI replay tests
12. Extend read-only to all pages

### Sprint 4 (Entity Completeness)
13. Obligation model
14. EvidencePack persistence model
15. Alert/Incident models
16. ZIP evidence format

---

*Gap Report — ClearCompliance APGMS Audit 2026-02-05*
