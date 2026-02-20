# BAS Workflow Enhancement — Design Specification

> Version: 1.0
> Date: 2026-02-20
> Status: Implementation-ready

---

## Executive Summary

This specification defines eight interconnected enhancements to the BAS workflow, startup wizard, and demo system. The goal: transform the BAS lifecycle from a manual, expert-oriented flow into a guided, anxiety-reducing experience that serves both SME owners (who think "Am I going to get a tax bill?") and BAS agents (who think "Are these numbers correct?").

**Key changes:**
1. Auto-generate BAS when a user selects a period with no BAS
2. Filter completed BAS out of the selection dropdown
3. Replace vague "Next deadline" with explicit BAS identification
4. Add penalty/GIC estimation panel that shows real consequences
5. Collect per-tax-type cadence in the setup wizard
6. Build a full realistic demo flow from signup to BAS completion
7. Expand the BAS state machine from 4 to 8 states
8. Fix workflow progression to update live after each step

---

## Architecture Changes

### New Shared Types

```typescript
// packages/shared/src/contracts/types/basStatus.ts
export const BAS_STATUSES = [
  'NOT_GENERATED',  // Virtual — no BasReturn row exists
  'GENERATED',      // Auto-created, zero/default values
  'DRAFT',          // User has reviewed/edited fields
  'NEEDS_REVIEW',   // Calculations complete, awaiting sign-off
  'LODGED',         // Submitted to ATO
  'PAID',           // Payment confirmed
  'FINALISED',      // ATO confirmed receipt + payment settled
  'CANCELLED',      // Voided by user (pre-lodge only)
  'SUPERSEDED',     // Replaced by amended BAS
  'REJECTED',       // ATO rejection
] as const;

export type BasStatus = typeof BAS_STATUSES[number];

// Statuses that appear in dropdown (still actionable)
export const ACTIONABLE_BAS_STATUSES: BasStatus[] = [
  'GENERATED', 'DRAFT', 'NEEDS_REVIEW', 'LODGED',
];

// Statuses excluded from dropdown (terminal)
export const TERMINAL_BAS_STATUSES: BasStatus[] = [
  'PAID', 'FINALISED', 'CANCELLED', 'SUPERSEDED',
];
```

### New Organisation Fields

```prisma
// Added to Organisation model in schema.prisma
gstFrequency          String   @default("QUARTERLY")  // MONTHLY, QUARTERLY, ANNUAL
paygwFrequency        String   @default("QUARTERLY")  // MONTHLY, QUARTERLY
paygiFrequency        String   @default("QUARTERLY")  // QUARTERLY
superFrequency        String   @default("QUARTERLY")  // QUARTERLY (always)
fbtFrequency          String   @default("ANNUAL")     // ANNUAL, QUARTERLY_INSTALMENT
userExperienceMode    String   @default("GUIDED")     // GUIDED (SME), PROFESSIONAL (agent)
```

### New API Endpoints

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| `POST` | `/v1/bas/auto-generate` | `BAS_PREPARE` | Idempotently generate a BAS for a period |
| `GET` | `/v1/bas/next-deadline` | `BAS_READ` | Get next BAS deadline with full context |
| `GET` | `/v1/bas/penalty-estimate/:periodId` | `BAS_READ` | Calculate estimated penalties for a period |
| `PATCH` | `/v1/bas/:id/status` | `BAS_PREPARE` | Transition BAS status (with guard conditions) |

---

## Database Changes

### Migration: `add_bas_lifecycle_fields`

```sql
-- Expand BasReturn status vocabulary
-- (status is already a String field, no enum migration needed)

-- Add new tracking fields to BasReturn
ALTER TABLE "BasReturn" ADD COLUMN "generatedAt" TIMESTAMPTZ;
ALTER TABLE "BasReturn" ADD COLUMN "reviewedAt" TIMESTAMPTZ;
ALTER TABLE "BasReturn" ADD COLUMN "reviewedByUserId" TEXT;
ALTER TABLE "BasReturn" ADD COLUMN "cancelledAt" TIMESTAMPTZ;
ALTER TABLE "BasReturn" ADD COLUMN "supersededById" TEXT;
ALTER TABLE "BasReturn" ADD COLUMN "supersedes" TEXT;
ALTER TABLE "BasReturn" ADD COLUMN "finalisedAt" TIMESTAMPTZ;

-- Add per-tax-type frequency to Organisation
ALTER TABLE "Organisation" ADD COLUMN "gstFrequency" TEXT NOT NULL DEFAULT 'QUARTERLY';
ALTER TABLE "Organisation" ADD COLUMN "paygwFrequency" TEXT NOT NULL DEFAULT 'QUARTERLY';
ALTER TABLE "Organisation" ADD COLUMN "paygiFrequency" TEXT NOT NULL DEFAULT 'QUARTERLY';
ALTER TABLE "Organisation" ADD COLUMN "superFrequency" TEXT NOT NULL DEFAULT 'QUARTERLY';
ALTER TABLE "Organisation" ADD COLUMN "fbtFrequency" TEXT NOT NULL DEFAULT 'ANNUAL';
ALTER TABLE "Organisation" ADD COLUMN "userExperienceMode" TEXT NOT NULL DEFAULT 'GUIDED';

-- Index for penalty deadline lookups
CREATE INDEX "BasReturn_periodEnd_status_idx"
  ON "BasReturn" ("organisationId", "periodEnd", "status");
```

### Schema Additions to `BasReturn`

```prisma
model BasReturn {
  // ... existing fields ...

  // New lifecycle tracking
  generatedAt       DateTime?  @db.Timestamptz
  reviewedAt        DateTime?  @db.Timestamptz
  reviewedByUserId  String?
  cancelledAt       DateTime?  @db.Timestamptz
  supersededById    String?    // ID of the BAS that replaced this one
  supersedes        String?    // ID of the BAS this one replaced
  finalisedAt       DateTime?  @db.Timestamptz
}
```

---

## State Machine

### State Transition Table

| From | To | Trigger | Guard | Side Effects |
|------|----|---------|-------|-------------|
| *(none)* | `GENERATED` | Auto-generate on page load or API call | Period exists, no non-terminal BAS for period | Create BasReturn with zero fields, set `generatedAt`, create obligations, preload from ledger |
| `GENERATED` | `DRAFT` | User edits any field OR runs `prepareBas` | BasReturn exists | Populate fields from allocation engine, update `updatedAt` |
| `DRAFT` | `NEEDS_REVIEW` | User clicks "Mark Ready for Review" | All mandatory fields populated, `totalPayableCents` calculated | Set `reviewedAt`, notify reviewers if multi-user |
| `NEEDS_REVIEW` | `DRAFT` | User clicks "Return to Draft" | Status is `NEEDS_REVIEW` | Clear `reviewedAt` |
| `NEEDS_REVIEW` | `LODGED` | User lodges BAS | Reviewed by authorised user | Set `lodgedAt`, `lodgedByUserId`, fire `BAS_LODGED` event |
| `DRAFT` | `LODGED` | User lodges directly (skip review) | `userExperienceMode === 'PROFESSIONAL'` | Same as above |
| `LODGED` | `PAID` | Payment confirmed | `autoPayOnLodge === true` OR manual payment recorded | Set `paidAt`, create payment ledger entries, trigger outbound payment |
| `PAID` | `FINALISED` | ATO confirmation received | `atoReferenceNumber` provided | Set `finalisedAt` |
| `LODGED` | `FINALISED` | ATO confirms (payment was instant) | `atoReferenceNumber` provided AND paid | Set `finalisedAt`, `paidAt` if not set |
| `GENERATED` | `CANCELLED` | User cancels | Status is `GENERATED` | Set `cancelledAt` |
| `DRAFT` | `CANCELLED` | User cancels | Status is `DRAFT` | Set `cancelledAt` |
| `LODGED` | `REJECTED` | ATO rejects | Rejection reason provided | Set status, allow new BAS creation |
| `PAID` | `REJECTED` | ATO rejects after payment | Rejection reason provided | Set status, flag for refund processing |
| Any active | `SUPERSEDED` | Amendment BAS created | New BAS references this one via `supersedes` | Set `supersededById`, create new GENERATED BAS |

### State Diagram (Text)

```
                              ┌─────────────┐
                              │ NOT_GENERATED│ (virtual — no row)
                              └──────┬───────┘
                                     │ auto-generate
                              ┌──────▼───────┐
                         ┌───►│  GENERATED   │───────┐
                         │    └──────┬───────┘       │
                         │           │ prepare/edit   │ cancel
                         │    ┌──────▼───────┐  ┌────▼──────┐
                         │    │    DRAFT     │  │ CANCELLED │
                         │    └──┬───────┬───┘  └───────────┘
                         │       │       │ mark ready
                         │       │  ┌────▼────────┐
                         │       │  │NEEDS_REVIEW │
                         │       │  └────┬────────┘
                         │       │       │ lodge
                return   │  lodge│  ┌────▼──┐
                to draft │       └─►│LODGED │
                         │          └──┬──┬─┘
                         │     pay     │  │ reject
                         │      ┌──────▼┐ │  ┌──────────┐
                         │      │ PAID  │ └─►│ REJECTED │
                         │      └───┬───┘    └──────────┘
                         │  confirm │
                         │   ┌──────▼────┐
                         │   │FINALISED  │
                         │   └───────────┘
                         │
                         │  ┌────────────┐
                         └──│SUPERSEDED  │ (any active → superseded)
                            └────────────┘
```

### Idempotency Guarantees

Auto-generate uses a `SELECT ... FOR UPDATE` pattern:

```typescript
async autoGenerateBas(periodId: string): Promise<BasReturn> {
  return prisma.$transaction(async (tx) => {
    // Lock the period row to prevent race conditions
    const period = await tx.period.findUniqueOrThrow({
      where: { id: periodId },
    });

    // Check for existing non-terminal BAS
    const existing = await tx.basReturn.findFirst({
      where: {
        periodId,
        status: { notIn: ['CANCELLED', 'SUPERSEDED', 'REJECTED'] },
      },
    });

    if (existing) return existing; // Idempotent — return existing

    // Create GENERATED BAS with preloaded data
    const basReturn = await tx.basReturn.create({
      data: {
        organisationId: period.organisationId,
        periodId: period.id,
        status: 'GENERATED',
        periodType: period.periodType,
        periodStart: period.startDate,
        periodEnd: period.endDate,
        generatedAt: new Date(),
        // Preload from ledger allocations (if available)
        ...await this.preloadFromAllocations(tx, period),
      },
    });

    return basReturn;
  }, {
    isolationLevel: 'Serializable', // Prevent concurrent creates
  });
}
```

### Cache Invalidation

On auto-generate success, invalidate:
- `['bas']` — BAS list queries
- `['bas', periodId]` — period-specific BAS queries
- `['obligations']` — may create new obligation records
- `['nextActions']` — next deadline may change

---

## UI Specifications

### Section 1 — BAS Auto-Generation

**Triggering conditions:**
1. User opens BAS Workflow page
2. User selects a period from dropdown
3. Selected period has status `OPEN` or `LOCKED`
4. No non-terminal BAS exists for that period

**UI behavior:**

```
┌─────────────────────────────────────────────────────┐
│ ℹ️  A BAS for Q2 FY2025 has been auto-generated.    │
│     Review the pre-filled data and make adjustments. │
│                                        [Review Now]  │
└─────────────────────────────────────────────────────┘
```

- Banner appears once per session per period (dismiss persists in `sessionStorage`)
- Banner is `info` severity (blue), not warning
- "Review Now" scrolls to Step 4 (Prepare BAS) in the workflow

**Implementation in `BasWorkflowPage.tsx`:**

```typescript
const autoGenerate = useAutoGenerateBas(client);
const [autoGenBanner, setAutoGenBanner] = useState<string | null>(null);

useEffect(() => {
  if (!activePeriod || activeBas) return;
  // Only auto-generate for OPEN or LOCKED periods
  if (activePeriod.status !== 'OPEN' && activePeriod.status !== 'LOCKED') return;

  const sessionKey = `bas-autogen-${activePeriod.id}`;
  if (sessionStorage.getItem(sessionKey)) return;

  autoGenerate.mutateAsync({ periodId: activePeriod.id })
    .then(() => {
      setAutoGenBanner(activePeriod.id);
      sessionStorage.setItem(sessionKey, '1');
    })
    .catch(() => {}); // Silent fail — user can manually prepare
}, [activePeriod?.id, activeBas]);
```

**New hook:**

```typescript
// useBas.ts
export function useAutoGenerateBas(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { periodId: string }) => client.autoGenerateBas(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
      queryClient.invalidateQueries({ queryKey: ['nextActions'] });
    },
  });
}
```

### Section 2 — Dropdown Filtering

**Current behavior:** Shows all OPEN + LOCKED periods.

**New behavior:** Shows all OPEN + LOCKED periods, EXCLUDING those where the BAS has a terminal status.

**Filtering logic:**

```typescript
const actionablePeriods = useMemo(() => {
  const TERMINAL = ['PAID', 'FINALISED', 'CANCELLED', 'SUPERSEDED'];

  return periods
    .filter((p) => p.status === 'OPEN' || p.status === 'LOCKED')
    .filter((p) => {
      const bas = basReturns.find((b) => b.periodId === p.id);
      // Include if: no BAS, or BAS is in an actionable state
      return !bas || !TERMINAL.includes(bas.status);
    })
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime())
    .map((p) => {
      const bas = basReturns.find((b) => b.periodId === p.id);
      return { periodId: p.id, period: p, bas, label: formatPeriodLabel(p, bas) };
    });
}, [periods, basReturns]);
```

**UI label mapping:**

| Status | Dropdown Label | Color |
|--------|---------------|-------|
| *(no BAS)* | "No BAS" | gray |
| `GENERATED` | "Generated" | blue |
| `DRAFT` | "Draft" | amber |
| `NEEDS_REVIEW` | "Needs Review" | orange |
| `LODGED` | "Lodged" | purple |
| `PAID` | *(excluded)* | — |
| `FINALISED` | *(excluded)* | — |
| `CANCELLED` | *(excluded)* | — |
| `SUPERSEDED` | *(excluded)* | — |

**Plain-English mapping (GUIDED mode):**

| Status | GUIDED Mode Label |
|--------|-------------------|
| *(no BAS)* | "Not started" |
| `GENERATED` | "Just created" |
| `DRAFT` | "In progress" |
| `NEEDS_REVIEW` | "Ready to check" |
| `LODGED` | "Sent to ATO" |

**Fallback when no selectable periods exist:**

```
┌──────────────────────────────────────────────────┐
│ ✅  All BAS returns for current periods are       │
│     complete. Great work!                         │
│                                                    │
│     Next quarter starts: 01 Jul 2025              │
│     [View Completed BAS]    [View Evidence Packs]  │
└──────────────────────────────────────────────────┘
```

### Section 3 — Next Deadline Clarity

**Current:** Shows only a date from the nearest pending obligation.

**New format:**

```
┌────────────────────────────────────────┐
│  Next BAS Due                          │
│  Q3 FY2025 BAS (Jan – Mar)            │
│  Due: 28 Apr 2026                      │
│  Status: Draft — $12,340 payable       │
│  ⏱ 67 days remaining                   │
└────────────────────────────────────────┘
```

**Overdue format:**

```
┌────────────────────────────────────────┐
│  ⚠️ OVERDUE BAS                        │
│  Q2 FY2025 BAS (Oct – Dec)            │
│  Was due: 28 Feb 2026                  │
│  Status: Draft — NOT LODGED            │
│  🔴 8 days overdue                      │
│  Est. late lodgement penalty: $330      │
└────────────────────────────────────────┘
```

**Calculation algorithm:**

```typescript
function getNextBasDeadline(
  periods: Period[],
  basReturns: BasReturn[],
  statutoryDates: StatutoryDate[],
  orgFrequency: 'MONTHLY' | 'QUARTERLY' | 'ANNUAL',
): NextBasDeadline | null {
  const now = new Date();

  // 1. Find all BAS-related statutory dates from the active plugin
  const basDates = statutoryDates
    .filter((d) => d.id.startsWith('BAS_'))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // 2. For each deadline, find the matching period
  for (const deadline of basDates) {
    const deadlineDate = new Date(deadline.date);

    // Find the period this deadline corresponds to
    const matchingPeriod = periods.find((p) => {
      const periodEnd = new Date(p.endDate);
      // Deadline is after period end (lodgement window)
      return periodEnd < deadlineDate &&
             deadlineDate.getTime() - periodEnd.getTime() < 90 * 86400000;
    });

    if (!matchingPeriod) continue;

    // Check if BAS for this period is terminal
    const bas = basReturns.find((b) => b.periodId === matchingPeriod.id);
    if (bas && ['PAID', 'FINALISED'].includes(bas.status)) continue;

    // This is the next actionable deadline
    const daysUntil = Math.ceil(
      (deadlineDate.getTime() - now.getTime()) / 86400000
    );

    return {
      period: matchingPeriod,
      basReturn: bas || null,
      dueDate: deadline.date,
      dueDateLabel: deadline.name,
      daysRemaining: daysUntil,
      isOverdue: daysUntil < 0,
      daysOverdue: daysUntil < 0 ? Math.abs(daysUntil) : 0,
    };
  }

  return null; // All caught up
}
```

**Frequency support:**
- `QUARTERLY`: Match `BAS_Q1_DUE` through `BAS_Q4_DUE` from active plugin
- `MONTHLY`: Statutory dates use pattern `BAS_M{MM}_DUE`; due 21st of following month (ATO rule: 21 days after period end for monthly lodgers)
- `ANNUAL`: Single `BAS_ANNUAL_DUE` entry; due 28 Feb following FY end

**Conflict resolution (multiple obligations):**
If GST is monthly but PAYGW is quarterly, the next deadline is the **earliest** of all applicable deadlines. The panel shows the most urgent one, with a "View all deadlines" link to obligations page.

### Section 4 — Compliance Warning Panel

**Penalty calculation formulas:**

```typescript
interface PenaltyEstimate {
  // Failure to Lodge (FTL) penalty
  ftlPenaltyDollars: number;
  ftlPeriods28Day: number;       // How many 28-day periods overdue
  ftlMaxReached: boolean;        // Capped at 5 periods

  // General Interest Charge (GIC) on unpaid tax
  gicAccruedDollars: number;
  gicDailyRateBps: number;       // For display
  gicDaysAccrued: number;

  // Combined estimate
  totalEstimatedPenaltyDollars: number;

  // Metadata
  severity: 'green' | 'amber' | 'red';
  basedOnTaxPayableCents: number;
  calculatedAt: string;
}

function calculatePenaltyEstimate(
  daysOverdue: number,
  taxPayableCents: number,
  penaltyConfig: PenaltyConfig,
): PenaltyEstimate {
  // --- FTL (Failure to Lodge on Time) ---
  // 1 penalty unit per 28-day period or part thereof, max 5 periods
  // ATO: "small entity" base penalty = 1 unit; "medium" = 2; "large" = 5
  // We assume small entity (turnover < $10M)
  const ftlPeriods = Math.min(
    Math.ceil(Math.max(daysOverdue, 0) / 28),
    penaltyConfig.ftlMaxPeriods,
  );
  const ftlPenalty = ftlPeriods * penaltyConfig.ftlPenaltyUnitDollars;

  // --- GIC (General Interest Charge) ---
  // Compounded daily on unpaid tax debt
  // GIC = principal × (1 + dailyRate)^days - principal
  const principalDollars = taxPayableCents / 100;
  const dailyRate = penaltyConfig.gicDailyRate;
  const gicDays = Math.max(daysOverdue, 0);
  const gicAccrued = gicDays > 0
    ? principalDollars * (Math.pow(1 + dailyRate, gicDays) - 1)
    : 0;

  // --- Severity ---
  let severity: 'green' | 'amber' | 'red';
  if (daysOverdue <= 0) {
    severity = 'green';
  } else if (daysOverdue <= 14) {
    severity = 'amber';
  } else {
    severity = 'red';
  }

  return {
    ftlPenaltyDollars: ftlPenalty,
    ftlPeriods28Day: ftlPeriods,
    ftlMaxReached: ftlPeriods >= penaltyConfig.ftlMaxPeriods,
    gicAccruedDollars: Math.round(gicAccrued * 100) / 100,
    gicDailyRateBps: Math.round(dailyRate * 10000 * 100) / 100,
    gicDaysAccrued: gicDays,
    totalEstimatedPenaltyDollars: ftlPenalty + Math.round(gicAccrued * 100) / 100,
    severity,
    basedOnTaxPayableCents: taxPayableCents,
    calculatedAt: new Date().toISOString(),
  };
}
```

**Required inputs:**
- `daysOverdue`: from `getNextBasDeadline()` result
- `taxPayableCents`: from the BAS `totalPayableCents` field (or estimated from allocations if no BAS yet)
- `penaltyConfig`: from the active tax plugin (`au-2025.penaltyConfig`)

**UI severity states:**

| State | Condition | Color | Icon | Message Tone |
|-------|-----------|-------|------|-------------|
| `green` | On time, >14 days remaining | Green border | CheckCircle | "On track. Your BAS is due in X days." |
| `amber` | Due within 14 days, or 1-14 days overdue | Amber border | AlertTriangle | "Your BAS for [period] is due soon. Lodge by [date] to avoid penalties." |
| `red` | 15+ days overdue | Red border | XCircle | "Your [period] BAS is overdue. The ATO may apply a late lodgement penalty of $X per 28-day period plus interest of X% p.a. on unpaid amounts." |

**When panel appears:**
- Always visible on BAS Workflow page when a deadline exists
- Green state is compact (single line)
- Amber/Red expand to show penalty breakdown

**Wording (firm but professional):**

Green:
> Your Q2 FY2025 BAS is on track. Due 28 Feb 2026 — 42 days remaining.

Amber:
> Your Q2 FY2025 BAS is due in 8 days (28 Feb 2026). Lodge on time to avoid penalties. The ATO charges $330 per 28-day period for late lodgement.

Red:
> Your Q2 FY2025 BAS is 15 days overdue.
>
> **Estimated penalties if not resolved:**
> - Late lodgement penalty: $330 (1 × 28-day period)
> - Interest on $12,340 unpaid tax: $5.72 (15 days at 11.22% p.a.)
> - **Total estimated cost of delay: $335.72**
>
> These estimates are based on ATO-published rates. Actual penalties may vary.
> [Lodge Now]  [ATO Payment Plans ↗]

**GUIDED mode variant (plain English):**

Red:
> Your tax return for Oct–Dec 2024 is 15 days late.
>
> **What this could cost you:**
> - Late fee: $330 (the ATO charges this for every 28 days you're late)
> - Interest on your $12,340 tax bill: $5.72 so far (this grows daily)
> - **Running total: $335.72 in avoidable costs**
>
> The sooner you lodge, the less this costs.
> [Complete My BAS Now]  [Need help? ↗]

### Section 5 — Setup Wizard Enhancement

**New wizard step: "Tax Reporting Schedule" (inserted after Business Identity, before Connect)**

New step order (9 steps total):
1. Welcome
2. Business Identity (ABN/ACN)
3. **Tax Reporting Schedule** ← NEW
4. Connect Your Software
5. Automated Ingestion
6. PayTo Setup
7. Terms & Consent
8. Education
9. Ready

**Step 3 UI — Tax Reporting Schedule:**

```
┌─────────────────────────────────────────────────────────┐
│  Tax Reporting Schedule                                  │
│                                                          │
│  Tell us how often you report each tax type.             │
│  This determines your BAS deadlines and reminders.       │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │ GST (Goods & Services Tax)                      │    │
│  │ ○ Monthly    ● Quarterly    ○ Annual            │    │
│  │ ℹ️ Most businesses with <$20M turnover           │    │
│  │   report quarterly                               │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │ PAYG Withholding (tax from wages)               │    │
│  │ ○ Monthly    ● Quarterly                        │    │
│  │ ℹ️ Monthly if you withhold >$25,000/year         │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │ PAYG Instalments (your business tax)            │    │
│  │ ● Quarterly                                      │    │
│  │ ℹ️ The ATO determines your instalment schedule   │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │ Super Guarantee                                  │    │
│  │ ● Quarterly (fixed — due 28th after quarter)    │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  ┌─────────────────────────────────────────────────┐    │
│  │ Fringe Benefits Tax                              │    │
│  │ ● Annual    ○ Quarterly instalments              │    │
│  │ ℹ️ FBT year runs 1 Apr – 31 Mar                  │    │
│  └─────────────────────────────────────────────────┘    │
│                                                          │
│  [Back]                              [Continue →]        │
└─────────────────────────────────────────────────────────┘
```

**GUIDED mode variant (plain English labels):**

| Technical | GUIDED Label |
|-----------|-------------|
| GST | Goods & Services Tax |
| PAYG Withholding | Tax you take out of employee wages |
| PAYG Instalments | Tax instalments on your business income |
| Super Guarantee | Superannuation for your employees |
| FBT | Fringe Benefits Tax (e.g. company cars, entertainment) |

**Data model additions to `useUpdateOrgSettings`:**

```typescript
Pick<OrgSettings,
  | 'gstFrequency'
  | 'paygwFrequency'
  | 'paygiFrequency'
  | 'superFrequency'
  | 'fbtFrequency'
  | 'userExperienceMode'
  // ... existing fields ...
>
```

**Validation rules:**
- GST: `MONTHLY | QUARTERLY | ANNUAL` — default `QUARTERLY`
- PAYGW: `MONTHLY | QUARTERLY` — default `QUARTERLY`
- PAYGI: `QUARTERLY` (always; field shown read-only)
- Super: `QUARTERLY` (always; field shown read-only)
- FBT: `ANNUAL | QUARTERLY_INSTALMENT` — default `ANNUAL`

**Defaults logic:**
- If ABN lookup reveals turnover >$20M → default GST to `MONTHLY`
- If ABN lookup reveals >50 employees → default PAYGW to `MONTHLY`
- Otherwise → all quarterly/annual defaults

**Edit-later mapping:**
Settings page → "Tax Reporting" section → mirrors wizard step exactly. Same component, different wrapper.

### Section 6 — Full Demo Mode Spec

#### Demo Inputs Dataset

**Business Profile:**

```typescript
const DEMO_BUSINESS = {
  name: 'Coastline Café Pty Ltd',
  abn: '51824753556',
  acn: '624753556',
  entityType: 'Small Business',
  industry: 'Food & Beverage (ANZSIC 4511)',
  annualTurnover: 820000_00,     // $820,000
  gstRegistered: true,
  gstFrequency: 'QUARTERLY',
  paygwFrequency: 'QUARTERLY',
  employeeCount: 8,
  basAgent: null,                 // Self-lodging
};
```

**Connector Data — Bank Feed (16 sample transactions):**

| Date | Description | Amount | GST | Category |
|------|-------------|--------|-----|----------|
| 01/07/2024 | Daily sales POS | $2,340.00 | $212.73 | Revenue |
| 02/07/2024 | Daily sales POS | $1,890.00 | $171.82 | Revenue |
| 03/07/2024 | Supplier - Fresh Direct | -$1,450.00 | $131.82 | COGS |
| 05/07/2024 | Supplier - Beverage Co | -$680.00 | $61.82 | COGS |
| 07/07/2024 | Utilities - Energy AU | -$340.00 | $30.91 | Expenses |
| 10/07/2024 | Equipment lease | -$890.00 | $80.91 | Equipment |
| 14/07/2024 | Insurance premium | -$420.00 | $0.00 | Insurance (GST-free) |
| 15/07/2024 | Payroll run | -$12,400.00 | $0.00 | Wages |
| 15/07/2024 | PAYGW to ATO | -$3,720.00 | $0.00 | PAYGW |
| 15/07/2024 | Super to fund | -$1,488.00 | $0.00 | Super (12%) |
| 20/07/2024 | Daily sales POS | $3,120.00 | $283.64 | Revenue |
| 25/07/2024 | Repairs - Plumber | -$550.00 | $50.00 | Maintenance |
| 28/07/2024 | Coffee machine service | -$220.00 | $20.00 | Equipment |
| 30/07/2024 | Monthly rent | -$4,500.00 | $409.09 | Rent |
| 31/07/2024 | Payroll run | -$12,400.00 | $0.00 | Wages |
| 31/07/2024 | PAYGW to ATO | -$3,720.00 | $0.00 | PAYGW |

*(Dataset continues for Aug + Sep to complete the quarter — 48 transactions total)*

**Quarterly totals for Q1 FY2025 (Jul–Sep 2024):**

```typescript
const DEMO_Q1_TOTALS = {
  // GST
  g1TotalSalesCents: 22_350_000,    // $223,500 total sales
  label1AGSTOnSalesCents: 2_031_818, // $20,318.18 GST collected
  label1BGSTPurchasesCents: 985_455,  // $9,854.55 GST paid on purchases
  gstPayableCents: 1_046_363,        // $10,463.63 net GST

  // PAYGW
  w1TotalSalaryWagesCents: 74_400_000, // $744,000 gross wages (8 staff × ~$31k/qtr)
  w2AmountWithheldCents: 22_320_000,    // $223,200 PAYGW (30% avg rate)
  w4TotalPAYGWCents: 22_320_000,

  // Super
  superPayableCents: 8_928_000,       // $89,280 (12% of $744,000)

  // Total BAS payable
  totalPayableCents: 23_366_363,      // $233,663.63 (GST net + PAYGW)
};
```

**Payroll records (per fortnight, 8 employees):**

| Employee | Gross | PAYGW | Super | Net |
|----------|-------|-------|-------|-----|
| Sarah M (Manager) | $4,800 | $1,440 | $576 | $2,784 |
| James L (Head Chef) | $4,200 | $1,260 | $504 | $2,436 |
| Maria C (Barista) | $2,800 | $672 | $336 | $1,792 |
| Tom W (Barista) | $2,400 | $480 | $288 | $1,632 |
| Lisa K (Wait Staff) | $1,800 | $324 | $216 | $1,260 |
| David R (Wait Staff) | $1,800 | $324 | $216 | $1,260 |
| Amy S (Kitchen Hand) | $1,600 | $256 | $192 | $1,152 |
| Chris P (Casual) | $1,200 | $168 | $144 | $888 |

#### Demo Behavior Rules

**Simulated connector sync:**

```typescript
async triggerIngestSweep(): Promise<IngestSweepResult> {
  // Phase 1: Simulate connector sync (1.5s delay)
  await new Promise((r) => setTimeout(r, 1500));

  // Phase 2: Show progress messages
  this.emitProgress('Connecting to bank feed...');
  await new Promise((r) => setTimeout(r, 800));
  this.emitProgress('Importing 48 transactions...');
  await new Promise((r) => setTimeout(r, 1200));
  this.emitProgress('Running payroll reconciliation...');
  await new Promise((r) => setTimeout(r, 600));
  this.emitProgress('Calculating tax allocations...');
  await new Promise((r) => setTimeout(r, 400));

  // Phase 3: Return results
  return {
    status: 'SUCCESS',
    transactionsImported: 48,
    allocationsRun: true,
    anomaliesDetected: 1, // One flagged for review
    duration: 4500,
  };
}
```

**Demo anomaly:**
> "PAYGW withholding rate for Amy S appears low (16%) compared to her earning bracket (expected ~21%). This may indicate an incorrect tax scale selection."

**Demo reconciliation result:**
Status: `BALANCED` with 0.3% variance ($31.27 on $10,463.63 GST) — within threshold.

**Demo auto-calculation:**
BAS fields auto-populate from the quarterly totals above. User sees the numbers fill in with a brief animation.

**Full demo flow sequence:**

1. **Signup** → Create account for "Coastline Café Pty Ltd"
2. **Wizard Step 1** → Welcome (pre-fill org name)
3. **Wizard Step 2** → Enter ABN `51 824 753 556`
4. **Wizard Step 3** → Tax schedule: GST Quarterly, PAYGW Quarterly, Super Quarterly
5. **Wizard Step 4** → Connect "Demo Bank" + "Demo Payroll" (instant mock connect)
6. **Wizard Step 5** → Enable auto-ingest, weekly sweep, enable PAYGW + GST + Super
7. **Wizard Steps 6-9** → PayTo, Terms, Education, Ready
8. **Dashboard** → Shows 3 demo periods (Q1-Q3 FY2025), next deadline card
9. **BAS Workflow** → Select Q1 FY2025
10. **Step 1** → Click "Pull Data" → simulated sync (4.5s with progress)
11. **Step 2** → Ledger shows 48 transactions, allocations run
12. **Step 3** → Reconciliation shows BALANCED (0.3% variance)
13. **Step 4** → BAS auto-generated with pre-filled totals
14. **Step 5** → Lodge → Payment → Evidence pack generated
15. **All complete** → Dashboard shows "Q1 FY2025 — Finalised"

---

## Validation Logic

### BAS Field Validation (before lodgement)

```typescript
interface BasValidationResult {
  valid: boolean;
  errors: BasValidationError[];
  warnings: BasValidationWarning[];
}

function validateBasForLodgement(bas: BasReturn): BasValidationResult {
  const errors: BasValidationError[] = [];
  const warnings: BasValidationWarning[] = [];

  // Mandatory: GST reconciliation
  if (bas.label1AGSTOnSalesCents > 0 && bas.g1TotalSalesCents === 0) {
    errors.push({
      field: 'g1TotalSalesCents',
      message: 'Total sales (G1) cannot be zero when GST on sales (1A) is reported',
    });
  }

  // Mandatory: PAYGW cross-check
  if (bas.w4TotalPAYGWCents > 0 && bas.w1TotalSalaryWagesCents === 0) {
    errors.push({
      field: 'w1TotalSalaryWagesCents',
      message: 'Total wages (W1) cannot be zero when PAYGW (W4) is reported',
    });
  }

  // Warning: GST ratio check (GST should be ~10% of taxable sales)
  if (bas.g1TotalSalesCents > 0) {
    const expectedGST = Math.round(bas.g6TotalSalesSubjectCents * 0.1);
    const variance = Math.abs(bas.label1AGSTOnSalesCents - expectedGST);
    if (variance > expectedGST * 0.05) { // >5% variance
      warnings.push({
        field: 'label1AGSTOnSalesCents',
        message: `GST on sales (1A) differs from expected 10% of taxable sales by ${formatCurrency(variance)}`,
      });
    }
  }

  // Warning: PAYGW rate sanity check
  if (bas.w1TotalSalaryWagesCents > 0 && bas.w4TotalPAYGWCents > 0) {
    const rate = bas.w4TotalPAYGWCents / bas.w1TotalSalaryWagesCents;
    if (rate < 0.15 || rate > 0.50) {
      warnings.push({
        field: 'w4TotalPAYGWCents',
        message: `PAYGW rate (${(rate * 100).toFixed(1)}%) is outside typical range (15-50%)`,
      });
    }
  }

  // Warning: Total payable sanity
  if (bas.totalPayableCents < 0) {
    warnings.push({
      field: 'totalPayableCents',
      message: 'Total payable is negative (refund). Verify all credits are correct.',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
```

### Period-BAS Consistency Checks

```typescript
// Only one active (non-terminal) BAS per period
// Enforced in autoGenerateBas and prepareBas
function assertNoDuplicateBas(
  existingBas: BasReturn[],
  periodId: string,
): void {
  const active = existingBas.filter(
    (b) => b.periodId === periodId &&
    !['CANCELLED', 'SUPERSEDED', 'REJECTED'].includes(b.status)
  );
  if (active.length > 0) {
    throw new ConflictError(
      `An active BAS already exists for this period (${active[0].id})`
    );
  }
}
```

---

## Edge Cases

| # | Scenario | Handling |
|---|----------|---------|
| 1 | Two tabs open BAS Workflow simultaneously for same period | `Serializable` transaction isolation on auto-generate; second tab gets existing BAS |
| 2 | Period locked while BAS is in GENERATED state | Allow — GENERATED is valid for both OPEN and LOCKED periods |
| 3 | User tries to lodge BAS for OPEN (unlocked) period | Block — guard condition: period must be LOCKED before lodgement |
| 4 | BAS auto-generated but connector sync hasn't run yet | BAS created with zero values; banner says "Pull data to populate your BAS" |
| 5 | Multiple tax frequencies (monthly GST + quarterly PAYGW) | System creates monthly periods for GST and quarterly for PAYGW; BAS preparation aggregates monthly into quarterly if needed |
| 6 | ATO rejects a PAID BAS | Status → REJECTED; user can create new BAS (old one stays as reference); payment flagged for refund tracking |
| 7 | User changes GST frequency from quarterly to monthly mid-year | New periods created from change date; existing quarterly periods remain; warning shown |
| 8 | Demo mode auto-generate called repeatedly | Idempotent — `findFirst` returns existing BAS on second call |
| 9 | No penalty config in plugin (au-2021 may not have it) | Graceful degradation — penalty panel shows "Estimates unavailable for this period" |
| 10 | User in GUIDED mode wants to see field codes | Toggle available: "Show field codes (W1, G1, etc.)" — stores preference |
| 11 | BAS for future period (not yet started) | Block auto-generation — guard: `period.startDate <= now` |
| 12 | Negative BAS total (GST refund) | Valid state — no GIC applies; FTL still applies if not lodged on time |
| 13 | Period has no ledger entries but user generates BAS | Creates BAS with all-zero fields; warning: "No data imported for this period" |

---

## Implementation Plan (Phased)

### Phase 1 — State Machine + Auto-Generate (3 files)

**Priority: P0 — Foundation for everything else**

1. Add migration for new `BasReturn` fields + Organisation frequency fields
2. Update `BasService` with new status transitions and `autoGenerateBas()`
3. Add `POST /v1/bas/auto-generate` route
4. Update `BasReturnSchema` in shared contracts to include new statuses
5. Add `useAutoGenerateBas` hook
6. Update `DemoApiClient.autoGenerateBas()` mock

### Phase 2 — Dropdown Filtering + Next Deadline (2 files)

**Priority: P0 — User-facing improvements**

1. Update `BasWorkflowPage.tsx` dropdown filter to exclude terminal statuses
2. Add `getNextBasDeadline()` utility function
3. Replace "Next deadline" section with explicit BAS identification panel
4. Add "all caught up" fallback when no actionable periods

### Phase 3 — Compliance Warning Panel (2 files)

**Priority: P1 — High value, leverages existing plugin data**

1. Add `calculatePenaltyEstimate()` utility (client-side — uses plugin data already available)
2. Add `ComplianceWarningPanel` component to BAS Workflow page
3. Add `GET /v1/bas/penalty-estimate/:periodId` API route (for non-demo mode)
4. Wire severity states to UI (green/amber/red)

### Phase 4 — Wizard Tax Schedule Step (3 files)

**Priority: P1 — Improves onboarding**

1. Add Tax Reporting Schedule step to `StartupWizard.tsx`
2. Update `handleComplete()` to save frequency fields
3. Add frequency fields to `useUpdateOrgSettings` Pick type
4. Add same controls to Settings page
5. Update wizard tests

### Phase 5 — UX Mode (GUIDED vs PROFESSIONAL) (4 files)

**Priority: P2 — Addresses VC UX concern**

1. Add `userExperienceMode` field to org settings
2. Add mode selector to wizard Welcome step ("I'm a business owner" / "I'm a BAS agent")
3. Create `usePlainEnglish()` hook that maps technical labels to GUIDED-mode labels
4. Apply to BAS Workflow page, dropdown labels, compliance panel, dashboard

### Phase 6 — Demo Flow Enhancement (2 files)

**Priority: P2 — Demo credibility**

1. Add simulated sync delay to demo `triggerIngestSweep()`
2. Add Coastline Café dataset to `demoData.ts`
3. Update demo BAS preparation to use realistic quarterly totals
4. Add demo anomaly detection result
5. Update demo flow to support full signup → completion path

### Phase 7 — Workflow Live Updates (1 file)

**Priority: P2 — Polish**

1. Add `onSuccess` callbacks to mutation hooks that re-derive step statuses
2. Use React Query `refetchInterval` for active workflow page (poll every 30s)
3. Add optimistic updates for step completion (instant green tick, rollback on error)
4. Add "Return to Workflow" button on sub-pages (Ledger, Allocations, Reconciliation, BAS)

---

## UX Simplification Matrix

Based on VC evaluation feedback: *"The product surfaces accounting jargon to users who think in plain English."*

The `userExperienceMode` field (`GUIDED` vs `PROFESSIONAL`) controls label rendering:

| Context | PROFESSIONAL | GUIDED |
|---------|-------------|--------|
| Page title | "BAS Workflow" | "Tax Return Workflow" |
| Step 1 | "Connect & Ingest Data" | "Connect Your Software" |
| Step 2 | "Review & Allocate" | "Check Your Numbers" |
| Step 3 | "Reconcile" | "Verify Everything Matches" |
| Step 4 | "Prepare BAS" | "Build Your Tax Return" |
| Step 5 | "Lodge & Pay" | "Submit & Pay" |
| PAYGW | "PAYGW" | "Tax from wages" |
| GST | "GST" | "Goods & Services Tax" |
| PAYGI | "PAYG Instalments" | "Business tax instalments" |
| Super | "Super Guarantee" | "Employee super" |
| FBT | "FBT" | "Fringe Benefits Tax" |
| Field codes | "W1", "G1" visible | Hidden by default (toggle available) |
| Sidebar items | All 20+ visible | Collapsed to 8 essentials |
| Period type | "QUARTERLY" | "Every 3 months" |
| Ledger entries | Full detail | Simplified summaries |
| BAS status "GENERATED" | "Generated" | "Just created" |
| BAS status "NEEDS_REVIEW" | "Needs Review" | "Ready to check" |
| BAS status "LODGED" | "Lodged" | "Sent to ATO" |
| Error messages | Technical with field refs | Plain English with guidance |

**Sidebar in GUIDED mode (8 items):**
1. Dashboard
2. Tax Returns (BAS Workflow)
3. Transactions (Ledger)
4. Connections (Integrations)
5. Payments (Trust + PayTo)
6. Evidence
7. Learn
8. Settings

**vs PROFESSIONAL mode (current 20+ items):**
Full sidebar unchanged.

---

## Multi-Agent Testing Strategy

To simulate multiple concurrent users and build platform credibility:

### Mock Agent Profiles

Create 6 diverse user agents that represent the Australian SME spectrum:

| # | Business | ABN | Industry | Turnover | Staff | GST | PAYGW | Complexity |
|---|----------|-----|----------|----------|-------|-----|-------|------------|
| 1 | Coastline Café Pty Ltd | 51824753556 | Hospitality | $820K | 8 | Q | Q | Medium |
| 2 | BlueWave Digital | 98765432109 | IT Services | $1.2M | 3 | Q | Q | Low |
| 3 | Outback Earthworks | 34567890123 | Construction | $3.5M | 22 | M | M | High |
| 4 | Green Valley Organics | 67890123456 | Agriculture | $480K | 2 | Q | Q | Low (FTC) |
| 5 | Metro Property Group | 23456789012 | Real Estate | $6.8M | 15 | M | Q | High (input-taxed) |
| 6 | Premier Auto Imports | 89012345678 | Motor Trade | $12M | 8 | M | M | High (LCT) |

### Implementation Approach

```typescript
// scripts/simulate-agents.ts
// Runs against real API (not demo mode) with test database

interface AgentProfile {
  business: DemoBusinessConfig;
  activityPattern: ActivityPattern; // realistic timing
  basQuarters: number;             // how many quarters to simulate
  anomalies: AnomalyInjection[];   // intentional data quality issues
}

async function simulateAgent(profile: AgentProfile) {
  // 1. Signup
  const auth = await api.signup(profile.business);

  // 2. Complete wizard with profile-specific settings
  await api.updateOrgSettings({
    abn: profile.business.abn,
    gstFrequency: profile.business.gstFrequency,
    enabledTaxTypes: profile.business.taxTypes,
    wizardCompletedAt: new Date().toISOString(),
  });

  // 3. Connect mock integrations
  await api.createIntegration({ type: 'demo-bank', ...});

  // 4. For each quarter: ingest → allocate → reconcile → prepare → lodge
  for (let q = 0; q < profile.basQuarters; q++) {
    await simulateQuarter(auth, profile, q);
    // Realistic delay between quarters
    await delay(profile.activityPattern.interQuarterDelay);
  }
}
```

### Running the Simulation

```bash
# Create 6 agents, each completing 3 quarters of BAS
node scripts/simulate-agents.ts --agents=6 --quarters=3 --delay=realistic

# Output:
# Agent 1 (Coastline Café): 3 quarters complete, $70K tax managed
# Agent 2 (BlueWave Digital): 3 quarters complete, $45K tax managed
# ...
# Total: 18 BAS returns, $350K tax obligations managed, 0 errors
```

This gives you real database records for investor demos: "18 BAS returns processed across 6 businesses managing $350K in tax obligations."

---

## Appendix: ATO DSP Registration Timing

**When to approach the ATO for DSP (Digital Service Provider) registration:**

The ATO DSP framework has three tiers:

| Tier | Requirement | When Ready |
|------|-------------|-----------|
| **Operational Framework (OF)** | Basic compliance — privacy, security, data handling | Now — this is documentation-only |
| **SBR-enabled software** | Standard Business Reporting — electronic lodgement | After: working Xero integration + 30 real BAS prepared |
| **Whitelisted DSP** | Full trust — direct ATO integration | After: 12+ months of SBR operation, security audit |

**Recommended approach timeline:**

1. **Now**: Register for ATO Developer Portal access (free, immediate)
2. **Month 1-2**: Submit Operational Framework self-assessment
3. **Month 3-6**: Apply for SBR2 conformance testing environment
4. **Month 6-9**: Complete SBR2 conformance testing (requires real message exchange)
5. **Month 9-12**: Apply for production SBR2 access

**Minimum viable state for ATO engagement:**
- Working production deployment (not demo mode)
- Professional indemnity insurance obtained
- Privacy policy and terms of service reviewed by lawyer
- At least 1 real BAS prepared by a registered BAS agent using the platform
- Data hosting in Australia (AWS Sydney ap-southeast-2)

The ATO Developer Relations team is generally receptive to new entrants. The key phrase is: *"We are building a compliance overlay for existing accounting software, not a replacement."* This positions you as additive to the ecosystem, not competitive with existing DSPs.
