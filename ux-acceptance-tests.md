# UX-Compliance Acceptance Tests

**System**: ClearCompliance APGMS

**Version**: 1.0

---

## UX-C1: Context Lock Control

### TC-UXC1-001: Context Bar Visibility

**Preconditions**: User is logged in

```gherkin
Feature: Context Bar Display
  As a compliance user
  I need to see the current context at all times
  So that I know which tenant/organisation/period I'm working in

  Scenario: Context bar displays on all pages
    Given I am logged in as "auditor@acme.com"
    And I am associated with organisation "Acme Pty Ltd"
    When I navigate to any page in the application
    Then I see a context bar fixed at the top of the viewport
    And the context bar displays:
      | Field        | Value                    |
      | Tenant       | "Acme Corp"              |
      | Organisation | "Acme Pty Ltd"           |
      | Period       | "Q1 2026 (OPEN)" or "Select Period" |

  Scenario: Context bar persists across navigation
    Given I am on the Dashboard with Period "Q1 2026" selected
    When I navigate to the Ledger page
    Then the context bar still shows Period "Q1 2026"
    And ledger entries are filtered to Q1 2026
```

### TC-UXC1-002: Period Selection Binding

```gherkin
  Scenario: Mutations bound to selected period
    Given I have selected Period "Q1 2026" in the context bar
    When I create a new ledger entry
    Then the entry is automatically associated with Period "Q1 2026"
    And I cannot select a different period for this entry

  Scenario: Period change confirmation
    Given I am on the Ledger page with Period "Q1 2026" selected
    And I have unsaved changes
    When I attempt to change the period to "Q2 2026"
    Then I see a confirmation dialog warning about unsaved changes
```

---

## UX-C2: Finite State Machine Visibility

### TC-UXC2-001: Period State Display

```gherkin
Feature: Period State Machine Visibility
  As a compliance officer
  I need to see the current state and valid transitions
  So that I understand what actions are available

  Scenario: OPEN period state display
    Given I am viewing Period "Q1 2026" with status "OPEN"
    When I view the state machine panel
    Then I see:
      | Field              | Value                           |
      | Current State      | "OPEN"                          |
      | Valid Transitions  | "LOCKED"                        |
      | Blocking Conditions| (none or list of blockers)      |

  Scenario: OPEN period with blockers
    Given I am viewing Period "Q1 2026" with status "OPEN"
    And the reconciliation shows PAYGW under-allocated by $500
    When I view the state machine panel
    Then I see blocking conditions:
      | Blocker                              |
      | "PAYGW under-allocated by $500.00"   |
    And the "Lock Period" transition is marked as "Blocked"

  Scenario: LOCKED period state display
    Given I am viewing Period "Q4 2025" with status "LOCKED"
    When I view the state machine panel
    Then I see:
      | Field              | Value                           |
      | Current State      | "LOCKED"                        |
      | Valid Transitions  | "OPEN (requires reason)"        |
      | Blocking Conditions| (none)                          |
```

---

## UX-C3: Irreversible Action Guardrail

### TC-UXC3-001: Lock Period Confirmation

```gherkin
Feature: Irreversible Action Guardrails
  As a compliance officer
  I need clear warnings before irreversible actions
  So that I don't accidentally seal data prematurely

  Scenario: Lock period confirmation modal
    Given I am viewing Period "Q1 2026" with status "OPEN"
    And all reconciliation variances are within threshold
    When I click "Lock Period"
    Then I see a confirmation modal with:
      | Section          | Content                                    |
      | Title            | "Lock Period Q1 2026"                      |
      | Scope            | "47 ledger entries, 5 accounts"            |
      | Delta Preview    | Summary of snapshot contents               |
      | Warning          | "This action cannot be undone..."          |
      | Confirm Button   | "Lock Period"                              |
      | Cancel Button    | "Cancel"                                   |

  Scenario: Post-lock audit event link
    Given I have confirmed locking Period "Q1 2026"
    When the lock operation completes successfully
    Then I see a success message with link to audit event
    And clicking the link shows the audit log entry for this action
```

### TC-UXC3-002: Force Lock Warning

```gherkin
  Scenario: Force lock with enhanced warning
    Given I am viewing Period "Q1 2026" with reconciliation issues
    When I click "Force Lock"
    Then I see an enhanced warning modal with:
      | Section          | Content                                    |
      | Title            | "Force Lock Period Q1 2026"                |
      | Warning Level    | "CRITICAL"                                 |
      | Issues           | List of reconciliation variances           |
      | Consequence      | "You are proceeding despite compliance issues" |
      | Checkbox         | "I understand the compliance implications" |
    And the "Force Lock" button is disabled until I check the box
```

---

## UX-C4: Guidance-as-Control

### TC-UXC4-001: Contextual Help Availability

```gherkin
Feature: Contextual Help System
  As a new user
  I need contextual guidance on each page
  So that I understand how to use the compliance features

  Scenario: Help panel on Periods page
    Given I am on the Periods page
    When I click the help icon (?)
    Then I see a help panel with sections:
      | Section           | Required Content                          |
      | Purpose           | What this page is for                     |
      | Required Inputs   | Fields needed to create a period          |
      | Definitions       | OPEN, LOCKED, Snapshot, Version           |
      | Common Mistakes   | Locking too early, force-locking          |
      | Acceptance        | When a period is ready to lock            |

  Scenario: Inline term definitions
    Given I am on any compliance page
    When I hover over the term "Snapshot"
    Then I see a tooltip with the definition:
      "An immutable cryptographic record of period state at the time of locking"
```

### TC-UXC4-002: Help Coverage

```gherkin
  Scenario Outline: Help available on all pages
    Given I am on the <page> page
    When I look for the help icon
    Then I find the help icon in a consistent location
    And clicking it reveals relevant contextual help

    Examples:
      | page          |
      | Dashboard     |
      | Periods       |
      | Period Detail |
      | Ledger        |
      | Evidence      |
      | Integrations  |
```

---

## UX-C5: Explainable Alerts

### TC-UXC5-001: Reconciliation Alert Explanation

```gherkin
Feature: Explainable Compliance Alerts
  As a compliance officer
  I need alerts to explain the violation clearly
  So that I can take appropriate remediation action

  Scenario: Under-allocation alert details
    Given Period "Q1 2026" has PAYGW under-allocated by $500
    When I view the reconciliation alert
    Then I see the full explanation:
      | Field            | Value                                      |
      | Rule             | "TAX-001: Minimum Tax Holding Balance"     |
      | Severity         | "Error"                                    |
      | Tax Type         | "PAYGW"                                    |
      | Expected         | "$10,000.00"                               |
      | Actual           | "$9,500.00"                                |
      | Variance         | "-$500.00 (5%)"                            |
      | Threshold        | "1%"                                       |
      | Remediation      | "Allocate $500 to PAYGW tax account"       |

  Scenario: Alert acknowledgement recording
    Given I see an alert for PAYGW under-allocation
    When I click "Acknowledge"
    And I enter reason "Will allocate by end of day"
    And I click "Submit Acknowledgement"
    Then the acknowledgement is recorded in the audit log
    And I see confirmation "Acknowledgement recorded"
```

---

## UX-C6: Next-Action Routing

### TC-UXC6-001: Dashboard Next Actions

```gherkin
Feature: Next Action Routing
  As a compliance officer
  I need to quickly navigate to required actions
  So that I don't miss compliance deadlines

  Scenario: Priority action widget on dashboard
    Given Period "Q1 2026" has unresolved reconciliation issues
    And Period "Q4 2025" is locked but has no evidence pack
    When I view the Dashboard
    Then I see a "Next Actions" widget with prioritized items:
      | Priority | Action                                  |
      | High     | "Resolve Q1 2026 reconciliation"        |
      | Medium   | "Generate Q4 2025 evidence pack"        |

  Scenario: One-click navigation
    Given I see "Resolve Q1 2026 reconciliation" in Next Actions
    When I click on that action
    Then I am taken directly to the Q1 2026 Period Detail page
    And the reconciliation panel is highlighted/expanded
```

---

## UX-C7: Search as Control Plane

### TC-UXC7-001: Global Search Functionality

```gherkin
Feature: Global Search
  As a compliance user
  I need to search across all compliance objects
  So that I can quickly find what I'm looking for

  Scenario: Search for period
    Given I am logged in
    When I type "Q1 2026" in the global search bar
    Then I see results including:
      | Type   | Result                    |
      | Period | "Q1 2026 (OPEN)"          |

  Scenario: Search for evidence pack
    Given evidence pack exists for Q4 2025
    When I search for "evidence Q4"
    Then I see results including:
      | Type         | Result                    |
      | EvidencePack | "Evidence Pack Q4 2025"   |

  Scenario: Search result navigation
    Given I see search result "Q1 2026 (OPEN)"
    When I click on that result
    Then I am taken to the Period Detail page for Q1 2026

  Scenario: Search indexes all compliance objects
    When I perform various searches
    Then the search indexes include:
      | Object Type   | Searchable Fields                      |
      | Period        | ID, type, date range, status           |
      | LedgerEntry   | ID, description, account, type         |
      | EvidencePack  | Period ID, generation date, hash       |
      | AuditLog      | Entity type, entity ID, action, actor  |
      | Alert         | Rule, tax type, severity               |
```

---

## UX-C8: Read-Only Enforcement

### TC-UXC8-001: Read-Only Mode Indication

```gherkin
Feature: Read-Only Mode Enforcement
  As a regulator with read-only access
  I need to clearly see I'm in read-only mode
  So that I understand why I cannot make changes

  Scenario: Read-only banner display
    Given I am logged in as user with role "REGULATOR_READONLY"
    When I navigate to any page
    Then I see a persistent banner stating:
      "You are viewing in read-only mode. Modification actions are disabled."
    And the banner uses a distinct visual style (e.g., yellow/warning)

  Scenario: Mutation buttons disabled
    Given I am logged in as user with role "REGULATOR_READONLY"
    When I view the Period Detail page
    Then the "Lock Period" button is disabled
    And the "Reopen Period" button is disabled
    And hovering shows tooltip "Read-only mode - action not permitted"

  Scenario: No mutation buttons visible
    Given I am logged in as user with role "REGULATOR_READONLY"
    When I view the Ledger page
    Then I do not see a "Create Entry" button
    Or the button is visibly disabled with explanation
```

---

## Test Coverage Matrix

| Control | Scenarios | Priority |
|---------|-----------|----------|
| UX-C1   | 4         | P1       |
| UX-C2   | 3         | P2       |
| UX-C3   | 4         | P1       |
| UX-C4   | 3         | P1       |
| UX-C5   | 2         | P2       |
| UX-C6   | 2         | P2       |
| UX-C7   | 5         | P1       |
| UX-C8   | 3         | P2       |

**Total Scenarios**: 26

---

*UX-Compliance Acceptance Tests - ClearCompliance APGMS*
