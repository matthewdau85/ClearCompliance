# APGMS Production-Grade Integration - Complete Context

## What Has Been Built (Figma Make)

A comprehensive React/TypeScript APGMS prototype with:

- **Complete component library** with Radix UI primitives
- **4 theme variants** (Compliance Light, Ops Dark, Calm Neutral, High Contrast) + 2 density modes
- **Layout system**: 64px sidebar, 64px topbar, main content area, 384px help drawer
- **Context system**: AppContext for theme/density/help, HelpDrawer with contextual guidance
- **Pages**: Dashboard, Obligations, ObligationDetail, EvidencePacks, Ledger, Reconciliation, Controls, Incidents, Settings
- **Components**: StatusChip, EmptyState, plus full Radix UI component set

## What Has Just Been Added (Production Infrastructure)

### 1. Type System (`/src/app/types/index.ts`)
Complete TypeScript interfaces for:
- Organizations, Periods, Obligations, Transactions, Ledger entries
- Evidence packs, Control policies, Incidents, Alerts, Audit events
- BAS readiness, Reconciliation matches
- User roles (Operator, Admin, Auditor, Regulator)

### 2. Mock Data Generator (`/src/app/lib/mockData.ts`)
Functions that generate realistic demo data for all entities with proper relationships.

### 3. Zustand Store with Persistence (`/src/app/store/appStore.ts`)
Full state management with:
- localStorage persistence
- Complete CRUD for all entities
- Audit trail generation
- Reconciliation engine
- Evidence pack generation workflow
- `resetData()` function for Settings

### 4. Authentication Context (`/src/app/context/AuthContext.tsx`)
Role-based access control with:
- 4 roles with different permission levels
- Permission helpers: `canEdit`, `canCreate`, `canDelete`, `canApprove`, `canLodge`, `canVerify`, `isReadOnly`
- localStorage persistence

### 5. Login Page (`/src/app/pages/Login.tsx`)
Role selection interface with clear descriptions.

## What Still Needs to Be Done

###  App.tsx Integration
**File**: `/src/app/App.tsx`

Update to:
1. Import and wrap with `<AuthProvider>`
2. Add protected route guard that redirects to `/login` if not authenticated
3. Add routes for `/login`, `/alerts`, `/bas`
4. Keep existing Layout wrapper for authenticated routes

###  Layout.tsx Enhancement
**File**: `/src/app/components/Layout.tsx`

Updates needed:
1. **TopBar**:
   - Make org selector functional (connect to `useAppStore` `setCurrentOrganization`)
   - Make period selector functional (connect to `setCurrentPeriod`)
   - Show current role as badge pill after user icon
   - Add "Demo / Sandbox" environment pill
   - Add logout button (calls `useAuth().logout()` then navigate to `/login`)

2. **Sidebar**:
   - Add `/alerts` nav item with badge count of open alerts
   - Add `/bas` nav item
   - Conditional rendering based on role permissions

3. **Regulator Mode**:
   - If `useAuth().isReadOnly === true`, show "Regulator Review Mode" banner at top

### Dashboard.tsx - Make Fully Functional
**File**: `/src/app/pages/Dashboard.tsx`

Make all buttons work:
1. **Create Obligation** button:
   - Opens Dialog with form (title, type, dueDate, amount, period, assignee)
   - Validates inputs
   - Calls `useAppStore().createObligation()`
   - Shows toast success
   - Navigates to new obligation detail page

2. **Run Reconciliation** button:
   - Opens Dialog showing progress
   - Simulates matching algorithm (2-second delay)
   - Creates suggested ReconciliationMatches
   - Updates reconciliation metrics
   - Shows toast with results

3. **Generate Evidence** button:
   - Opens Dialog to select period and obligations
   - Calls `useAppStore().createEvidencePack()`
   - Navigates to `/evidence-packs`
   - Shows toast

4. **Work Queue Table**:
   - Filter by current org/period
   - Make rows clickable → navigate to `/obligations/:id`

5. **Stats Cards**:
   - Calculate real-time from store data filtered by org/period

6. **Role Permissions**:
   - Hide/disable create buttons if `!canCreate`

### Obligations.tsx - Full CRUD
**File**: `/src/app/pages/Obligations.tsx`

1. **Filters**: Connect search, status, type filters to real data
2. **Table**: Populate from `useAppStore().obligations` filtered by org/period
3. **Row Click**: Navigate to `/obligations/:id`
4. **New Obligation Button**: Same as Dashboard create flow
5. **Assign to Me**: Inline action that calls `updateObligation()`
6. **Role-based**: Hide actions if `isReadOnly`

### ObligationDetail.tsx - Complete Tabs
**File**: `/src/app/pages/ObligationDetail.tsx`

Load obligation from store by ID from route params.

**Header Actions**:
- **Edit**: Open dialog to edit fields, call `updateObligation()`
- **Mark Complete**: Update status, show toast, add audit event
- **Generate Pack**: Create evidence pack for this obligation
- **Audit Trail**: Open drawer with filtered audit events for this obligation

**Tab 1 - Overview**:
- Render checklist from obligation data
- Allow checking items (only if `canEdit`)
- Show next steps based on checklist status

**Tab 2 - Transactions**:
- Show linked transactions from store (filter by `obligationId`)
- Show linked ledger entries
- Button to "Link Transaction" (reconciliation flow)

**Tab 3 - Documents**:
- Show evidence pack items if `evidencePackId` is set
- "Generate Draft Document" button (creates placeholder evidence item)

**Tab 4 - Audit Trail**:
- Table of audit events filtered by `entityId === obligationId`
- Export JSON button (client-side download)

### EvidencePacks.tsx - Generation & Verification
**File**: `/src/app/pages/EvidencePacks.tsx`

1. **List View**:
   - Table of packs from store
   - Filter by org/period
   - Status chips with colors
   - Click row → pack detail view/drawer

2. **Generate Pack Button**:
   - Dialog to select period and obligations
   - Calls `createEvidencePack()` then `generateEvidence(packId)`
   - Shows progress indicator
   - Updates to "ready" after 2 seconds

3. **Pack Detail** (Dialog or separate view):
   - **Manifest**: List of items with types/sizes/hashes
   - **Pack Hash & Checksum**: Display prominently
   - **Generated Timestamp**
   - **Actions**:
     - "Download JSON" (client-side JSON download of pack data)
     - "Download PDF" (simulated - creates a blob with pack summary)
     - "Verify Pack" button (calls `verifyEvidence()`, only if `canVerify`)
   - **Verification Status**: Show who verified and when

### Ledger.tsx - Replace Placeholder
**File**: `/src/app/pages/Ledger.tsx`

1. **Table View**:
   - Display all ledger entries from store
   - Filter by org/period
   - Running balance column
   - Link entries to obligations/transactions

2. **Create Manual Adjustment**:
   - Dialog with form (description, debit/credit, category)
   - Validate non-zero amount
   - Call `createLedgerEntry()`
   - Show toast

3. **Export**:
   - "Export CSV" button (client-side CSV download)
   - "Export JSON" button (client-side JSON download)

4. **Role-based**: Disable create if `!canEdit`

### Reconciliation.tsx - Matching Engine
**File**: `/src/app/pages/Reconciliation.tsx`

1. **Unmatched Transactions List**:
   - Filter transactions where `reconciled === false`
   - Show suggested matches from `reconciliationMatches` with `status === 'suggested'`

2. **Match Card**:
   - Bank transaction details
   - Suggested obligation/ledger entry
   - Confidence score (percentage)
   - Actions:
     - "Approve Match" → calls `approveReconciliation()`, updates transaction
     - "Reject Match" → calls `rejectReconciliation()`
     - "Manual Match" → dialog to select different obligation

3. **Create Manual Match**:
   - Dialog to link a transaction to an obligation manually
   - Creates `ReconciliationMatch` with `status: 'manual'`

4. **Coverage Metrics**:
   - Show % of transactions reconciled
   - Filter by period

5. **Role-based**: Disable actions if `!canEdit`

### Controls.tsx - Policy Management
**File**: `/src/app/pages/Controls.tsx`

1. **Policy List**:
   - Table/cards of policies from store
   - Filter by type and status
   - Version numbers

2. **Create Policy** (Admin only):
   - Dialog with form (name, type, description, content, effectiveDate)
   - Calls `createPolicy()` with `status: 'draft'`

3. **Edit Policy** (Admin only):
   - Dialog pre-filled with policy data
   - Calls `updatePolicy()`

4. **Publish Policy** (Admin only):
   - Button that calls `publishPolicy(id, userName)`
   - Creates immutable version, adds audit event
   - Show confirmation dialog

5. **Policy Detail View**:
   - Full policy content
   - Version history (from audit events)
   - Effective date

6. **Role-based**: Only Admin can create/edit/publish

### Incidents.tsx - Incident Management
**File**: `/src/app/pages/Incidents.tsx`

1. **Incident List**:
   - Table of incidents from store
   - Filter by status, severity
   - Color-coded severity

2. **Create Incident**:
   - Dialog with form (title, description, severity, owner, impacted obligations)
   - Calls `createIncident()`

3. **Incident Detail** (Dialog or separate view):
   - Full incident data
   - **Timeline**: List of notes in chronological order
   - **Add Note**: Form to add timeline note (calls `addIncidentNote()`)
   - **Update Status**: Dropdown to change status
   - **Resolve**: Button that sets `resolvedAt` timestamp

4. **Link to Alerts**: Show related alerts if `obligationId` matches

5. **Role-based**: Operators can create/update, Regulators read-only

### NEW - Alerts.tsx
**File**: `/src/app/pages/Alerts.tsx` (create new)

1. **Alerts Table**:
   - Display all alerts from store
   - Filter by org, severity, status
   - Sort by createdAt (newest first)
   - Color-coded severity (critical=red, warning=yellow, info=blue)

2. **Row Click**: Open alert detail drawer

3. **Alert Detail Drawer**:
   - Full alert description
   - Source system
   - Related obligation (link to `/obligations/:id`)
   - Actions:
     - "Acknowledge" button (calls `acknowledgeAlert()`, only if status==='open')
     - "Resolve" button (calls `resolveAlert()`, requires ack first)
   - Shows who acknowledged/resolved and when

4. **Create Alert** (manual, for testing):
   - Dialog to create custom alert

5. **Role-based**: Regulator can view, others can acknowledge/resolve

6. **Help Content**: Include ATO links to alert types/thresholds

### NEW - BAS.tsx (BAS Lodgment Cockpit)
**File**: `/src/app/pages/BAS.tsx` (create new)

1. **Period Selector**: Dropdown to select period

2. **Readiness Status**:
   - Calculate from `generateMockBASReadiness(periodId)`
   - Large status chip: "Ready to Lodge" (green) or "Blocked" (red/yellow)

3. **Blockers List**:
   - If not ready, show explicit blockers:
     - Overdue obligations
     - Low funding coverage
     - Unverified evidence packs
   - Each blocker links to relevant page

4. **Funding Status Panel**:
   - Progress bars for PAYGW, GST, SG coverage
   - Target: 100% for each
   - Show segregated account balances (simulated)

5. **Obligations Summary**:
   - Counts by status for this period
   - List of all obligations with status chips

6. **Lodge BAS Button**:
   - Only enabled if ready === true
   - Only visible if `canLodge`
   - Opens confirmation dialog
   - On confirm:
     - Updates all period obligations to `status: 'submitted'`
     - Creates evidence pack if not exists
     - Calls `generateEvidence()`
     - Adds audit event for lodgment
     - Shows success toast
     - Navigates to evidence pack

7. **Help Content**:
   - "Where to Verify" section with ATO links:
     - BAS due dates: link to ATO BAS lodgment calendar
     - Payment timelines: link to ATO payment options
     - Penalties and interest: link to ATO GIC/SIC info

### Settings.tsx - Add Demo Controls
**File**: `/src/app/pages/Settings.tsx`

Add new sections after theme/density:

**Demo Data Controls**:
- "Reset Demo Data" button → calls `useAppStore().resetData()`, shows toast
- "Export App State" → downloads full store as JSON
- "Import App State" → file upload to restore state (optional)

**User Preferences**:
- Default organization selector
- Default period selector
- Notification preferences (UI only)

**Account Information** (read-only):
- Current role display
- "Logout" button → calls `useAuth().logout()`, navigates to `/login`

### Help Drawer - Add ATO References
**File**: `/src/app/components/HelpDrawer.tsx`

Enhance HelpContent interface:
```typescript
export interface HelpContent {
  // ...existing fields
  atoReferences?: {
    title: string;
    url: string;
    description: string;
  }[];
}
```

Update rendering to show "ATO References / Where to Verify" section with external links.

Update each page's help content to include relevant ATO links:
- **Dashboard**: ATO lodgment calendar, STP overview
- **Obligations**: PAYGW guide, GST basics, BAS lodgment
- **Reconciliation**: Recordkeeping requirements
- **BAS**: Due dates, payment options, penalties
- **Evidence**: Audit trail requirements

### UX Enhancements Across All Pages

1. **Loading States**:
   - Add Skeleton components from shadcn on initial render
   - Show Progress for async operations (reconciliation, evidence generation)

2. **Empty States**:
   - Use EmptyState component consistently
   - Provide actionable next steps

3. **Toasts**:
   - Success toast for all create/update/delete actions
   - Error toasts if validation fails
   - Use `toast()` from sonner

4. **Form Validation**:
   - Inline error messages
   - Required field indicators
   - Date validation (due dates must be future)

5. **Confirm Dialogs**:
   - AlertDialog for destructive actions (delete, reset data)
   - Clear "Cancel" and "Confirm" buttons

6. **Progress Indicators**:
   - Use Progress component for evidence generation
   - Show completion percentage

## Implementation Order

1. **App.tsx** + **Login** integration (authentication flow)
2. **Layout.tsx** enhancements (org/period selectors, role badge, logout)
3. **Dashboard.tsx** (core workflow entry point)
4. **Obligations.tsx** + **ObligationDetail.tsx** (primary data management)
5. **Reconciliation.tsx** (matching engine)
6. **NEW Alerts.tsx** (monitoring)
7. **NEW BAS.tsx** (lodgment cockpit)
8. **EvidencePacks.tsx** (verification)
9. **Ledger.tsx**, **Controls.tsx**, **Incidents.tsx** (supporting pages)
10. **Settings.tsx** (demo controls)
11. **HelpDrawer** ATO references (final polish)

## Testing the Full Workflow

After implementation, you should be able to demo:

1. **Login** as Operator
2. **Dashboard**: See work queue, create new obligation
3. **Obligation Detail**: Complete checklist, link transactions
4. **Reconciliation**: Approve matches
5. **Alerts**: Acknowledge/resolve alerts
6. **BAS Cockpit**: Check readiness, see blockers
7. **Fix blockers**: Reconcile transactions, verify evidence
8. **BAS Cockpit**: Lodge BAS (now ready)
9. **Evidence Packs**: Verify the auto-generated pack
10. **Logout**, **Login** as Regulator
11. **All pages**: Confirm read-only mode (no edit buttons)
12. **Audit Trail**: Export audit log
13. **Settings**: Reset demo data to start fresh

## Key Files Reference

- **Types**: `/src/app/types/index.ts`
- **Store**: `/src/app/store/appStore.ts`
- **Auth**: `/src/app/context/AuthContext.tsx`
- **Mock Data**: `/src/app/lib/mockData.ts`
- **Theme Context**: `/src/app/context/AppContext.tsx` (existing)
- **Login**: `/src/app/pages/Login.tsx`
- **Layout**: `/src/app/components/Layout.tsx` (existing, needs enhancement)

## Design Consistency

- **Maintain existing theme system** (4 themes + 2 densities)
- **Use existing StatusChip** for obligation/alert/incident statuses
- **Use existing EmptyState** component
- **Follow existing spacing** (var(--spacing-md), etc.)
- **Maintain help drawer pattern** (every page sets help content)
- **Consistent button styles** (primary for main actions, secondary for cancel)

## No Backend Required

All functionality is client-side:
- **Zustand store** for state
- **localStorage** for persistence
- **Mock data** for realistic experience
- **Simulated delays** for async operations (setTimeout)
- **Client-side downloads** for exports (Blob + URL.createObjectURL)

This is a **fully functional production-replicating prototype** without server dependencies.
