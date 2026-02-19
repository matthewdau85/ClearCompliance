# Section F: API Surface Additions

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## Hard Constraints

1. **All new endpoints under `/v1/` prefix** — consistent with existing 16 route modules
2. **RBAC enforced** — `authorizeOrThrow()` on all mutating endpoints
3. **Tenant isolation** — `organisationId` injected by middleware; never from client
4. **Idempotency** — POST endpoints that create resources support `Idempotency-Key` header
5. **Audit trail** — all mutating operations emit AuditLog entries
6. **Backward compatible** — no existing endpoint signatures change

---

## Existing Route Modules (16)

```
/v1/periods, /v1/accounts, /v1/ledgers, /v1/connectors,
/v1/audit, /v1/evidence, /v1/regulator-tokens, /v1/regulator,
/v1/tax, /v1/allocations, /v1/reconciliation, /v1/actions,
/v1/search, /v1/obligations, /v1/alerts, /v1/incidents
```

---

## Extended Existing Endpoints

### POST /v1/tax/calculate (Phase 1, 2, 3, 4)

**Current schema:**
```typescript
z.object({
  taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT']),
  amountCents: z.number().int().positive(),
  effectiveDate: z.string().datetime(),
  options: z.object({ ... }).optional()
})
```

**Extended schema (additive):**
```typescript
z.object({
  taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI']),  // +PAYGI
  amountCents: z.number().int().positive(),
  effectiveDate: z.string().datetime(),
  options: z.object({
    // Existing
    payPeriod: z.enum([...]).optional(),
    claimsTaxFreeThreshold: z.boolean().optional(),
    isGstInclusive: z.boolean().optional(),
    gstCategory: z.string().optional(),
    grossUpType: z.union([z.literal(1), z.literal(2)]).optional(),
    // NEW — C1: TFN/Residency
    tfnStatus: z.enum(['PROVIDED', 'NOT_PROVIDED', 'EXEMPT']).optional(),
    residencyStatus: z.enum(['RESIDENT', 'FOREIGN_RESIDENT', 'WHM']).optional(),
    payeeType: z.enum(['STANDARD', 'CLOSELY_HELD']).optional(),
    visaCategory: z.enum(['RESIDENT', 'WHM', 'SEASONAL']).optional(),
    industrySchedule: z.enum(['STANDARD', 'HORTICULTURE_SHEARING']).optional(),
    weeklyOffsetCents: z.number().int().min(0).optional(),
    // NEW — C6: ETP
    paymentType: z.enum(['REGULAR', 'ETP', 'BACKPAY']).optional(),
    // NEW — C2: Medicare Levy
    medicareLevyCategory: z.enum(['FULL', 'HALF', 'EXEMPT']).optional(),
    hasMedicareSurcharge: z.boolean().optional(),
    // NEW — C11: GST Supply Type
    supplyType: z.enum(['TAXABLE', 'GST_FREE', 'INPUT_TAXED']).optional(),
    taxablePercent: z.number().min(0).max(100).optional(),
    // NEW — C3: PAYGI
    paygiMethod: z.enum(['RATE', 'AMOUNT']).optional(),
    instalmentRate: z.number().min(0).max(1).optional(),
    instalmentAmountCents: z.number().int().min(0).optional(),
    gdpUpliftFactor: z.number().optional(),
    isVaried: z.boolean().optional(),
    // NEW — C14: SG Charge (Super)
    salarySacrificeCents: z.number().int().min(0).optional(),
  }).optional()
})
```

**Backward compatibility:** All new options are `.optional()`. Existing requests produce identical results.

### POST /v1/ledgers/:periodId/entries (Phase 6)

**Extended schema (additive):**
```typescript
z.object({
  // ... existing fields unchanged
  postedAt: z.string().datetime().optional(),  // NEW — C5: Late-Posting Guard
})
```

### POST /v1/alerts/evaluate (Phase 7)

**New endpoint on existing route module:**
```typescript
// POST /v1/alerts/evaluate
// Auth: ADMIN, OWNER
// Idempotency: No (evaluation is idempotent by nature — deduplication)
// Body: empty (evaluates all active triggers)
// Response: { alertsCreated: number, alertsSkipped: number }
```

---

## New Route Modules

### BAS Routes — `apps/api-gateway/src/routes/bas.ts` (Phase 5)

**Registration:** `apps/api-gateway/src/server.ts` — `await v1.register(basRoutes);`

#### POST /v1/bas/prepare

Prepare a draft BAS return from period ledger entries.

```typescript
// Auth: ADMIN, OWNER
// Idempotency: Yes (Idempotency-Key header)
// Request:
z.object({
  periodId: z.string()
})
// Response 200:
{
  id: string;
  periodId: string;
  status: 'DRAFT';
  gst: { g1: number, g2: number, g3: number, g10: number, g11: number, label1A: number, label1B: number };
  paygw: { w1: number, w2: number, w3: number, w4: number };
  paygi?: { t1: number, t2: number, t7: number, t8: string, t9: number };
  calculated: { label8A: number, label8B: number, label9: number };
  totalPayableCents: number;
}
// Error 404: Period not found
// Error 403: Insufficient permissions
```

#### POST /v1/bas/:id/finalise

Finalise a prepared BAS return. Period must be LOCKED.

```typescript
// Auth: OWNER
// Idempotency: Yes
// Request: empty body
// Response 200:
{
  id: string;
  status: 'FINALISED';
  returnHash: string;
  finalisedAt: string;
  // ... all fields from prepare
}
// Error 409: Period not LOCKED
// Error 404: BAS return not found
// Error 422: Already finalised
```

#### GET /v1/bas/:id

Retrieve a BAS return by ID.

```typescript
// Auth: MEMBER, ADMIN, OWNER, REGULATOR_READONLY
// Response 200: Full BasReturn object
// Error 404: Not found
```

#### GET /v1/bas/period/:periodId

Retrieve BAS return for a period.

```typescript
// Auth: MEMBER, ADMIN, OWNER, REGULATOR_READONLY
// Response 200: Full BasReturn object
// Error 404: Not found for this period
```

---

### Organisation Routes — `apps/api-gateway/src/routes/organisation.ts` (Phase 8)

**Registration:** `apps/api-gateway/src/server.ts` — `await v1.register(organisationRoutes);`

#### PATCH /v1/organisation/status

Update organisation business status.

```typescript
// Auth: OWNER only
// Request:
z.object({
  businessStatus: z.enum(['ACTIVE', 'ADMINISTRATION', 'CEASED'])
})
// Response 200:
{
  id: string;
  businessStatus: string;
  updatedAt: string;
}
// Audit: ORGANISATION_STATUS_CHANGE event
// Side effects:
//   ADMINISTRATION -> Create INFO alert
//   CEASED -> Create WARNING alert; blocks future period creation
```

#### PATCH /v1/organisation/accounting-method

Update organisation accounting method.

```typescript
// Auth: OWNER only
// Request:
z.object({
  accountingMethod: z.enum(['ACCRUAL', 'CASH'])
})
// Response 200:
{
  id: string;
  accountingMethod: string;
  updatedAt: string;
}
// Audit: ORGANISATION_CONFIG_CHANGE event
```

---

### Payee Routes — `apps/api-gateway/src/routes/payees.ts` (Phase 8)

**Registration:** `apps/api-gateway/src/server.ts` — `await v1.register(payeeRoutes);`

#### POST /v1/payees

Create a new payee.

```typescript
// Auth: ADMIN, OWNER
// Idempotency: Yes
// Request:
z.object({
  displayName: z.string().min(1).max(200),
  classification: z.enum(['EMPLOYEE', 'CONTRACTOR']),
  tfnStatus: z.enum(['PROVIDED', 'NOT_PROVIDED', 'EXEMPT']).default('PROVIDED'),
  residencyStatus: z.enum(['RESIDENT', 'FOREIGN_RESIDENT', 'WHM']).default('RESIDENT'),
  hasHelpDebt: z.boolean().default(false),
  hasSfssDebt: z.boolean().default(false),
  medicareLevyCategory: z.enum(['FULL', 'HALF', 'EXEMPT']).optional(),
})
// Response 201: Full Payee object
```

#### GET /v1/payees

List payees for organisation.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Query: ?classification=EMPLOYEE&page=1&limit=50
// Response 200: { data: Payee[], total: number, page: number }
```

#### GET /v1/payees/:id

Get payee by ID.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Response 200: Full Payee object
// Error 404: Not found
```

#### PATCH /v1/payees/:id

Update payee details (non-classification fields).

```typescript
// Auth: ADMIN, OWNER
// Request: Partial payee fields (excluding classification)
// Response 200: Updated Payee object
// Audit: PAYEE_UPDATED event
```

#### POST /v1/payees/:id/reclassify

Reclassify a payee (employee <-> contractor). Separate endpoint for audit trail.

```typescript
// Auth: OWNER only
// Request:
z.object({
  newClassification: z.enum(['EMPLOYEE', 'CONTRACTOR']),
  reason: z.string().min(10).max(1000),
  effectiveDate: z.string().datetime()
})
// Response 200:
{
  id: string;
  previousClassification: string;
  newClassification: string;
  effectiveDate: string;
  reason: string;
}
// Audit: PAYEE_RECLASSIFIED event with old + new classification
```

---

### Learning Routes — `apps/api-gateway/src/routes/learning.ts` (Phase 9)

**Registration:** `apps/api-gateway/src/server.ts` — `await v1.register(learningRoutes);`

**Feature Gate:** All routes check `TenantFeatureFlag` where `featureKey = 'LEARN_MODULE'` and `enabled = true`. Returns 403 with `{ error: 'FEATURE_DISABLED', feature: 'LEARN_MODULE' }` if disabled.

#### GET /v1/learning/modules

List available learning modules.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Feature Gate: LEARN_MODULE
// Query: ?published=true
// Response 200: { data: LearningModule[] }
// Filtering: Only modules where requiredTier <= organisation's tier
```

#### GET /v1/learning/modules/:slug

Get module with lessons.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Feature Gate: LEARN_MODULE
// Response 200: { module: LearningModule, lessons: LearningLesson[], progress: LearningProgress[] }
```

#### POST /v1/learning/progress

Mark a lesson as completed.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Feature Gate: LEARN_MODULE
// Idempotency: Implicit (unique constraint on userId + lessonId)
// Request:
z.object({
  lessonId: z.string(),
  moduleId: z.string()
})
// Response 200: { completed: boolean, moduleProgress: { completed: number, total: number } }
// Side effect: If all lessons in module completed, auto-issue certificate
```

#### GET /v1/learning/certificates

List user's certificates.

```typescript
// Auth: MEMBER, ADMIN, OWNER
// Feature Gate: LEARN_MODULE
// Response 200: { data: LearningCertificate[] }
```

#### GET /v1/learning/certificates/:id/verify

Public verification endpoint — no auth required.

```typescript
// Auth: None (public)
// Response 200:
{
  valid: boolean;
  certificateId: string;
  moduleTitle: string;
  issuedAt: string;
  organisationName: string;
}
// Verification: Recalculate hash from stored fields, compare to certificateHash
```

---

### Feature Flag Routes — `apps/api-gateway/src/routes/featureFlags.ts` (Phase 9)

**Registration:** `apps/api-gateway/src/server.ts` — `await v1.register(featureFlagRoutes);`

#### GET /v1/feature-flags

List feature flags for organisation.

```typescript
// Auth: ADMIN, OWNER
// Response 200: { data: TenantFeatureFlag[] }
```

#### PUT /v1/feature-flags/:key

Enable/disable a feature flag.

```typescript
// Auth: OWNER only
// Request:
z.object({
  enabled: z.boolean(),
  tier: z.enum(['FREE', 'STANDARD', 'PREMIUM']).optional()
})
// Response 200: Updated TenantFeatureFlag object
// Audit: FEATURE_FLAG_CHANGED event
```

---

## Route Registration Summary

### Updated `server.ts` (after all phases)

```typescript
// Existing (16 modules)
await v1.register(periodsRoutes);
await v1.register(accountsRoutes);
await v1.register(ledgersRoutes);
await v1.register(connectorRoutes);
await v1.register(auditRoutes);
await v1.register(evidenceRoutes);
await v1.register(regulatorTokenRoutes);
await v1.register(regulatorRoutes);
await v1.register(taxRoutes);
await v1.register(allocationRoutes);
await v1.register(reconciliationRoutes);
await v1.register(actionsRoutes);
await v1.register(searchRoutes);
await v1.register(obligationsRoutes);
await v1.register(alertsRoutes);
await v1.register(incidentsRoutes);

// NEW (4 modules)
await v1.register(basRoutes);             // Phase 5
await v1.register(organisationRoutes);    // Phase 8
await v1.register(payeeRoutes);           // Phase 8
await v1.register(learningRoutes);        // Phase 9 (includes feature-flag sub-routes)
await v1.register(featureFlagRoutes);     // Phase 9
```

**Total route modules:** 16 existing + 5 new = **21**

---

## RBAC Capability Matrix Additions

#### Internal Roles

| Endpoint | OWNER | ADMIN | MEMBER |
|----------|:-----:|:-----:|:------:|
| POST /bas/prepare | Yes | Yes | No |
| POST /bas/:id/finalise | Yes | No | No |
| GET /bas/:id | Yes | Yes | Yes |
| PATCH /organisation/status | Yes | No | No |
| PATCH /organisation/accounting-method | Yes | No | No |
| POST /payees | Yes | Yes | No |
| GET /payees | Yes | Yes | Yes |
| POST /payees/:id/reclassify | Yes | No | No |
| POST /alerts/evaluate | Yes | Yes | No |
| GET /learning/modules | Yes | Yes | Yes |
| POST /learning/progress | Yes | Yes | Yes |
| GET /learning/certificates/verify | Public | Public | Public |
| PUT /feature-flags/:key | Yes | No | No |

#### External Roles

| Endpoint | REGULATOR | SYSTEM |
|----------|:---------:|:------:|
| POST /bas/prepare | No | No |
| POST /bas/:id/finalise | No | No |
| GET /bas/:id | Yes | No |
| PATCH /organisation/status | No | No |
| PATCH /organisation/accounting-method | No | No |
| POST /payees | No | No |
| GET /payees | No | No |
| POST /payees/:id/reclassify | No | No |
| POST /alerts/evaluate | No | Yes |
| GET /learning/modules | No | No |
| POST /learning/progress | No | No |
| GET /learning/certificates/verify | Public | Public |
| PUT /feature-flags/:key | No | No |

---

## OpenAPI/Swagger Updates

All new endpoints auto-documented via `@fastify/swagger` (already configured in Sprint 10). New route schemas use Zod -> JSON Schema conversion (existing pattern via `zod-to-json-schema`).

New tags to add to Swagger config:
- `bas` — BAS return management
- `organisation` — Organisation configuration
- `payees` — Payee management
- `learning` — Education module
- `feature-flags` — Feature flag management

---

## Idempotency Summary

| Endpoint | Idempotency-Key | Method |
|----------|:--------------:|--------|
| POST /bas/prepare | Required | Upsert by org+period |
| POST /bas/:id/finalise | Required | Status transition (409 if already done) |
| POST /payees | Required | Create or return existing |
| POST /payees/:id/reclassify | Optional | Audit event always created |
| POST /learning/progress | Implicit | Unique constraint (userId + lessonId) |
| POST /alerts/evaluate | N/A | Deduplication by alert type + entity |
