# UX-Compliance Gap Report

**System**: ClearCompliance APGMS

**Audit Date**: 2026-02-05

---

## Executive Summary

The UX layer does not meet compliance control surface requirements. Overall score: **35%**.

Key findings:
- No global search capability
- No contextual help system
- Incomplete context persistence
- Read-only mode not visually indicated

---

## UX-C1: Context Lock Control

### Requirement
Every screen MUST display: Tenant, Organisation, Period.
All mutations MUST be bound to selected period.

### Status: PARTIAL

### Evidence

| Component | Tenant Display | Organisation Display | Period Display | Mutations Bound |
|-----------|---------------|---------------------|----------------|-----------------|
| Layout.tsx | NO | NO | NO | N/A |
| Dashboard.tsx | NO | NO | Shows list | N/A |
| PeriodDetailPage.tsx | NO | NO | YES | YES |
| LedgerPage.tsx | NO | NO | Filter only | YES |
| EvidencePage.tsx | NO | NO | Selector | YES |

### Gap Details

1. **No global context bar** - User cannot see which tenant/org they are operating in
2. **Period context not persistent** - Navigating away loses period selection
3. **No context switching UI** - Cannot switch organisations without logout

### Remediation

```tsx
// Add to Layout.tsx
<ContextBar
  tenant={currentTenant}
  organisation={currentOrganisation}
  period={selectedPeriod}
  onPeriodChange={handlePeriodChange}
/>
```

### Acceptance Test

```gherkin
Given I am logged in as user "auditor@example.com"
When I navigate to any page
Then I see the context bar displaying:
  | Field        | Value              |
  | Tenant       | "Acme Corp"        |
  | Organisation | "Acme Pty Ltd"     |
  | Period       | "Q1 2026 (OPEN)"   |
And the context bar is fixed at the top of the viewport
```

---

## UX-C2: Finite State Machine Visibility

### Requirement
Every compliance object MUST display: Current state, Blocking conditions, Next valid transitions.

### Status: PARTIAL

### Evidence

| Object | Current State | Blocking Conditions | Next Transitions |
|--------|--------------|---------------------|------------------|
| Period | YES (badge) | YES (reconciliation) | NO |
| Ledger Entry | Type shown | N/A | N/A |
| Evidence Pack | Generated status | N/A | N/A |
| Integration | Status shown | Partial (error msg) | NO |

### Gap Details

1. **Period transitions not shown** - User sees OPEN/LOCKED but not "Can transition to: LOCKED (if reconciled)"
2. **No visual FSM diagram** - Complex state machines not visualized
3. **Blocking conditions incomplete** - Shows reason but not all blockers

### Remediation

```tsx
// PeriodDetailPage.tsx - Add state machine panel
<PeriodStateMachine
  currentState={period.status}
  blockers={reconciliation?.variances.filter(v => v.status === 'UNDER')}
  validTransitions={getValidTransitions(period.status, reconciliation)}
/>
```

### Acceptance Test

```gherkin
Given I am viewing a Period with status "OPEN"
And the reconciliation shows under-allocation of PAYGW
When I view the state machine panel
Then I see:
  | Current State | OPEN                    |
  | Blockers      | "PAYGW under by $500"   |
  | Can Lock      | NO                      |
  | Can Reopen    | N/A (already OPEN)      |
```

---

## UX-C3: Irreversible Action Guardrail

### Requirement
For irreversible actions (seal, lodge, publish, generate evidence pack):
- Object scope
- Deterministic delta preview
- "Cannot be undone" statement
- Post-action immutable event record link

### Status: PARTIAL

### Evidence

| Action | Object Scope | Delta Preview | Warning | Event Link |
|--------|-------------|---------------|---------|------------|
| Lock Period | Partial | NO | Partial | NO |
| Force Lock | YES | NO | YES | NO |
| Generate Evidence | YES | NO | NO | NO |
| Reopen Period | YES | NO | NO (requires reason) | NO |

### Gap Details

1. **No delta preview** - User doesn't see what will be captured in snapshot
2. **"Cannot be undone" not explicit** - Lock warning exists but not standard format
3. **No event record link** - After action, no link to audit log entry

### Remediation

```tsx
// Lock confirmation modal
<IrreversibleActionModal
  title="Lock Period Q1 2026"
  scope={{
    periodId: period.id,
    entriesCount: 47,
    totalDebits: formatCurrency(totalDebits),
    totalCredits: formatCurrency(totalCredits)
  }}
  deltaPreview={<SnapshotPreview period={period} entries={entries} />}
  warning="This action cannot be undone. The period snapshot will be permanently sealed."
  onConfirm={async () => {
    const result = await lockPeriod(period.id);
    setAuditEventLink(`/audit/${result.auditEventId}`);
  }}
  postActionLink={auditEventLink}
/>
```

### Acceptance Test

```gherkin
Given I am about to lock Period "Q1 2026"
When I click "Lock Period"
Then I see a confirmation modal with:
  | Field           | Value                                    |
  | Title           | "Lock Period Q1 2026"                    |
  | Entries         | "47 ledger entries"                      |
  | Snapshot Hash   | "abc123..." (preview)                    |
  | Warning         | "This action cannot be undone..."        |
And after confirming, I see a link to the audit event record
```

---

## UX-C4: Guidance-as-Control

### Requirement
Each page MUST include contextual help defining: Purpose, Required inputs, Definitions, Common mistakes, Acceptance conditions.

### Status: NOT IMPLEMENTED

### Evidence

| Page | Help Panel | Purpose | Definitions | Mistakes | Conditions |
|------|-----------|---------|-------------|----------|------------|
| Dashboard | NO | NO | NO | NO | NO |
| Periods | NO | NO | NO | NO | NO |
| PeriodDetail | NO | NO | NO | NO | NO |
| Ledger | NO | NO | NO | NO | NO |
| Evidence | Partial | YES | Partial | NO | NO |
| Integrations | NO | NO | NO | NO | NO |

### Gap Details

1. **No systematic help system** - Only EvidencePage has any contextual information
2. **No glossary integration** - Terms like "Snapshot", "Reconciliation" not defined
3. **No common mistakes section** - Users not warned about pitfalls

### Remediation

```tsx
// Create HelpPanel component
<HelpPanel page="periods">
  <HelpSection title="Purpose">
    Manage accounting periods for tax compliance. Each period captures
    transactions and obligations for a specific date range.
  </HelpSection>
  <HelpSection title="Required Inputs">
    <ul>
      <li>Period Type: QUARTERLY or MONTHLY</li>
      <li>Start Date: First day of period</li>
      <li>End Date: Last day of period</li>
    </ul>
  </HelpSection>
  <HelpSection title="Definitions">
    <dl>
      <dt>OPEN</dt><dd>Period accepts new ledger entries</dd>
      <dt>LOCKED</dt><dd>Period is sealed with immutable snapshot</dd>
    </dl>
  </HelpSection>
  <HelpSection title="Common Mistakes">
    <ul>
      <li>Locking before reconciliation is complete</li>
      <li>Force-locking with under-allocated tax accounts</li>
    </ul>
  </HelpSection>
</HelpPanel>
```

### Acceptance Test

```gherkin
Given I am on the Periods page
When I click the help icon
Then I see a help panel with:
  | Section          | Content Present |
  | Purpose          | YES             |
  | Required Inputs  | YES             |
  | Definitions      | YES             |
  | Common Mistakes  | YES             |
  | Acceptance       | YES             |
```

---

## UX-C5: Explainable Alerts

### Requirement
Each alert MUST display: Rule violated, Evidence inputs, Required remediation, Acknowledgement recorded as event.

### Status: PARTIAL

### Evidence

| Alert Type | Rule Shown | Evidence | Remediation | Acknowledgement |
|------------|-----------|----------|-------------|-----------------|
| Lock blocked | Partial | NO | NO | NO |
| Reconciliation variance | Partial | Partial | NO | NO |
| API error | NO | NO | NO | NO |
| Integration error | Partial | Partial | NO | NO |

### Gap Details

1. **Rule not explicitly named** - Says "under-allocated" but not which rule
2. **Evidence inputs not shown** - Doesn't show calculation inputs
3. **No acknowledgement flow** - User cannot acknowledge and record

### Remediation

```tsx
<ComplianceAlert
  rule="TAX-001: Minimum Tax Holding Balance"
  severity="error"
  evidence={{
    expected: formatCurrency(expected),
    actual: formatCurrency(actual),
    variance: formatCurrency(variance),
    threshold: "1%"
  }}
  remediation="Allocate additional funds to the PAYGW tax holding account"
  onAcknowledge={(reason) => recordAlertAcknowledgement(alertId, reason)}
/>
```

### Acceptance Test

```gherkin
Given I see an alert for "PAYGW under-allocated"
When I view the alert details
Then I see:
  | Field        | Value                              |
  | Rule         | "TAX-001: Minimum Tax Holding"     |
  | Expected     | "$10,000.00"                       |
  | Actual       | "$9,200.00"                        |
  | Variance     | "-$800.00 (8%)"                    |
  | Remediation  | "Allocate additional $800..."      |
And I can click "Acknowledge" to record my response
```

---

## UX-C6: Next-Action Routing

### Requirement
From any page, user MUST navigate to next required compliance action in one interaction.

### Status: PARTIAL

### Evidence

| Page | Next Action Button | One-Click | Contextual |
|------|-------------------|-----------|------------|
| Dashboard | Quick Actions (generic) | NO | NO |
| PeriodDetail | Related links | NO | NO |
| Ledger | NO | N/A | N/A |
| Evidence | NO | N/A | N/A |

### Gap Details

1. **No "What's Next?" widget** - User must manually determine next action
2. **Quick actions not contextual** - Dashboard shows generic actions, not urgent ones
3. **No compliance task queue** - No prioritized list of required actions

### Remediation

```tsx
// Add to Dashboard
<NextActionWidget>
  <NextAction
    priority="high"
    title="Reconcile Q1 2026"
    description="Period has $800 under-allocated in PAYGW"
    action={() => navigate(`/periods/${periodId}`)}
  />
  <NextAction
    priority="medium"
    title="Generate Evidence Pack"
    description="Q4 2025 locked but no evidence pack generated"
    action={() => navigate(`/evidence?periodId=${periodId}`)}
  />
</NextActionWidget>
```

### Acceptance Test

```gherkin
Given I am on the Dashboard
And Period "Q1 2026" has reconciliation variance > 1%
When I look at the "Next Actions" widget
Then I see "Reconcile Q1 2026" as the top action
And clicking it takes me directly to that period's detail page
```

---

## UX-C7: Search as Control Plane

### Requirement
Global search MUST index: Obligations, Evidence packs, Incidents, Alerts, Periods.

### Status: NOT IMPLEMENTED

### Evidence

No search component found in:
- `Layout.tsx`
- `Navbar.tsx`
- Any page component

### Gap Details

1. **No search bar** - Global search entirely missing from UI
2. **No search backend** - No search endpoint in API
3. **No indexing** - No mechanism to index compliance objects

### Remediation

```tsx
// Navbar.tsx
<GlobalSearch
  placeholder="Search periods, entries, evidence..."
  onSearch={async (query) => {
    const results = await searchApi.search(query);
    return results;
  }}
  resultTypes={['Period', 'LedgerEntry', 'EvidencePack', 'Alert', 'AuditLog']}
/>
```

Backend:
```typescript
// routes/search.ts
app.get('/search', async (req, reply) => {
  const { q, types } = req.query;
  const results = await searchService.search(q, types);
  return results;
});
```

### Acceptance Test

```gherkin
Given I am logged in
When I type "Q1 2026" in the global search
Then I see results including:
  | Type         | Result                    |
  | Period       | "Q1 2026 (OPEN)"          |
  | LedgerEntry  | "PAYGW allocation Q1..."  |
  | EvidencePack | "Evidence Q1 2026 v1"     |
And I can click any result to navigate directly to it
```

---

## UX-C8: Read-Only Enforcement

### Requirement
Read-only role MUST: Disable all mutation controls, Visibly indicate read-only mode.

### Status: PARTIAL

### Evidence

| Layer | Enforcement | Visual Indicator |
|-------|-------------|------------------|
| Backend | YES (RBAC) | N/A |
| Frontend | NO | NO |

### Gap Details

1. **Frontend doesn't check role** - Buttons rendered regardless of role
2. **No read-only banner** - User not informed they are in read-only mode
3. **Mutations may fail silently** - Backend rejects but UI doesn't prevent

### Remediation

```tsx
// Add to Layout.tsx
{user.role === 'REGULATOR_READONLY' && (
  <ReadOnlyBanner>
    You are viewing in read-only mode. Modification actions are disabled.
  </ReadOnlyBanner>
)}

// Button component
<Button
  disabled={isReadOnly || ...}
  title={isReadOnly ? "Read-only mode" : undefined}
>
  {children}
</Button>
```

### Acceptance Test

```gherkin
Given I am logged in as a REGULATOR_READONLY user
When I view any page
Then I see a "Read-Only Mode" banner at the top
And all "Lock", "Reopen", "Post Entry" buttons are disabled
And hovering over disabled buttons shows "Read-only mode" tooltip
```

---

## Summary Remediation Effort

| Control | Effort Estimate | Priority |
|---------|-----------------|----------|
| UX-C1 Context Lock | Medium (1 sprint) | High |
| UX-C2 FSM Visibility | Medium (1 sprint) | Medium |
| UX-C3 Irreversible Guardrail | Small (0.5 sprint) | High |
| UX-C4 Guidance-as-Control | Large (2 sprints) | High |
| UX-C5 Explainable Alerts | Medium (1 sprint) | Medium |
| UX-C6 Next-Action Routing | Medium (1 sprint) | Medium |
| UX-C7 Search as Control Plane | Large (2 sprints) | High |
| UX-C8 Read-Only Enforcement | Small (0.5 sprint) | Medium |

**Total Estimated Effort**: 9 sprints

---

*UX-Compliance Audit Report - ClearCompliance APGMS*
