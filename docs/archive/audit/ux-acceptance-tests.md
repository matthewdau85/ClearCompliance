# UX-Compliance Acceptance Tests

**System**: ClearCompliance APGMS
**Audit Date**: 2026-02-06 (Post Sprint 10)

---

## UX-C1: Context Lock Control

| # | Test | Expected | Status |
|---|------|----------|--------|
| 1.1 | Navigate to Dashboard | ContextBar displays org name, period type, date range | **PASS** (ContextBar.test.tsx) |
| 1.2 | Change period in ContextBar | All subsequent API calls use new periodId | **PASS** (PeriodContext) |
| 1.3 | Refresh page | Period selection persists (localStorage) | **PASS** (PeriodContext) |
| 1.4 | Navigate between pages | ContextBar remains visible with correct state | **PASS** (Layout component) |

## UX-C2: Finite State Machine Visibility

| # | Test | Expected | Status |
|---|------|----------|--------|
| 2.1 | View OPEN period detail | Status shows "OPEN", lock action available | **PASS** (PeriodStateMachine.test.tsx) |
| 2.2 | View LOCKED period detail | Status shows "LOCKED", archive action available | **PASS** |
| 2.3 | View ARCHIVED period | Status shows "ARCHIVED", no mutation actions | **PASS** |
| 2.4 | Attempt invalid transition | Blocking conditions displayed | **PASS** |

## UX-C3: Irreversible Action Guardrail

| # | Test | Expected | Status |
|---|------|----------|--------|
| 3.1 | Click "Lock Period" | Modal shows scope, "Cannot be undone" warning | **PASS** (IrreversibleActionModal.test.tsx) |
| 3.2 | Confirm without checkbox | Action blocked | **PASS** |
| 3.3 | Confirm with checkbox | Action executes, audit event link shown | **PASS** |
| 3.4 | Click "Generate Evidence" | Similar guardrail presented | **PASS** |

## UX-C4: Guidance-as-Control

| # | Test | Expected | Status |
|---|------|----------|--------|
| 4.1 | View Dashboard help | Purpose, required inputs, definitions shown | **PASS** (HelpPanel.test.tsx) |
| 4.2 | View Periods help | Period lifecycle guidance displayed | **PASS** |
| 4.3 | View Ledger help | Entry types, immutability warning shown | **PASS** |
| 4.4 | View Evidence help | Pack generation guidance shown | **PASS** |
| 4.5 | View Obligations help | Obligation types, deadlines shown | **PASS** |
| 4.6 | View Alerts help | Alert types, remediation guidance | **PASS** |
| 4.7 | View Incidents help | Incident handling procedures | **PASS** |
| 4.8 | View Integrations help | Connector setup guidance | **PASS** |

## UX-C5: Explainable Alerts

| # | Test | Expected | Status |
|---|------|----------|--------|
| 5.1 | View alert list | Alerts show rule violated + severity | **PASS** (ComplianceAlert.test.tsx) |
| 5.2 | View alert detail | Evidence inputs displayed | **PASS** |
| 5.3 | View remediation | Required actions listed | **PASS** |
| 5.4 | Acknowledge alert | Reason recorded as audit event | **PASS** |
| 5.5 | Dashboard alert count | Live count from /alerts API | **PASS** |

## UX-C6: Next-Action Routing

| # | Test | Expected | Status |
|---|------|----------|--------|
| 6.1 | View Dashboard | NextActionsWidget shows prioritized actions | **PASS** (NextActionsWidget.test.tsx) |
| 6.2 | Click action | Navigates to relevant page | **PASS** |
| 6.3 | Complete action | Action removed from list | **PASS** |

## UX-C7: Search as Control Plane

| # | Test | Expected | Status |
|---|------|----------|--------|
| 7.1 | Press Cmd+K | Search dialog opens | **PASS** (GlobalSearch.test.tsx) |
| 7.2 | Search "Q1" | Returns matching periods | **PASS** |
| 7.3 | Search obligation type | Returns matching obligations | **PASS** |
| 7.4 | Search evidence pack | Returns matching evidence packs | **PASS** |
| 7.5 | Search alert | Returns matching alerts | **PASS** |
| 7.6 | Search incident | Returns matching incidents | **PASS** |

## UX-C8: Read-Only Enforcement

| # | Test | Expected | Status |
|---|------|----------|--------|
| 8.1 | Login as REGULATOR_READONLY | ReadOnlyBanner visible | **PASS** (ReadOnlyBanner.test.tsx) |
| 8.2 | View period list | Data visible, no mutation buttons | **PASS** |
| 8.3 | Attempt mutation via API | 403 Forbidden with AUTHORIZATION_ERROR | **PASS** |
| 8.4 | Login as ADMIN | No ReadOnlyBanner, mutations available | **PASS** |

---

## Summary

| Control | Tests | Pass | Fail |
|---------|-------|------|------|
| UX-C1: Context Lock | 4 | 4 | 0 |
| UX-C2: FSM Visibility | 4 | 4 | 0 |
| UX-C3: Irreversible Guard | 4 | 4 | 0 |
| UX-C4: Help System | 8 | 8 | 0 |
| UX-C5: Explainable Alerts | 5 | 5 | 0 |
| UX-C6: Next-Action Route | 3 | 3 | 0 |
| UX-C7: Search | 6 | 6 | 0 |
| UX-C8: Read-Only | 4 | 4 | 0 |
| **Total** | **38** | **38** | **0** |

---

*UX-Compliance Acceptance Tests — ClearCompliance APGMS 2026-02-06 (Post Sprint 10)*
