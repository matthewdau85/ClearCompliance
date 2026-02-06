# UX-Compliance Gap Report (Post-Implementation Audit)

**System**: ClearCompliance APGMS
**Audit Date**: 2026-02-05 (Post UX-C1–C8 Implementation)
**Branch**: dev (commit f2484c6)
**Auditor Mode**: Enforcing — Level 3+ required for IMPLEMENTED

---

## Executive Summary

All 8 UX-Compliance controls now have code implementations. However, applying the Evidence Strength Level mandate (Level 3+ = IMPLEMENTED), **0 of 8 controls qualify as IMPLEMENTED**. All controls are at Level 1 (code exists) with the exception of UX-C3 which reaches Level 2 (partial backend test coverage).

**Prior Score**: 35% (pre-implementation)
**Current Score (Level 1)**: 100% (code exists for all controls)
**Current Score (Level 3+)**: 0% (no control has tests + deterministic replay)

---

## UX-C1: Context Lock Control

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Tenant displayed | ContextBar.tsx:65-67 | IMPLEMENTED (L1) |
| Organisation displayed | ContextBar.tsx:69-71 | IMPLEMENTED (L1) |
| Period displayed | ContextBar.tsx:75-100 | IMPLEMENTED (L1) |
| Period persists navigation | PeriodContext.tsx:48-65 | IMPLEMENTED (L1) |
| Mutations bound to period | PeriodDetailPage.tsx:42 | PARTIAL — not all pages use PeriodContext |
| Component tests | — | NOT IMPLEMENTED |
| Deterministic replay | — | NOT IMPLEMENTED |

**Gaps**:
- Ledger page does not consume PeriodContext for mutation binding
- No component or E2E tests for ContextBar
- localStorage persistence not tested

---

## UX-C2: Finite State Machine Visibility

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Current state shown | PeriodStateMachine.tsx:113-125 | IMPLEMENTED (L1) |
| Blocking conditions | PeriodStateMachine.tsx:128-146 | IMPLEMENTED (L1) |
| Valid transitions | PeriodStateMachine.tsx:158-190 | IMPLEMENTED (L1) |
| Integrated on PeriodDetail | PeriodDetailPage.tsx:247-270 | IMPLEMENTED (L1) |
| Other compliance objects | — | NOT IMPLEMENTED (only Period has FSM) |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- Only Period has FSM visualization — LedgerEntry, EvidencePack, Integration do not
- No tests for state machine rendering or transition display

---

## UX-C3: Irreversible Action Guardrail

**Status**: PARTIAL (Level 2)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Object scope | IrreversibleActionModal.tsx:56-97 | IMPLEMENTED (L1) |
| Delta preview | IrreversibleActionModal.tsx:209-216 | PARTIAL — slot exists, not populated with actual data |
| "Cannot be undone" | IrreversibleActionModal.tsx:219-251 | IMPLEMENTED (L1) |
| Post-action event link | IrreversibleActionModal.tsx:148-188 | IMPLEMENTED (L1) |
| Checkbox for critical | IrreversibleActionModal.tsx:254-264 | IMPLEMENTED (L1) |
| Backend audit hash test | auditLogService.test.ts:80-113 | IMPLEMENTED (L3) |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- Delta preview is a ReactNode slot but is not populated with actual snapshot content
- No UI-level tests for the confirmation flow
- Force-lock checkbox not tested

---

## UX-C4: Guidance-as-Control

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Purpose | HelpPanel.tsx:233-235 | IMPLEMENTED (L1) |
| Required inputs | HelpPanel.tsx:238-249 | IMPLEMENTED (L1) |
| Definitions | HelpPanel.tsx:252-263 | IMPLEMENTED (L1) |
| Common mistakes | HelpPanel.tsx:266-277 | IMPLEMENTED (L1) |
| Acceptance conditions | HelpPanel.tsx:280-284 | IMPLEMENTED (L1) |
| Integrated all pages | Dashboard, PeriodDetail, Evidence only | PARTIAL |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- Not integrated on Ledger page or Integrations page
- No inline tooltip definitions for glossary terms
- No tests for help panel open/close or content accuracy

---

## UX-C5: Explainable Alerts

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Rule violated | ComplianceAlert.tsx:127-134 | IMPLEMENTED (L1) |
| Evidence inputs | ComplianceAlert.tsx:171-213 | IMPLEMENTED (L1) |
| Remediation | ComplianceAlert.tsx:215-221 | IMPLEMENTED (L1) |
| Acknowledgement as event | ComplianceAlert.tsx:223-277 | PARTIAL — callback exists, not wired to audit service |
| Integrated in pages | — | PARTIAL — component exists, not wired to reconciliation data |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- ComplianceAlert not rendered anywhere with live reconciliation data
- Acknowledgement callback not connected to audit log creation
- No tests for alert display, acknowledgement, or severity styling

---

## UX-C6: Next-Action Routing

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| One-click navigation | NextActionsWidget.tsx:58 | IMPLEMENTED (L1) |
| Priority ordering | actions.ts:128 | IMPLEMENTED (L1) |
| Backend computation | actions.ts:53-128 | IMPLEMENTED (L1) |
| Dashboard integration | Dashboard.tsx | IMPLEMENTED (L1) |
| Backend route tests | — | NOT IMPLEMENTED |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- No backend unit tests for action computation logic
- No component tests for widget rendering or navigation

---

## UX-C7: Search as Control Plane

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Periods indexed | search.ts:58-94 | IMPLEMENTED (L1) |
| LedgerEntry indexed | search.ts:96-134 | IMPLEMENTED (L1) |
| Evidence indexed | search.ts:136-175 | IMPLEMENTED (L1) |
| AuditLog indexed | search.ts:177-206 | IMPLEMENTED (L1) |
| Account indexed | search.ts:208-234 | IMPLEMENTED (L1) |
| Obligations indexed | — | NOT IMPLEMENTED (no model) |
| Incidents indexed | — | NOT IMPLEMENTED (no model) |
| Alerts indexed | — | NOT IMPLEMENTED (no model) |
| Backend tests | — | NOT IMPLEMENTED |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- Missing indexing for Obligations, Incidents, Alerts (models do not exist)
- No backend tests for search query logic
- No component tests for keyboard navigation or result display

---

## UX-C8: Read-Only Enforcement

**Status**: PARTIAL (Level 1)

| Requirement | File:Line | Verdict |
|-------------|-----------|---------|
| Banner displayed | ReadOnlyBanner.tsx:20-32, Layout.tsx:18 | IMPLEMENTED (L1) |
| Buttons disabled | PeriodDetailPage.tsx:180,190,222,236 | PARTIAL — only PeriodDetail |
| Backend enforcement | — | NOT IMPLEMENTED (RBAC gap G1) |
| All pages covered | — | PARTIAL — Ledger, Evidence, Integrations not enforced |
| Component tests | — | NOT IMPLEMENTED |

**Gaps**:
- Read-only enforcement only on PeriodDetailPage — Ledger, Evidence, Integrations pages still show mutation buttons to read-only users
- No backend RBAC prevents read-only users from calling mutation endpoints
- No tests for banner visibility or button disable state

---

## Remediation Priority

| Priority | Control | Action Required |
|----------|---------|----------------|
| 1 | UX-C8 | Wire backend RBAC (requires G1 fix first) |
| 2 | UX-C5 | Wire ComplianceAlert to reconciliation data |
| 3 | UX-C4 | Add HelpPanel to Ledger and Integrations pages |
| 4 | UX-C3 | Populate delta preview with snapshot data |
| 5 | UX-C1 | Bind mutations to PeriodContext on all pages |
| 6 | ALL | Add component tests (Vitest + React Testing Library) |
| 7 | ALL | Add deterministic UI replay tests (Playwright traces) |

---

*UX-Compliance Gap Report (Post-Implementation) — ClearCompliance APGMS 2026-02-05*
