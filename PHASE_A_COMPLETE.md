# Phase A: Periods + Snapshots - COMPLETE

## Implementation Summary

Phase A establishes the foundational period management system with locking, snapshots, and deterministic hashing.

## Files Created

### Monorepo Structure (4 files)
- `pnpm-workspace.yaml` - Workspace configuration
- `package.json` - Root package with scripts
- `tsconfig.json` - Root TypeScript config
- `.env.example` - Environment variables template

### Prisma Database Schema (2 files)
- `infra/prisma/schema.prisma` - Database schema with Period and PeriodSnapshot models
- `infra/prisma/package.json` - Prisma CLI package

### Shared Package (10 files)
- `packages/shared/package.json`
- `packages/shared/tsconfig.json`
- `packages/shared/vitest.config.ts`
- `packages/shared/src/index.ts`
- `packages/shared/src/utils/canonicalJson.ts`
- `packages/shared/src/utils/canonicalJson.test.ts`
- `packages/shared/src/utils/hash.ts`
- `packages/shared/src/utils/hash.test.ts`
- `packages/shared/src/types/period.ts`

### API Gateway (10 files)
- `apps/api-gateway/package.json`
- `apps/api-gateway/tsconfig.json`
- `apps/api-gateway/vitest.config.ts`
- `apps/api-gateway/src/server.ts`
- `apps/api-gateway/src/routes/periods.ts`
- `apps/api-gateway/src/services/periodService.ts`
- `apps/api-gateway/src/services/periodService.test.ts`
- `apps/api-gateway/src/middleware/auth.ts`
- `apps/api-gateway/src/middleware/errorHandler.ts`

### Configuration Updates (1 file)
- `.gitignore` - Added Prisma and build artifacts

## Total: 27 new files + 1 updated file

## Features Implemented

### Period Management
- ✅ Create periods (QUARTERLY or MONTHLY)
- ✅ List periods by organisation
- ✅ Get period by ID with tenant scoping
- ✅ UTC timestamps only (enforced at DB level)
- ✅ Unique constraint on (organisationId, periodType, startDate)

### Period Locking
- ✅ Lock OPEN periods
- ✅ Create snapshot with deterministic rootHash on lock
- ✅ Locked periods are immutable
- ✅ Store lockedAt timestamp and lockedByUserId

### Period Reopening
- ✅ Reopen LOCKED periods
- ✅ Increment version number on reopen
- ✅ Clear lockedAt and lockedByUserId
- ✅ Require reason for reopening

### Canonical JSON & Hashing
- ✅ Canonical JSON serialization (sorted keys, no whitespace)
- ✅ Date normalization to ISO-8601 UTC
- ✅ NaN/Infinity rejection
- ✅ SHA-256 hashing utilities
- ✅ Deterministic rootHash computation
- ✅ Hash chain computation (for Phase F audit logs)

### Testing
- ✅ Canonical JSON unit tests (16 test cases)
- ✅ Hash utility unit tests (12 test cases)
- ✅ Period service unit tests (8 test cases)
- ✅ All tests use Vitest

### API Infrastructure
- ✅ Fastify server with CORS
- ✅ Prisma ORM integration
- ✅ Mock auth middleware (Phase L will replace with real RBAC)
- ✅ Global error handler (safe client responses)
- ✅ Health check endpoint
- ✅ Graceful shutdown

## Verification Runbook

See below for complete local verification steps.

## Next Phase

**Phase B: Ledger Invariants + Entry Types + Recompute + Golden Fixtures**

Phase B will:
- Add LedgerEntry model with 8 entry types
- Implement deterministic recompute function
- Add integer cents enforcement (BIGINT)
- Create golden fixture v1 for test validation
- Add designated tax account rules
- Extend period-scoped queries

## Security Notes

- organisationId enforced from auth context only
- No client-provided organisationId accepted
- Cross-tenant access returns 404
- Canonical JSON prevents hash collisions
- Locked periods immutable at API layer
