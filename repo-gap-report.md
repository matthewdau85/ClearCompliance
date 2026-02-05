# ClearCompliance APGMS - Comprehensive Audit Report

**Auditor Mode**: Principal Software Architect, Security Engineer, SRE, Compliance Controls Designer, Codebase Auditor, Gap-Analysis Engine, UX-Compliance Auditor

**Audit Date**: 2026-02-05

**Repository**: ClearCompliance APGMS

**Branch**: dev (clean)

---

## PHASE 0: PROMPT & METHODOLOGY EVALUATION

### Prompt Structure Analysis

| Aspect | Assessment | Issue/Recommendation |
|--------|------------|---------------------|
| Ordering | ADEQUATE | Correct sequence: Phase 0 → Invariants → Phase 1 → Pillars |
| Grouping | ADEQUATE | Logical domain groupings |
| Framing | MINOR ISSUE | "Preventive compliance control plane" vs "budgeting application" distinction clear |
| Evaluation Workflow | ADEQUATE | Evidence-based verification appropriate |
| Domain Boundaries | ADEQUATE | Well-defined entity list |

### Identified Issues

1. **Missing: Explicit Plugin Version Selection in Evidence Pack**
   - Evidence packs reference `pluginId: 'au-2024'` but do not capture plugin version/checksum
   - Recommendation: Add `pluginVersion` and `pluginChecksum` to evidence manifest

2. **Implied Assumption: Single Plugin Per Calculation**
   - Tax calculations assume single plugin context
   - Recommendation: Make explicit in glossary that plugin is period-bound

3. **Redundancy: "Deterministic" appears in multiple sections**
   - Determinism surfaces, non-negotiable properties, and Phase 1 overlap
   - Recommendation: Consolidate into single authoritative determinism section

4. **Missing: Explicit Tenant Isolation Verification Method**
   - Prompt requires tenant isolation but does not specify verification approach
   - Recommendation: Add row-level security or middleware-based isolation as acceptable patterns

### Repository Structure vs Domain Boundaries

| Domain Entity | Repository Location | Alignment |
|--------------|---------------------|-----------|
| Tenant | `Organisation` in schema.prisma | ALIGNED |
| Period | `Period` in schema.prisma | ALIGNED |
| Snapshot | `PeriodSnapshot` in schema.prisma | ALIGNED |
| LedgerEntry | `LedgerEntry` in schema.prisma | ALIGNED |
| Obligation | `allocationService.ts` (calculated) | PARTIAL - No persistent entity |
| Allocation | `allocationService.ts` (calculated) | PARTIAL - No persistent entity |
| EvidencePack | `evidenceService.ts` (generated) | ALIGNED |
| Plugin | `packages/plugins/` | ALIGNED |
| ConnectorEvent | `ConnectorSyncLog` in schema.prisma | ALIGNED |

**Phase 0 Verdict**: PASS with minor observations

---

## ARCHITECTURE INVARIANTS VERIFICATION

### Hard Invariant Gate

| Invariant | Status | Evidence |
|-----------|--------|----------|
| **Period Sealing** | IMPLEMENTED | `periodService.ts:62-83` - `lockPeriod()` creates snapshot, sets LOCKED status |
| **Append-Only Ledger** | IMPLEMENTED | `ledgerService.ts:123-134` - Entries created via `ledgerEntry.create()`, no update/delete exposed |
| **Deterministic Calculation & Hashing** | IMPLEMENTED | `canonicalJson.ts` - Sorted keys, no whitespace; `sha256()` - Consistent hex output |
| **Evidence Pack Generation & Verification** | IMPLEMENTED | `evidenceService.ts:24-198`, `verifier.ts:43-83` |

**HARD INVARIANT GATE: PASS**

### Non-Negotiable Properties

| Property | Status | Evidence |
|----------|--------|----------|
| Deterministic outputs | IMPLEMENTED | `canonicalJson.test.ts:91-104` - Same input produces same output |
| Tenant isolation | IMPLEMENTED | `middleware/auth.ts` + `tenantContext.ts` - organisationId enforced on all queries |
| Append-only history | IMPLEMENTED | No DELETE/UPDATE on LedgerEntry exposed; audit log is append-only |
| Evidence pack first-class | IMPLEMENTED | Dedicated service, routes, types, verifier, CLI |
| No hard-coded rates | IMPLEMENTED | `packages/plugins/au-2024/` - Tax tables as data |
| No silent mutation | IMPLEMENTED | Audit events emitted on all mutations |

---

## PHASE 1: COMPLIANCE CORE VERTICAL SLICE

### Feature Inventory

| Feature | Status | Evidence Level | File(s) |
|---------|--------|----------------|---------|
| Period creation | IMPLEMENTED | Level 2 | `periodService.ts`, `periodService.test.ts` |
| Period locking with snapshot | IMPLEMENTED | Level 3 | `periodService.ts:62-83`, tests verify determinism |
| Period reopening with version increment | IMPLEMENTED | Level 2 | `periodService.ts:85-103`, `periodService.test.ts:199-282` |
| Ledger entry posting | IMPLEMENTED | Level 3 | `ledgerService.ts:37-149`, tests + idempotency |
| Designated tax account rules | IMPLEMENTED | Level 2 | `allocationService.ts:377-403` |
| One-way tax account enforcement | IMPLEMENTED | Level 2 | Only BAS_PAYMENT can withdraw |
| Balance recomputation | IMPLEMENTED | Level 2 | `ledgerService.ts:162-181` - deterministic ordering |
| Tax calculation | IMPLEMENTED | Level 3 | `taxCalculationService.ts`, `paygwCalculator.test.ts` |
| Allocation calculation | IMPLEMENTED | Level 2 | `allocationService.ts:112-264` |
| Reconciliation | IMPLEMENTED | Level 2 | `reconciliationService.ts:116-219` |
| Evidence pack generation | IMPLEMENTED | Level 3 | `evidenceService.ts`, `verifier.test.ts` |
| Evidence pack verification | IMPLEMENTED | Level 3 | `verifier.ts`, comprehensive tests |
| Audit log with hash chaining | IMPLEMENTED | Level 3 | `auditLogService.ts`, `auditLogService.test.ts` |
| Audit chain verification | IMPLEMENTED | Level 2 | `auditLogService.ts:128-194` |
| Idempotency | IMPLEMENTED | Level 3 | `idempotencyService.ts`, `idempotencyService.test.ts` |
| RBAC | IMPLEMENTED | Level 2 | `rbac/capabilities.ts`, `authorize.ts` |
| Regulator tokens | IMPLEMENTED | Level 2 | `regulatorTokenService.ts`, tests |
| Connector integrations | IMPLEMENTED | Level 2 | `connectorIntegrationService.ts`, multiple connectors |
| Credential encryption | IMPLEMENTED | Level 3 | `encryption.ts`, `encryption.test.ts` - AES-256-GCM |

---

## PILLAR SCORES

### Compliance Core Pillars

| Pillar | Score | Status |
|--------|-------|--------|
| **P1: Period Lifecycle** | 95% | IMPLEMENTED - Full OPEN→LOCKED→OPEN cycle with versioning |
| **P2: Immutable Snapshots** | 90% | IMPLEMENTED - Hash-based, canonical JSON, stored with period |
| **P3: Append-Only Ledger** | 95% | IMPLEMENTED - No mutations, idempotency, locked period check |
| **P4: Tax Calculations** | 85% | IMPLEMENTED - Plugin-based, deterministic, but FBT/PAYGI limited |
| **P5: Allocations** | 80% | IMPLEMENTED - Calculation and execution, one-way rules |
| **P6: Reconciliation** | 80% | IMPLEMENTED - Variance calculation, threshold-based gating |
| **P7: Evidence Packs** | 90% | IMPLEMENTED - Generation, verification, CLI tool |
| **P8: Audit Trail** | 90% | IMPLEMENTED - Hash-chained, verifiable, request correlation |
| **P9: Tenant Isolation** | 85% | IMPLEMENTED - Middleware + query scoping |
| **P10: Security** | 85% | IMPLEMENTED - Encryption, rate limiting, security headers |

**Overall Phase 1 Score: 87.5%**

---

## UX-COMPLIANCE AUDIT

### UX-C1: Context Lock Control

**Status**: PARTIAL

**Evidence**:
- `Layout.tsx` does not display Tenant/Organisation/Period context
- `Dashboard.tsx` shows period status but no persistent context indicator
- `PeriodDetailPage.tsx` shows period context but not tenant/organisation

**Gap**: No global context bar showing Tenant + Organisation + Active Period

### UX-C2: Finite State Machine Visibility

**Status**: PARTIAL

**Evidence**:
- `PeriodDetailPage.tsx:135-137` displays status badge and version
- Reconciliation status displayed with `canLock` indicator
- Missing: Explicit "blocking conditions" list
- Missing: "Next valid transitions" display

**Gap**: FSM not fully surfaced - user sees current state but not all valid transitions

### UX-C3: Irreversible Action Guardrail

**Status**: PARTIAL

**Evidence**:
- Lock button disabled when `!reconciliation.canLock` (line 165)
- Force lock option available with warning
- Reopen requires reason text (lines 99-111)
- Missing: "Cannot be undone" explicit statement on lock
- Missing: Deterministic delta preview before lock
- Missing: Post-action immutable event record link

**Gap**: Warning present but not compliant with full UX-C3 spec

### UX-C4: Guidance-as-Control

**Status**: NOT IMPLEMENTED

**Evidence**:
- `EvidencePage.tsx:266-293` has "About Evidence Packs" section
- No other pages have contextual help defining Purpose, Required inputs, Definitions, Common mistakes, Acceptance conditions

**Gap**: Systematic contextual help missing from most pages

### UX-C5: Explainable Alerts

**Status**: PARTIAL

**Evidence**:
- Reconciliation warning shows `lockBlockReason` (lines 148-159)
- Toast notifications for errors
- Missing: Rule violated explicit display
- Missing: Evidence inputs
- Missing: Acknowledgement recorded as event

**Gap**: Alerts exist but not fully explainable per spec

### UX-C6: Next-Action Routing

**Status**: PARTIAL

**Evidence**:
- `PeriodDetailPage.tsx:361-377` has "Related" quick links
- Dashboard has quick actions
- Missing: Contextual "next required compliance action" routing

**Gap**: User cannot navigate to next required action in one interaction

### UX-C7: Search as Control Plane

**Status**: NOT IMPLEMENTED

**Evidence**:
- No global search component found
- No search indexing of Obligations, Evidence packs, Incidents, Alerts, Periods

**Gap**: Global search entirely missing

### UX-C8: Read-Only Enforcement

**Status**: PARTIAL

**Evidence**:
- `REGULATOR_READONLY` role defined in RBAC (`capabilities.ts:156-161`)
- Backend enforces read-only via capability checks
- Missing: Frontend visual indication of read-only mode
- Missing: Frontend mutation control disabling

**Gap**: Backend enforced but frontend does not visibly indicate read-only mode

### UX-Compliance Summary

| Control | Status | Score |
|---------|--------|-------|
| UX-C1 Context Lock | PARTIAL | 40% |
| UX-C2 FSM Visibility | PARTIAL | 60% |
| UX-C3 Irreversible Guardrail | PARTIAL | 50% |
| UX-C4 Guidance-as-Control | NOT IMPLEMENTED | 10% |
| UX-C5 Explainable Alerts | PARTIAL | 40% |
| UX-C6 Next-Action Routing | PARTIAL | 30% |
| UX-C7 Search as Control Plane | NOT IMPLEMENTED | 0% |
| UX-C8 Read-Only Enforcement | PARTIAL | 50% |

**UX-Compliance Overall: 35%**

---

## DETERMINISM SURFACES AUDIT

| Surface | Status | Evidence |
|---------|--------|----------|
| **Ordering** | IMPLEMENTED | `ledgerService.ts:173` - `orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]` |
| **Rounding** | IMPLEMENTED | Integer cents only, `validateAmountCents()` |
| **Time Sources** | PARTIAL | Uses `new Date()` without explicit UTC enforcement in some services |
| **Randomness** | NOT APPLICABLE | No randomness in calculations |
| **Plugin Version Selection** | PARTIAL | Plugin ID referenced but version not captured in evidence |

---

## DISALLOWED ARCHITECTURAL ANTI-PATTERNS AUDIT

| Anti-Pattern | Status |
|--------------|--------|
| Hard-coded tax rates | NOT PRESENT - Plugin-based |
| Mutable ledger entries | NOT PRESENT - Append-only |
| Silent mutations | NOT PRESENT - Audit on all changes |
| Float-based money | NOT PRESENT - Integer cents |
| Unscoped queries | NOT PRESENT - organisationId on all queries |
| Implicit time zones | PARTIAL - PostgreSQL uses Timestamptz but app code uses local Date |

---

## GENERAL ENGINEERING AUDIT

### Code Quality

| Aspect | Status | Notes |
|--------|--------|-------|
| TypeScript strict mode | IMPLEMENTED | `tsconfig.json` present |
| Zod validation | IMPLEMENTED | `packages/shared/src/contracts/` |
| Error handling | IMPLEMENTED | `errorHandler.ts` middleware |
| Test coverage | IMPLEMENTED | 40+ test files covering core services |
| Documentation | IMPLEMENTED | `docs/` directory with comprehensive guides |

### Security

| Control | Status | Evidence |
|---------|--------|----------|
| Input validation | IMPLEMENTED | Zod schemas, `sanitize.ts` |
| SQL injection prevention | IMPLEMENTED | Prisma ORM (parameterized queries) |
| XSS prevention | IMPLEMENTED | React auto-escaping, CSP headers |
| CSRF protection | PARTIAL | No explicit CSRF tokens but API is stateless |
| Rate limiting | IMPLEMENTED | `rateLimit.ts` middleware |
| Security headers | IMPLEMENTED | `securityHeaders.ts` - HSTS, CSP, X-Frame-Options |
| Credential encryption | IMPLEMENTED | AES-256-GCM with key rotation support |
| Audit logging | IMPLEMENTED | Security events logged to `SecurityAuditLog` |

### Infrastructure

| Aspect | Status | Evidence |
|--------|--------|----------|
| Docker support | IMPLEMENTED | `docker-compose.yml`, Dockerfiles |
| Kubernetes manifests | IMPLEMENTED | `k8s/` directory |
| Terraform IaC | IMPLEMENTED | `infra/terraform/` |
| CI/CD | IMPLEMENTED | `.github/workflows/` |
| Load testing | IMPLEMENTED | `tests/load/` with K6 |
| E2E testing | IMPLEMENTED | `tests/e2e/` with Playwright |

---

## GAP LIST

### Critical Gaps (Must Fix for Phase 1)

1. **None** - All hard invariants pass

### High Priority Gaps

| ID | Gap | Impact | Remediation |
|----|-----|--------|-------------|
| G1 | UX-C7 Search missing | Users cannot efficiently locate compliance objects | Implement global search indexing |
| G2 | UX-C4 Guidance missing | Users lack contextual help | Add help panels to all pages |
| G3 | UX-C1 Context not persistent | Users may lose context | Add global context bar |
| G4 | Plugin version not in evidence | Cannot prove which rules were used | Add pluginVersion to evidence manifest |

### Medium Priority Gaps

| ID | Gap | Impact | Remediation |
|----|-----|--------|-------------|
| G5 | UX-C3 incomplete guardrails | Irreversible actions lack full warnings | Add delta preview and undo warning |
| G6 | UX-C8 frontend read-only indicator missing | Regulator users may be confused | Add visual read-only mode |
| G7 | Time zone handling inconsistent | Potential edge cases in date comparisons | Standardize UTC throughout |
| G8 | Obligation/Allocation not persisted | Calculated but not stored as first-class entities | Consider persistence for audit trail |

### Low Priority Gaps

| ID | Gap | Impact | Remediation |
|----|-----|--------|-------------|
| G9 | FBT/PAYGI tax types limited | Cannot handle all tax scenarios | Extend plugin |
| G10 | SUPER entry type missing | Using GST_COLLECTED as placeholder | Add SUPER_CONTRIBUTED entry type |

---

## EVIDENCE MAPPING

| Artifact | Location | Verification Method |
|----------|----------|---------------------|
| Period snapshot | `period_snapshots` table | `rootHash` recomputation |
| Ledger entries | `ledger_entries` table | Evidence pack ledger_snapshot.json |
| Audit trail | `audit_logs` table | Hash chain verification |
| Evidence pack | Generated on demand | Manifest checksum verification |
| Tax calculations | Calculated at runtime | Plugin + inputs deterministically reproducible |

---

## TEST TAXONOMY & COVERAGE

### Unit Tests (40+ files)

- `packages/shared/src/utils/*.test.ts` - Crypto, formatting
- `packages/shared/src/evidence/verifier.test.ts` - Evidence verification
- `packages/shared/src/tax/*.test.ts` - Tax calculations
- `apps/api-gateway/src/services/*.test.ts` - All core services

### Integration Tests

- `apps/api-gateway/src/middleware/*.test.ts` - Middleware stack

### E2E Tests

- `tests/e2e/smoke.spec.ts` - Smoke tests
- `tests/e2e/api.spec.ts` - API endpoint tests

### Load Tests

- `tests/load/baseline.js` - Baseline performance
- `tests/load/load-test.js` - Sustained load
- `tests/load/spike-test.js` - Traffic spikes
- `tests/load/stress-test.js` - Breaking point

### Missing Tests

- Determinism replay test (cross-environment)
- Evidence pack round-trip verification E2E
- Multi-tenant isolation stress test

---

## GOLDEN PATH COMMANDS

### Expected Commands

| Command | Purpose | Status |
|---------|---------|--------|
| `test:e2e:golden-path` | Full compliance workflow E2E | NOT FOUND |
| `test:determinism:replay` | Cross-environment determinism | NOT FOUND |
| `test:evidence:verify` | Evidence pack CLI verification | IMPLEMENTED (`evidence/cli.ts`) |

**Gap**: Golden path test commands not defined in package.json

---

## RECOMMENDATIONS

### Immediate (P0)

1. Add global context bar to webapp displaying Tenant + Organisation + Active Period
2. Implement UX-C4 contextual help on all compliance pages
3. Define golden path test commands in root package.json

### Short-term (P1)

4. Implement global search (UX-C7) indexing compliance objects
5. Add plugin version to evidence pack manifest
6. Add SUPER_CONTRIBUTED ledger entry type
7. Persist Obligation/Allocation entities for audit trail

### Medium-term (P2)

8. Add frontend read-only mode indicator for REGULATOR_READONLY
9. Standardize UTC time handling throughout application
10. Implement determinism replay test suite
11. Add irreversible action delta preview UI

---

## CONVERGENCE ROADMAP

### Phase 1A: UX Compliance (2-3 sprints)
- Implement UX-C1 through UX-C8 gaps
- Target: 80% UX-Compliance score

### Phase 1B: Evidence Hardening (1 sprint)
- Plugin version in evidence
- Golden path test commands
- Determinism replay tests

### Phase 2: Extended Entities (2 sprints)
- Persist Obligation/Allocation
- Add missing entry types
- Extended tax calculations

---

## CONCLUSION

**Phase 1 Compliance Core**: **PASS** (87.5%)

All hard invariants are implemented with appropriate evidence levels. The system demonstrates:
- Period sealing with immutable snapshots
- Append-only ledger with idempotency
- Deterministic calculations via canonical JSON and SHA-256
- Evidence pack generation and verification
- Hash-chained audit trail

**UX-Compliance**: **PARTIAL** (35%)

Significant gaps in UX-as-compliance-control-surface. Key missing elements:
- Global search
- Contextual help
- Persistent context display
- Read-only mode indicators

**Recommendation**: Proceed with UX-Compliance remediation before production deployment. The backend compliance infrastructure is sound; the frontend must be elevated to match.

---

*Audit performed by Claude Code - Principal Architect Mode*
*Report generated: 2026-02-05*
