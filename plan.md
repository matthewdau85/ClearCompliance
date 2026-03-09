# Plan: AI Features Production Hardening

Fix all 9 identified blockers + minor issues to bring AI features from ~65% to production-ready.

---

## Phase 1: Critical — Database Migration (30 min)

### Step 1.1: Create `aiDataConsentAt` migration

**File:** `infra/prisma/migrations/20260307000000_add_ai_consent_column/migration.sql`

The `aiDataConsentAt` field exists in `schema.prisma` (line 286) but has no migration. Fresh deploys will crash on the consent flow.

```sql
-- Add AI cross-border data consent column to organisations table
-- Required for APP 8 compliance gating on AI features
ALTER TABLE "organisations" ADD COLUMN IF NOT EXISTS "aiDataConsentAt" TIMESTAMPTZ;
```

Run `npx prisma migrate resolve --applied 20260307000000_add_ai_consent_column` if the column already exists in dev.

---

## Phase 2: High Priority — API Reliability (3 hours)

### Step 2.1: Add `AbortController` timeout to `callClaudeAPI`

**File:** `apps/api-gateway/src/services/aiService.ts` (lines 726-756)

Replace bare `fetch()` with a 30-second timeout using `AbortController`:

```typescript
const CLAUDE_API_TIMEOUT_MS = 30_000;
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-5-20250929';

async function callClaudeAPI(...): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLAUDE_API_TIMEOUT_MS);
  try {
    const response = await fetch(ANTHROPIC_API_URL, {
      ...options,
      signal: controller.signal,
    });
    // ... existing logic
  } finally {
    clearTimeout(timeout);
  }
}
```

Also: make model name configurable via `CLAUDE_MODEL` env var instead of hardcoded.

### Step 2.2: Add retry with exponential backoff for 429/5xx

**File:** `apps/api-gateway/src/services/aiService.ts`

Wrap the fetch in `callClaudeAPI` with retry logic (max 2 retries, backoff 1s/2s) for transient errors (429, 500, 502, 503, 504). Non-retryable errors (400, 401, 403) throw immediately.

```typescript
const RETRYABLE_STATUS_CODES = [429, 500, 502, 503, 504];
const MAX_RETRIES = 2;

// Retry loop inside callClaudeAPI
for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
  const response = await fetch(...);
  if (response.ok) { /* return */ }
  if (!RETRYABLE_STATUS_CODES.includes(response.status) || attempt === MAX_RETRIES) {
    throw new Error(`Claude API error (${response.status}): ${await response.text()}`);
  }
  await new Promise(r => setTimeout(r, 1000 * 2 ** attempt)); // 1s, 2s
}
```

### Step 2.3: Add AI-specific rate limit

**File:** `apps/api-gateway/src/middleware/rateLimit.ts`

Add `ai` category to `RATE_LIMITS` (15 requests/min) and route detection in `getCategory`:

```typescript
// In RATE_LIMITS object (line ~178):
ai: { requests: 15, windowMs: 60000 },

// In getCategory function (line ~211), before the default return:
if (path.startsWith('/ai')) return 'ai';
```

---

## Phase 3: Medium Priority — Data Integrity (2 hours)

### Step 3.1: Fix anomaly dedup in `detectAnomalies`

**File:** `apps/api-gateway/src/services/aiService.ts` (lines 180-193)

Before creating new anomalies, delete unacknowledged anomalies from the current scan. This prevents duplicate accumulation while preserving acknowledged (reviewed) anomalies.

```typescript
// Before the "Store anomalies" loop (line 180):
// Clear previous unacknowledged anomalies to prevent duplicates on re-scan
await this.prisma.aiAnomalyAlert.deleteMany({
  where: { organisationId, acknowledged: false },
});
```

### Step 3.2: Fix `forecastBAS` N+1 query

**File:** `apps/api-gateway/src/services/aiService.ts` (lines 252-275)

Replace per-period `findMany` loop with single batch query (same pattern as `detectAnomalies`):

```typescript
// Replace the for loop (lines 252-275) with:
const allEntries = await this.prisma.ledgerEntry.findMany({
  where: { organisationId, periodId: { in: periods.map(p => p.id) } },
});
const entriesByPeriod = new Map<string, typeof allEntries>();
for (const entry of allEntries) {
  const list = entriesByPeriod.get(entry.periodId) ?? [];
  list.push(entry);
  entriesByPeriod.set(entry.periodId, list);
}

for (let i = 0; i < periods.length; i++) {
  const period = periods[i]!;
  const entries = entriesByPeriod.get(period.id) ?? [];
  // ... rest of aggregation logic unchanged
}
```

### Step 3.3: Add error recovery in `chat()`

**File:** `apps/api-gateway/src/services/aiService.ts` (lines 563-593)

Wrap the Claude API call in try/catch. On failure, save a fallback assistant message so the conversation isn't left in a broken state:

```typescript
// After storing user message (line 555):
try {
  const response = await callClaudeAPI(apiKey, systemPrompt, undefined, messages);
  await this.prisma.aiChatMessage.create({
    data: { organisationId, userId, sessionId, role: 'assistant', content: response },
  });
  return { role: 'assistant', content: response, context };
} catch (err) {
  const fallbackResponse = 'I encountered an error processing your request. Please try again. ' +
    'If the issue persists, the AI service may be temporarily unavailable.';
  await this.prisma.aiChatMessage.create({
    data: { organisationId, userId, sessionId, role: 'assistant', content: fallbackResponse },
  });
  return { role: 'assistant', content: fallbackResponse, context };
}
```

---

## Phase 4: Medium Priority — Input/Output Validation (1.5 hours)

### Step 4.1: Add Zod validation on Claude API responses

**File:** `apps/api-gateway/src/services/aiService.ts`

Define response schemas and validate AI output before using it:

```typescript
// Near top of file:
import { z } from 'zod';

const SearchFiltersSchema = z.object({
  periodIds: z.array(z.string()).nullable().optional(),
  entryTypes: z.array(z.string()).nullable().optional(),
  accountIds: z.array(z.string()).nullable().optional(),
  minAmountCents: z.number().nullable().optional(),
  maxAmountCents: z.number().nullable().optional(),
  description: z.string().optional(),
});

const CategorizeResponseSchema = z.object({
  entryType: z.string(),
  accountId: z.string().nullable().optional(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});
```

Apply in `naturalLanguageSearch` (line 370): `const filters = SearchFiltersSchema.parse(JSON.parse(response));`

Apply in `categorizeTransaction` (line 471): `return CategorizeResponseSchema.parse(JSON.parse(response));`

### Step 4.2: Fix `minAmountCents` falsy-zero bug

**File:** `apps/api-gateway/src/services/aiService.ts` (line 375)

```typescript
// Change from:
if (filters.minAmountCents || filters.maxAmountCents) {
// Change to:
if (filters.minAmountCents != null || filters.maxAmountCents != null) {
```

And similarly for the inner checks (lines 377, 379).

### Step 4.3: Fix `CategorizeRequestSchema` validation gaps

**File:** `apps/api-gateway/src/routes/ai.ts` (lines 33-38)

```typescript
const CategorizeRequestSchema = z.object({
  description: z.string().min(1).max(2000),        // Add max length
  amountCents: z.number().int(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),   // Add date format
  reference: z.string().max(500).optional(),        // Add max length
});
```

---

## Phase 5: Test Coverage (4 hours)

### Step 5.1: Add Claude API integration tests

**File:** `apps/api-gateway/src/services/aiService.test.ts`

Add a new `describe('Claude API integration')` block that mocks `global.fetch` to test:

1. **Successful API call** — mock fetch returning valid JSON, verify response parsed correctly
2. **API error (400)** — verify error thrown, no retry attempted
3. **API timeout** — mock AbortError, verify graceful error handling
4. **API retry (429)** — mock first call 429, second call success, verify retry works
5. **Invalid JSON from Claude** — verify fallback path triggered for search and categorize
6. **Chat error recovery** — verify fallback message saved when API fails

Also fix: restore `process.env.ANTHROPIC_API_KEY` in `afterEach` to prevent test pollution.

### Step 5.2: Add missing edge case tests

**File:** `apps/api-gateway/src/services/aiService.test.ts`

Add tests for:
- Anomaly dedup: verify `deleteMany` called before creating new anomalies
- Forecast confidence levels: test MEDIUM (3 periods) and LOW (2 periods)
- Categorize: GST/ATO keyword → BAS_PAYMENT, negative amount default → ADJUSTMENT
- Acknowledge not-found: verify error thrown
- Zero payroll gross (division by zero guard)

---

## Phase 6: Minor Fixes (30 min)

### Step 6.1: Fix latent `undefined` content in `callClaudeAPI`

**File:** `apps/api-gateway/src/services/aiService.ts` (line 736)

```typescript
// Change from:
messages: messages ?? [{ role: 'user', content: userMessage }],
// Change to:
messages: messages ?? [{ role: 'user', content: userMessage ?? '' }],
```

### Step 6.2: Add `.env.example` entry for `CLAUDE_MODEL`

**File:** `.env.example`

```
# Claude model for AI features (default: claude-sonnet-4-5-20250929)
# CLAUDE_MODEL=claude-sonnet-4-5-20250929
```

---

## Summary

| Phase | Scope | Time | Files Modified |
|-------|-------|------|----------------|
| 1 | Database migration | 30 min | 1 new migration file |
| 2 | API reliability (timeout, retry, rate limit) | 3 hr | `aiService.ts`, `rateLimit.ts` |
| 3 | Data integrity (dedup, N+1, error recovery) | 2 hr | `aiService.ts` |
| 4 | Input/output validation | 1.5 hr | `aiService.ts`, `ai.ts` |
| 5 | Test coverage | 4 hr | `aiService.test.ts` |
| 6 | Minor fixes | 30 min | `aiService.ts`, `.env.example` |
| **Total** | | **~11.5 hr** | **5 files modified, 1 new** |

### Files touched:
1. `infra/prisma/migrations/20260307000000_add_ai_consent_column/migration.sql` (NEW)
2. `apps/api-gateway/src/services/aiService.ts` (phases 2, 3, 4, 6)
3. `apps/api-gateway/src/routes/ai.ts` (phase 4)
4. `apps/api-gateway/src/middleware/rateLimit.ts` (phase 2)
5. `apps/api-gateway/src/services/aiService.test.ts` (phase 5)
6. `.env.example` (phase 6)

### Post-implementation verification:
- Run `npx prisma migrate deploy` to apply migration
- Run `npm test` to verify all tests pass (including new ones)
- Run `npm run build` to verify TypeScript compilation
- Run `npm run lint` to verify no lint errors
