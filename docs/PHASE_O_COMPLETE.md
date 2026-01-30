# Phase O Complete: Mock Connectors + Demo Parity + Scheduler

**Completed:** 2026-01-31
**Tag:** v0.1.14-phase-o

## Summary

Phase O implements mock connectors for external data sources, a background task scheduler, and demo scenario infrastructure. This establishes the foundation for connector-based data ingestion and automated system maintenance.

## Components Implemented

### 1. Mock Connector Service
**File:** `apps/api-gateway/src/services/mockConnectorService.ts`

Normalizes external events from connectors into ledger entries:
- **Payroll events** → PAYROLL_GROSS (debit operating), PAYGW_WITHHELD (credit tax obligation)
- **Sales events** → SALES_REVENUE (credit revenue), GST_COLLECTED (credit tax obligation)
- **Bank events** → BANK_TRANSACTION (debit/credit based on direction)

Features:
- Idempotent processing via ledger entry `idempotencyKey`
- Period validation (must be OPEN status)
- Audit logging for scenario processing
- Account type mapping for proper ledger entry routing

### 2. Scheduler Service
**File:** `apps/api-gateway/src/services/schedulerService.ts`

In-memory task scheduler for background operations:
- Simple interval-based scheduling (`every5min`, `hourly`, `daily`)
- Task registration and lifecycle management
- Default tasks: idempotency cleanup, health check

Note: Production deployments should use a proper job queue (Bull, Agenda, etc.)

### 3. Demo Scenario Infrastructure

**Fixture files:**
- `fixtures/demo/v1/scenarios/payroll-q1-2026.json` - 6 payroll events
- `fixtures/demo/v1/scenarios/sales-q1-2026.json` - 6 sales/GST events

**CLI runner:**
- `scripts/demo-scenario.ts` - Process scenarios with filtering support
- Usage: `pnpm demo:scenario [filter]`

### 4. Test Coverage
- `mockConnectorService.test.ts` - 5 tests for event normalization, idempotency, period validation
- `schedulerService.test.ts` - 7 tests for task registration, execution, default tasks

## Event Types Supported

| Connector | Event Type | Ledger Entries Created |
|-----------|------------|------------------------|
| PAYROLL | PAYROLL_RUN | PAYROLL_GROSS, PAYGW_WITHHELD |
| SALES | INVOICE | SALES_REVENUE, GST_COLLECTED |
| BANK | BANK_TRANSACTION | BANK_TRANSACTION |

## Default Scheduled Tasks

| Task ID | Name | Schedule | Purpose |
|---------|------|----------|---------|
| cleanup-idempotency | Cleanup Expired Idempotency Records | Hourly | Remove expired records |
| health-check | System Health Check | Every 5 min | DB connectivity check |
| check-evidence-retention | Evidence Pack Retention | Daily | Retention enforcement (disabled) |

## Test Results

```
Total: 238 tests passing
- packages/shared: 131 tests
- apps/api-gateway: 107 tests
```

## Files Changed

### New Files
- `fixtures/demo/v1/scenarios/payroll-q1-2026.json`
- `fixtures/demo/v1/scenarios/sales-q1-2026.json`
- `apps/api-gateway/src/services/mockConnectorService.ts`
- `apps/api-gateway/src/services/mockConnectorService.test.ts`
- `apps/api-gateway/src/services/schedulerService.ts`
- `apps/api-gateway/src/services/schedulerService.test.ts`
- `scripts/demo-scenario.ts`

### Modified Files
- `package.json` - Added `demo:scenario` script

## Usage

### Run Demo Scenarios
```bash
# Run all scenarios
pnpm demo:scenario

# Run specific scenario type
pnpm demo:scenario payroll
pnpm demo:scenario sales
```

### Scheduler Integration
```typescript
import { SchedulerService } from './services/schedulerService.js';

const scheduler = new SchedulerService(prisma);
scheduler.createDefaultTasks();
scheduler.start();

// Run task immediately
const result = await scheduler.runTask('cleanup-idempotency');
```

## Next Phase

**Phase P: Demo docs + stress + edge-case harness + video mode**
- Demo documentation with walkthrough
- Stress testing harness
- Edge case test scenarios
- Video/presentation mode for demos
