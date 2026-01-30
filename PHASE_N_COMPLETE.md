# Phase N: Money Normalization + Rate Limit + Evidence Storage - COMPLETE

**Completion Date:** 2026-01-31
**Phase:** N (14th of 16 phases, A-P)

---

## Overview

Phase N adds rate limiting middleware and evidence pack storage to filesystem. Money utilities were already complete from Phase B.

---

## What Was Built

### 1. Rate Limiting Middleware

**File:** `apps/api-gateway/src/middleware/rateLimit.ts`

**Rate Limits:**

| Category | Limit | Applies To |
|----------|-------|------------|
| auth | 20/min | `/auth/*` endpoints |
| regulator | 60/min | `/regulator/*` endpoints |
| evidence | 30/min | Evidence download endpoints |
| default | 100/min | All other endpoints |

**Features:**
- In-memory store (Redis recommended for production)
- Per-IP tracking
- Rate limit headers (`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`)
- 429 response with `Retry-After` header
- Skips health check endpoint

### 2. Evidence Storage Service

**File:** `apps/api-gateway/src/services/evidenceStorageService.ts`

**Methods:**

| Method | Description |
|--------|-------------|
| `storeEvidencePack()` | Store pack to filesystem as ZIP |
| `listEvidencePacks()` | List packs for org/period |
| `getEvidencePack()` | Get pack metadata and path |
| `deleteEvidencePack()` | Delete pack with audit trail |

**Storage Path:**
```
./var/evidence/<orgId>/<periodId>/<packId>.zip
./var/evidence/<orgId>/<periodId>/<packId>.meta.json
```

Configurable via `EVIDENCE_STORAGE_PATH` environment variable.

**Features:**
- ZIP compression (level 9)
- Metadata JSON files
- Audit events on create/delete
- Org/period scoping

---

## Test Coverage

### Before Phase N
- **Shared package:** 131 tests
- **API gateway:** 82 tests
- **Total:** 213 tests

### After Phase N
- **Shared package:** 131 tests (unchanged)
- **API gateway:** 95 tests (+13)
- **Total:** 226 tests (+13)

### New Tests

**rateLimit.test.ts (6 tests):**
- Allow requests under limit
- Block requests over limit
- Different limits for regulator endpoints
- Different limits for evidence endpoints
- Skip rate limiting for health check
- Track requests per IP

**evidenceStorageService.test.ts (7 tests):**
- Store evidence pack and return metadata
- Return empty array when no packs exist
- List packs after storing
- Return null for non-existent pack
- Return pack metadata after storing
- Return false for non-existent pack deletion
- Delete pack and return true

---

## Dependencies Added

**apps/api-gateway/package.json:**
- `archiver: 7.0.1` - ZIP archive creation
- `@types/archiver: 6.0.3` - TypeScript types

---

## Files Added/Modified

### New Files (4)
1. `apps/api-gateway/src/middleware/rateLimit.ts` - Rate limit middleware
2. `apps/api-gateway/src/middleware/rateLimit.test.ts` - 6 tests
3. `apps/api-gateway/src/services/evidenceStorageService.ts` - Storage service
4. `apps/api-gateway/src/services/evidenceStorageService.test.ts` - 7 tests

### Modified Files (1)
1. `apps/api-gateway/package.json` - Added archiver dependency

**Total:** 5 files (4 new, 1 modified)

---

## Verification

### Type Check
```bash
pnpm typecheck
   - packages/shared: Clean
   - apps/api-gateway: Clean
```

### Tests
```bash
pnpm test
   - 131 tests passed (shared package)
   - 95 tests passed (api-gateway)
   - 226 total tests passing
```

---

## Key Design Decisions

### 1. In-Memory Rate Limiting

**Chosen:** In-memory Map for rate limit store

**Rationale:**
- Simple for MVP
- No external dependencies
- Works for single instance
- Production should use Redis for multi-instance

### 2. Per-IP Rate Limiting

**Chosen:** Track by client IP address

**Rationale:**
- Simple and effective
- Works with X-Forwarded-For behind proxies
- Could add per-user limits later

### 3. Filesystem Evidence Storage

**Chosen:** Store evidence packs as ZIP files on disk

**Rationale:**
- Simple for MVP
- No object storage dependency
- Easy to backup/restore
- Production can use S3/GCS later

### 4. Metadata JSON Files

**Chosen:** Separate .meta.json alongside each .zip

**Rationale:**
- Fast listing without unzipping
- Contains rootHash for verification
- Easy to query/filter

---

## Usage Examples

### Rate Limiting

```typescript
// In server.ts
import { rateLimitMiddleware } from './middleware/rateLimit.js';

app.addHook('preHandler', rateLimitMiddleware);
```

### Evidence Storage

```typescript
import { EvidenceStorageService } from './services/evidenceStorageService.js';

const storage = new EvidenceStorageService(prisma);

// Store a pack
const stored = await storage.storeEvidencePack(
  pack,
  'org-1',
  'period-1',
  'user-1',
  requestId
);

// List packs
const packs = await storage.listEvidencePacks('org-1');

// Delete with audit
await storage.deleteEvidencePack('org-1', 'period-1', packId, 'user-1');
```

---

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `EVIDENCE_STORAGE_PATH` | `./var/evidence` | Evidence storage directory |

---

## Next Phase

**Phase O: Mock Connectors + Demo Parity + Scheduler**

Will add:
- Production-parity mock connectors
- Normalized event ingestion
- Deterministic demo scenario runner
- Scheduler for background jobs

---

## References

- **Rate Limit Middleware:** `apps/api-gateway/src/middleware/rateLimit.ts`
- **Evidence Storage:** `apps/api-gateway/src/services/evidenceStorageService.ts`
- **Archiver:** https://www.archiverjs.com/

---

**Phase N Status:** COMPLETE
**Build Status:** All tests passing (226 tests), type check clean
**Ready for:** Phase O implementation
