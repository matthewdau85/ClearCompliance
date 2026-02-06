# Section E: Data Model Additions

**Date:** 2026-02-07 | **Commit:** 1d117ce | **Branch:** dev

---

## Hard Constraints

1. **Additive only** — no drops, no type changes, no data transformations
2. **All new columns are nullable** or have safe defaults — no backfill migrations
3. **New enum values are appended** — never reorder or remove existing values
4. **New tables use standard patterns** — `id` (cuid), `createdAt`, `updatedAt`, `organisationId` (tenant isolation)

---

## Enum Extensions

### LedgerEntryType (existing enum)

```prisma
enum LedgerEntryType {
  FUNDING_ALLOCATED
  PAYROLL_GROSS
  PAYGW_WITHHELD
  GST_COLLECTED
  GST_PAID
  SUPER_CONTRIBUTED
  BAS_PAYMENT
  ADJUSTMENT
  REVERSAL
  GST_ADJUSTMENT    // NEW — Phase 3 (C12)
  BACKPAY           // NEW — Phase 1 (C6)
}
```

**Migration:** `ALTER TYPE "LedgerEntryType" ADD VALUE 'GST_ADJUSTMENT';` and `ALTER TYPE "LedgerEntryType" ADD VALUE 'BACKPAY';`

**Impact:** Additive — no existing entries affected. BAS field mapper (C4) recognises `GST_ADJUSTMENT` for separate aggregation.

### AlertType (existing enum)

```prisma
enum AlertType {
  RECONCILIATION_VARIANCE
  OVERDUE_OBLIGATION
  MISSING_EVIDENCE
  PERIOD_UNLOCK_ATTEMPT
  UNAUTHORIZED_ACCESS_ATTEMPT
  CONNECTOR_SYNC_FAILURE    // NEW — Phase 7 (C7)
  LATE_POSTING              // NEW — Phase 6 (C5)
  BUSINESS_STATUS_CHANGE    // NEW — Phase 8 (C8)
}
```

---

## Organisation Model Extensions

### Existing Model (current)

```prisma
model Organisation {
  id                             String   @id @default(cuid())
  name                           String
  reconciliationThresholdPercent Float    @default(0.01)
  // ... relations
}
```

### Extended Model (after Phase 3 + Phase 8)

```prisma
model Organisation {
  id                             String   @id @default(cuid())
  name                           String
  reconciliationThresholdPercent Float    @default(0.01)
  businessStatus                 String?  @default("ACTIVE")    // NEW — C8
  accountingMethod               String?  @default("ACCRUAL")   // NEW — C13
  // ... relations
  payees                         Payee[]                        // NEW — C9
  basReturns                     BasReturn[]                    // NEW — C4
  featureFlags                   TenantFeatureFlag[]            // NEW — C16
}
```

**businessStatus values:** `'ACTIVE' | 'ADMINISTRATION' | 'CEASED'`
**accountingMethod values:** `'ACCRUAL' | 'CASH'`

**Migration:** Two nullable `String` columns with defaults. Zero-downtime. No backfill.

---

## New Models

### Payee (Phase 8 — C9)

```prisma
model Payee {
  id               String   @id @default(cuid())
  organisationId   String
  organisation     Organisation @relation(fields: [organisationId], references: [id])
  displayName      String
  classification   String   // 'EMPLOYEE' | 'CONTRACTOR'
  tfnStatus        String   @default("PROVIDED")    // 'PROVIDED' | 'NOT_PROVIDED' | 'EXEMPT'
  residencyStatus  String   @default("RESIDENT")     // 'RESIDENT' | 'FOREIGN_RESIDENT' | 'WHM'
  hasHelpDebt      Boolean  @default(false)
  hasSfssDebt      Boolean  @default(false)
  medicareLevyCategory String? // 'FULL' | 'HALF' | 'EXEMPT'
  deletedAt        DateTime?                          // Soft delete (middleware)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([organisationId])
}
```

**Design Decision:** String fields for classification/status instead of Prisma enums. This allows adding new values without schema migrations. Validation happens at the application layer (Zod schemas).

**Loose Coupling:** No FK from `LedgerEntry` to `Payee`. Entries reference `metadata.payeeId` by convention. This preserves ledger immutability and avoids schema coupling.

**Soft Delete:** `deletedAt` nullable — middleware intercepts delete operations (same pattern as Account, Obligation, Alert, Incident).

### BasReturn (Phase 5 — C4)

```prisma
model BasReturn {
  id               String   @id @default(cuid())
  organisationId   String
  organisation     Organisation @relation(fields: [organisationId], references: [id])
  periodId         String
  period           Period   @relation(fields: [periodId], references: [id])
  status           String   @default("DRAFT")    // 'DRAFT' | 'FINALISED'
  gstFields        Json                           // { g1, g2, g3, g10, g11, label1A, label1B }
  paygwFields      Json                           // { w1, w2, w3, w4 }
  paygiFields      Json?                          // { t1, t2, t7, t8, t9 }
  calculatedFields Json                           // { label8A, label8B, label9 }
  totalPayableCents Int
  returnHash       String?                        // sha256(canonicalJson(fields))
  finalisedAt      DateTime?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@unique([organisationId, periodId])
  @@index([organisationId])
}
```

**Design Decision:** JSON fields for BAS field groups rather than 20+ individual columns. This aligns with the ATO connector's `BASData` interface structure and allows flexible field evolution. `canonicalJson()` ensures deterministic hashing.

**Uniqueness:** One BAS return per organisation per period (upsert on prepare).

### TenantFeatureFlag (Phase 9 — C16)

```prisma
model TenantFeatureFlag {
  id               String   @id @default(cuid())
  organisationId   String
  organisation     Organisation @relation(fields: [organisationId], references: [id])
  featureKey       String                          // e.g., 'LEARN_MODULE'
  enabled          Boolean  @default(false)
  tier             String   @default("FREE")       // 'FREE' | 'STANDARD' | 'PREMIUM'
  metadata         Json?                            // Feature-specific config
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@unique([organisationId, featureKey])
  @@index([organisationId])
}
```

**Design Decision:** Generic feature flag model rather than per-feature booleans. Extensible for future features beyond education module.

### LearningModule (Phase 9 — C16)

```prisma
model LearningModule {
  id               String   @id @default(cuid())
  slug             String   @unique
  title            String
  description      String
  requiredTier     String   @default("FREE")       // 'FREE' | 'STANDARD' | 'PREMIUM'
  sortOrder        Int      @default(0)
  isPublished      Boolean  @default(false)
  lessons          LearningLesson[]
  progress         LearningProgress[]
  certificates     LearningCertificate[]
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
}
```

**Note:** LearningModule is NOT tenant-scoped — modules are platform-wide content. Access is gated by TenantFeatureFlag tier.

### LearningLesson (Phase 9 — C16)

```prisma
model LearningLesson {
  id               String   @id @default(cuid())
  moduleId         String
  module           LearningModule @relation(fields: [moduleId], references: [id])
  title            String
  contentType      String                          // 'VIDEO' | 'GUIDE' | 'QUIZ' | 'ARTICLE'
  contentUrl       String?                         // For VIDEO/GUIDE: external URL
  contentBody      String?                         // For ARTICLE/QUIZ: markdown content
  obligationTag    String?                         // Links to ObligationType for contextual help
  sortOrder        Int      @default(0)
  durationMinutes  Int?
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([moduleId])
}
```

### LearningProgress (Phase 9 — C16)

```prisma
model LearningProgress {
  id               String   @id @default(cuid())
  userId           String
  user             User     @relation(fields: [userId], references: [id])
  moduleId         String
  module           LearningModule @relation(fields: [moduleId], references: [id])
  lessonId         String
  completedAt      DateTime @default(now())
  createdAt        DateTime @default(now())

  @@unique([userId, lessonId])
  @@index([userId, moduleId])
}
```

### LearningCertificate (Phase 9 — C16)

```prisma
model LearningCertificate {
  id               String   @id @default(cuid())
  userId           String
  user             User     @relation(fields: [userId], references: [id])
  moduleId         String
  module           LearningModule @relation(fields: [moduleId], references: [id])
  organisationId   String
  issuedAt         DateTime @default(now())
  certificateHash  String   @unique                // sha256(canonicalJson({ userId, moduleId, issuedAt, organisationId }))
  createdAt        DateTime @default(now())

  @@unique([userId, moduleId])
  @@index([certificateHash])
}
```

---

## Relation Additions to Existing Models

### Period

```prisma
model Period {
  // ... existing fields
  basReturns  BasReturn[]   // NEW — C4
}
```

### User

```prisma
model User {
  // ... existing fields
  learningProgress    LearningProgress[]      // NEW — C16
  learningCertificates LearningCertificate[]  // NEW — C16
}
```

---

## Migration Summary

| Phase | Migration Name | Operations |
|-------|---------------|------------|
| 3 | `phase3_gst_extensions` | ADD enum values `GST_ADJUSTMENT`, `BACKPAY` to LedgerEntryType; ADD enum values to AlertType; ADD `Organisation.businessStatus`, `Organisation.accountingMethod` |
| 5 | `phase5_bas_return` | CREATE TABLE `BasReturn` |
| 8 | `phase8_business_controls` | CREATE TABLE `Payee`; ADD soft delete middleware for Payee |
| 9 | `phase9_education` | CREATE TABLE `TenantFeatureFlag`, `LearningModule`, `LearningLesson`, `LearningProgress`, `LearningCertificate`; ADD relations to User |

**Total new tables:** 7
**Total new columns on existing tables:** 2 (Organisation)
**Total new enum values:** 5

---

## Tenant Isolation Impact

Models requiring Prisma middleware tenant isolation (add to existing 16-model list):

| Model | Tenant-Scoped | Reason |
|-------|:-------------:|--------|
| Payee | Yes | Per-organisation payees |
| BasReturn | Yes | Per-organisation BAS returns |
| TenantFeatureFlag | Yes | Per-organisation flags |
| LearningModule | **No** | Platform-wide content |
| LearningLesson | **No** | Platform-wide content |
| LearningProgress | **No** | User-scoped, not org-scoped |
| LearningCertificate | **No** | Has `organisationId` but verified by hash, not middleware |

**Middleware update:** Add `Payee`, `BasReturn`, `TenantFeatureFlag` to the 16-model tenant isolation middleware list in `infra/prisma/prisma.ts`.

---

## Soft Delete Impact

Models requiring soft delete middleware (add to existing list):

| Model | Soft Delete | Reason |
|-------|:-----------:|--------|
| Payee | Yes | Contractor/employee records should be recoverable |
| BasReturn | No | BAS returns are immutable once finalised |
| TenantFeatureFlag | No | Feature flags are toggled, not deleted |
| Learning models | No | Content is unpublished, not deleted |

**Middleware update:** Add `Payee` to the soft delete middleware list alongside Account, Obligation, Alert, Incident.
