# ClearCompliance APGMS - Gap Remediation Prototype Plan

**Version**: 1.0

**Date**: 2026-02-05

---

## Executive Summary

This plan addresses the gaps identified in the comprehensive audit. The Phase 1 Compliance Core is **IMPLEMENTED** (87.5%), but UX-Compliance is **PARTIAL** (35%). This plan prioritizes closing UX gaps to achieve production readiness.

---

## Phase 1A: UX-Compliance Foundation (Sprint 1-2)

### Objective
Implement core UX compliance controls: Context Bar, Read-Only Mode, Irreversible Action Guardrails.

### Deliverables

#### 1.1 Context Bar Component (UX-C1)

**File**: `apps/webapp/src/components/layout/ContextBar.tsx`

```typescript
interface ContextBarProps {
  tenant: Tenant;
  organisation: Organisation;
  period: Period | null;
  onPeriodChange: (periodId: string) => void;
}

export function ContextBar({ tenant, organisation, period, onPeriodChange }: ContextBarProps) {
  return (
    <div className="fixed top-0 left-0 right-0 h-10 bg-slate-800 text-white flex items-center px-4 z-50">
      <span className="font-medium">{tenant.name}</span>
      <ChevronRight className="h-4 w-4 mx-2 opacity-50" />
      <span>{organisation.name}</span>
      <ChevronRight className="h-4 w-4 mx-2 opacity-50" />
      <PeriodSelector
        value={period?.id}
        onChange={onPeriodChange}
        displayFormat={(p) => `${p.periodType} ${formatDate(p.startDate)} (${p.status})`}
      />
    </div>
  );
}
```

**Integration**: Modify `Layout.tsx` to include ContextBar and add padding to main content.

#### 1.2 Read-Only Mode (UX-C8)

**File**: `apps/webapp/src/contexts/AuthContext.tsx`

```typescript
interface AuthContextValue {
  user: User;
  isReadOnly: boolean;
  canPerform: (action: Action) => boolean;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isReadOnly = user.role === 'REGULATOR_READONLY';

  return (
    <AuthContext.Provider value={{ user, isReadOnly, canPerform }}>
      {isReadOnly && <ReadOnlyBanner />}
      {children}
    </AuthContext.Provider>
  );
}
```

**File**: `apps/webapp/src/components/shared/ReadOnlyBanner.tsx`

```typescript
export function ReadOnlyBanner() {
  return (
    <div className="bg-amber-100 border-b border-amber-300 text-amber-800 px-4 py-2 text-sm">
      <AlertTriangle className="h-4 w-4 inline mr-2" />
      You are viewing in read-only mode. Modification actions are disabled.
    </div>
  );
}
```

#### 1.3 Irreversible Action Modal (UX-C3)

**File**: `apps/webapp/src/components/shared/IrreversibleActionModal.tsx`

```typescript
interface IrreversibleActionModalProps {
  title: string;
  scope: {
    periodId: string;
    entriesCount: number;
    accountsCount: number;
  };
  deltaPreview?: React.ReactNode;
  warning: string;
  confirmLabel: string;
  onConfirm: () => Promise<{ auditEventId: string }>;
  onCancel: () => void;
}

export function IrreversibleActionModal(props: IrreversibleActionModalProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [auditEventLink, setAuditEventLink] = useState<string | null>(null);

  const handleConfirm = async () => {
    const result = await props.onConfirm();
    setAuditEventLink(`/audit/${result.auditEventId}`);
  };

  return (
    <Modal>
      <ModalHeader>{props.title}</ModalHeader>
      <ModalBody>
        <div className="space-y-4">
          <ScopeDisplay scope={props.scope} />
          {props.deltaPreview && <DeltaPreview>{props.deltaPreview}</DeltaPreview>}
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-red-600 inline mr-2" />
            <span className="text-red-800">{props.warning}</span>
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        {auditEventLink ? (
          <Link to={auditEventLink}>View Audit Record</Link>
        ) : (
          <>
            <Button variant="outline" onClick={props.onCancel}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirm}>
              {props.confirmLabel}
            </Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
```

### Acceptance Criteria

- [ ] Context bar visible on all pages
- [ ] Period selection persists across navigation
- [ ] Read-only banner shown for REGULATOR_READONLY users
- [ ] All mutation buttons disabled in read-only mode
- [ ] Lock period shows confirmation modal with scope and warning
- [ ] Post-action shows link to audit event

---

## Phase 1B: Help System & Alerts (Sprint 3-4)

### Objective
Implement contextual help (UX-C4) and explainable alerts (UX-C5).

### Deliverables

#### 2.1 Help Panel System (UX-C4)

**File**: `apps/webapp/src/components/shared/HelpPanel.tsx`

```typescript
interface HelpPanelProps {
  pageId: string;
}

const HELP_CONTENT: Record<string, HelpContent> = {
  periods: {
    purpose: "Manage accounting periods for tax compliance...",
    requiredInputs: [
      { field: "Period Type", description: "QUARTERLY or MONTHLY" },
      { field: "Start Date", description: "First day of the period" },
      { field: "End Date", description: "Last day of the period" }
    ],
    definitions: {
      "OPEN": "Period accepts new ledger entries",
      "LOCKED": "Period is sealed with immutable snapshot",
      "Snapshot": "Cryptographic record of period state"
    },
    commonMistakes: [
      "Locking before reconciliation is complete",
      "Force-locking with under-allocated tax accounts"
    ],
    acceptanceConditions: "Period is ready to lock when all tax accounts are within 1% variance"
  },
  // ... other pages
};

export function HelpPanel({ pageId }: HelpPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const content = HELP_CONTENT[pageId];

  return (
    <>
      <Button variant="ghost" onClick={() => setIsOpen(true)}>
        <HelpCircle className="h-5 w-5" />
      </Button>
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Help: {content.title}</SheetTitle>
          </SheetHeader>
          <div className="space-y-6 mt-4">
            <HelpSection title="Purpose">{content.purpose}</HelpSection>
            <HelpSection title="Required Inputs">
              <ul>{content.requiredInputs.map(i => <li key={i.field}>{i.field}: {i.description}</li>)}</ul>
            </HelpSection>
            <HelpSection title="Definitions">
              <dl>{Object.entries(content.definitions).map(([term, def]) => (
                <Fragment key={term}><dt className="font-medium">{term}</dt><dd>{def}</dd></Fragment>
              ))}</dl>
            </HelpSection>
            <HelpSection title="Common Mistakes">
              <ul>{content.commonMistakes.map(m => <li key={m}>{m}</li>)}</ul>
            </HelpSection>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
```

#### 2.2 Explainable Alert Component (UX-C5)

**File**: `apps/webapp/src/components/shared/ComplianceAlert.tsx`

```typescript
interface ComplianceAlertProps {
  rule: {
    id: string;
    name: string;
    description: string;
  };
  severity: 'info' | 'warning' | 'error' | 'critical';
  evidence: {
    expected: string;
    actual: string;
    variance: string;
    threshold: string;
  };
  remediation: string;
  onAcknowledge?: (reason: string) => Promise<void>;
}

export function ComplianceAlert(props: ComplianceAlertProps) {
  const [showAck, setShowAck] = useState(false);
  const [reason, setReason] = useState('');

  return (
    <div className={cn("rounded-lg border p-4", severityStyles[props.severity])}>
      <div className="flex items-start gap-3">
        <AlertIcon severity={props.severity} />
        <div className="flex-1 space-y-3">
          <div>
            <p className="font-medium">{props.rule.name}</p>
            <p className="text-sm text-muted-foreground">{props.rule.id}</p>
          </div>

          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>Expected: <span className="font-mono">{props.evidence.expected}</span></div>
            <div>Actual: <span className="font-mono">{props.evidence.actual}</span></div>
            <div>Variance: <span className="font-mono">{props.evidence.variance}</span></div>
            <div>Threshold: <span className="font-mono">{props.evidence.threshold}</span></div>
          </div>

          <div className="bg-white/50 rounded p-2">
            <p className="text-sm font-medium">Remediation</p>
            <p className="text-sm">{props.remediation}</p>
          </div>

          {props.onAcknowledge && !showAck && (
            <Button size="sm" variant="outline" onClick={() => setShowAck(true)}>
              Acknowledge
            </Button>
          )}

          {showAck && (
            <div className="space-y-2">
              <Textarea
                placeholder="Enter acknowledgement reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <Button size="sm" onClick={() => props.onAcknowledge?.(reason)}>
                Submit Acknowledgement
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

### Acceptance Criteria

- [ ] Help icon visible on all compliance pages
- [ ] Help panel contains all required sections
- [ ] Glossary terms show tooltips on hover
- [ ] Alerts show rule, evidence, and remediation
- [ ] Alert acknowledgement recorded in audit log

---

## Phase 1C: Search & Navigation (Sprint 5-6)

### Objective
Implement global search (UX-C7) and next-action routing (UX-C6).

### Deliverables

#### 3.1 Global Search Backend

**File**: `apps/api-gateway/src/routes/search.ts`

```typescript
app.get('/search', async (request, reply) => {
  const { q, types, limit = 20 } = request.query;
  const { organisationId } = request.auth;

  const results: SearchResult[] = [];

  if (!types || types.includes('Period')) {
    const periods = await prisma.period.findMany({
      where: {
        organisationId,
        OR: [
          { id: { contains: q } },
          { periodType: { contains: q } }
        ]
      },
      take: limit
    });
    results.push(...periods.map(p => ({ type: 'Period', id: p.id, title: `${p.periodType} ${p.startDate}`, ...p })));
  }

  // Similar for LedgerEntry, EvidencePack, AuditLog, Alert

  return { results };
});
```

#### 3.2 Global Search Component

**File**: `apps/webapp/src/components/layout/GlobalSearch.tsx`

```typescript
export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const debouncedSearch = useDebouncedCallback(async (q: string) => {
    if (q.length < 2) return;
    const response = await searchApi.search(q);
    setResults(response.results);
  }, 300);

  const handleSelect = (result: SearchResult) => {
    const paths: Record<string, (r: SearchResult) => string> = {
      Period: (r) => `/periods/${r.id}`,
      LedgerEntry: (r) => `/ledger?entryId=${r.id}`,
      EvidencePack: (r) => `/evidence?periodId=${r.periodId}`,
      AuditLog: (r) => `/audit?id=${r.id}`
    };
    navigate(paths[result.type](result));
    setIsOpen(false);
  };

  return (
    <Command>
      <CommandInput
        placeholder="Search periods, entries, evidence..."
        value={query}
        onValueChange={(v) => { setQuery(v); debouncedSearch(v); }}
      />
      <CommandList>
        {results.map(r => (
          <CommandItem key={`${r.type}-${r.id}`} onSelect={() => handleSelect(r)}>
            <TypeIcon type={r.type} />
            <span>{r.title}</span>
            <Badge variant="outline">{r.type}</Badge>
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  );
}
```

#### 3.3 Next Action Widget

**File**: `apps/webapp/src/components/dashboard/NextActionsWidget.tsx`

```typescript
export function NextActionsWidget() {
  const { data: actions } = useNextActions();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5" />
          Next Actions
        </CardTitle>
      </CardHeader>
      <CardContent>
        {actions?.map(action => (
          <NextActionItem
            key={action.id}
            priority={action.priority}
            title={action.title}
            description={action.description}
            onClick={() => navigate(action.targetPath)}
          />
        ))}
      </CardContent>
    </Card>
  );
}
```

**File**: `apps/api-gateway/src/routes/actions.ts`

```typescript
app.get('/next-actions', async (request, reply) => {
  const { organisationId } = request.auth;
  const actions: NextAction[] = [];

  // Check for open periods with reconciliation issues
  const openPeriods = await prisma.period.findMany({
    where: { organisationId, status: 'OPEN' }
  });

  for (const period of openPeriods) {
    const reconciliation = await reconciliationService.reconcilePeriod(organisationId, period.id);
    if (!reconciliation.canLock) {
      actions.push({
        id: `reconcile-${period.id}`,
        priority: 'high',
        title: `Resolve ${period.periodType} ${formatDate(period.startDate)} reconciliation`,
        description: reconciliation.lockBlockReason,
        targetPath: `/periods/${period.id}`
      });
    }
  }

  // Check for locked periods without evidence packs
  // ... similar logic

  return { actions: actions.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]) };
});
```

### Acceptance Criteria

- [ ] Global search bar in navbar
- [ ] Search returns results for all indexed types
- [ ] Search results link to correct pages
- [ ] Next Actions widget on dashboard
- [ ] Actions prioritized by urgency
- [ ] One-click navigation to required action

---

## Phase 1D: FSM Visibility (Sprint 7)

### Objective
Implement finite state machine visibility (UX-C2).

### Deliverables

#### 4.1 State Machine Component

**File**: `apps/webapp/src/components/period/PeriodStateMachine.tsx`

```typescript
interface PeriodStateMachineProps {
  currentState: 'OPEN' | 'LOCKED';
  blockers: ReconciliationVariance[];
  canTransitionTo: Array<{ state: string; blocked: boolean; reason?: string }>;
}

export function PeriodStateMachine({ currentState, blockers, canTransitionTo }: PeriodStateMachineProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Period State</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-8">
          <StateNode state="OPEN" isCurrent={currentState === 'OPEN'} />
          <Arrow />
          <StateNode state="LOCKED" isCurrent={currentState === 'LOCKED'} />
        </div>

        {blockers.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="font-medium text-red-600">Blocking Conditions:</p>
            <ul className="list-disc list-inside text-sm">
              {blockers.map(b => (
                <li key={b.taxType}>{b.taxType} under-allocated by {formatCurrency(Math.abs(b.varianceCents))}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-4">
          <p className="font-medium">Valid Transitions:</p>
          <div className="flex gap-2 mt-2">
            {canTransitionTo.map(t => (
              <Badge key={t.state} variant={t.blocked ? 'outline' : 'default'}>
                {t.state} {t.blocked && `(${t.reason})`}
              </Badge>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
```

### Acceptance Criteria

- [ ] State machine panel on Period Detail page
- [ ] Current state highlighted
- [ ] Blocking conditions listed
- [ ] Valid transitions shown with blocked status

---

## Testing Plan

### Unit Tests

| Component | Test File | Coverage Target |
|-----------|-----------|-----------------|
| ContextBar | ContextBar.test.tsx | 90% |
| ReadOnlyBanner | ReadOnlyBanner.test.tsx | 100% |
| IrreversibleActionModal | IrreversibleActionModal.test.tsx | 90% |
| HelpPanel | HelpPanel.test.tsx | 85% |
| ComplianceAlert | ComplianceAlert.test.tsx | 90% |
| GlobalSearch | GlobalSearch.test.tsx | 85% |
| NextActionsWidget | NextActionsWidget.test.tsx | 85% |
| PeriodStateMachine | PeriodStateMachine.test.tsx | 90% |

### E2E Tests

| Feature | Test File | Priority |
|---------|-----------|----------|
| Context persistence | context.spec.ts | P1 |
| Read-only mode | read-only.spec.ts | P1 |
| Lock period flow | lock-period.spec.ts | P1 |
| Help panel | help.spec.ts | P2 |
| Global search | search.spec.ts | P1 |
| Next actions | next-actions.spec.ts | P2 |

---

## Rollout Plan

### Sprint 1-2: Foundation
- Context Bar
- Read-Only Mode
- Irreversible Action Modal

### Sprint 3-4: Help & Alerts
- Help Panel System
- Explainable Alerts
- Alert Acknowledgement

### Sprint 5-6: Search & Navigation
- Global Search Backend
- Global Search UI
- Next Actions Widget

### Sprint 7: FSM Visibility
- State Machine Component
- Integration with Period Detail

### Sprint 8: Polish & Testing
- E2E test coverage
- Performance optimization
- Documentation updates

---

## Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| UX-Compliance Score | 35% | 90% |
| Help Coverage | 10% | 100% |
| Search Availability | 0% | 100% |
| Read-Only Enforcement | 50% | 100% |

---

*Gap Remediation Prototype Plan - ClearCompliance APGMS*
