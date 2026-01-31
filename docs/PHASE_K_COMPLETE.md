# Phase K: Config Schema Validation Fail-Fast - COMPLETE

**Completion Date:** 2026-01-30
**Phase:** K (11th of 16 phases, A-P)

---

## Overview

Phase K implements configuration validation with fail-fast semantics. All environment variables are validated at startup using Zod schemas, ensuring the server never starts with invalid configuration.

---

## What Was Built

### 1. Configuration Schema

**File:** `packages/shared/src/config/schema.ts`

| Schema | Description |
|--------|-------------|
| `ServerConfigSchema` | host, port, logLevel |
| `DatabaseConfigSchema` | DATABASE_URL |
| `SecurityConfigSchema` | CONNECTOR_SECRET_KEY validation |
| `FeatureFlagsSchema` | DEMO_MODE toggle |
| `AppConfigSchema` | Complete application config |

**Environment Variables:**

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `NODE_ENV` | enum | development | development, test, production |
| `HOST` | string | 0.0.0.0 | Server bind address |
| `PORT` | number | 3000 | Server port (1-65535) |
| `LOG_LEVEL` | enum | info | fatal, error, warn, info, debug, trace, silent |
| `DATABASE_URL` | string | - | Prisma database connection URL |
| `CONNECTOR_SECRET_KEY` | hex(64) | - | AES-256 encryption key |
| `DEMO_MODE` | boolean | false | Enable demo features |

### 2. Configuration Loader

**File:** `packages/shared/src/config/loader.ts`

**Functions:**

| Function | Description |
|----------|-------------|
| `loadConfig(env)` | Load and validate config, throws on error |
| `loadConfigOrExit(env)` | Load config or exit process with formatted errors |
| `requireConfig(value, feature, envVar)` | Assert required config at point of use |

### 3. Server Integration

**File:** `apps/api-gateway/src/server.ts`

The server now validates configuration at startup:

```typescript
import { loadConfigOrExit } from "@clearcompliance/shared";

// Load and validate configuration (fail-fast on invalid config)
const config = loadConfigOrExit();

const app = Fastify({
  logger: { level: config.server.logLevel }
});

await app.listen({ host: config.server.host, port: config.server.port });
```

---

## Fail-Fast Behavior

When configuration is invalid, the server outputs a detailed error and exits:

```
============================================================
CONFIGURATION ERROR
============================================================
Configuration validation failed:

  CONNECTOR_SECRET_KEY (security.connectorSecretKey):
    Must be 64-character hex string (32 bytes)
    Received: "invalid-key"

  PORT (server.port):
    Number must be less than or equal to 65535
    Received: 99999

============================================================
Server startup aborted due to configuration errors.
============================================================
```

---

## Test Coverage

### Before Phase K
- **Shared package:** 95 tests
- **API gateway:** 82 tests
- **Total:** 177 tests

### After Phase K
- **Shared package:** 107 tests (+12)
- **API gateway:** 82 tests (unchanged)
- **Total:** 189 tests (+12)

### New Tests (loader.test.ts - 12 tests)

- Load config with defaults
- Load config from environment
- Validate connector secret key format
- Reject invalid connector secret key
- Reject invalid port number
- Reject invalid log level
- Reject invalid NODE_ENV
- Coerce port string to number
- Coerce boolean strings (true, 1, 0, false)
- Format errors for console output
- requireConfig returns value when defined
- requireConfig throws when undefined

---

## Files Added/Modified

### New Files (4)
1. `packages/shared/src/config/schema.ts` - Zod configuration schemas
2. `packages/shared/src/config/loader.ts` - Config loader with fail-fast
3. `packages/shared/src/config/index.ts` - Module exports
4. `packages/shared/src/config/loader.test.ts` - 12 tests

### Modified Files (2)
1. `packages/shared/src/index.ts` - Export config module
2. `apps/api-gateway/src/server.ts` - Use validated config

**Total:** 6 files (4 new, 2 modified)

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
   - 107 tests passed (shared package)
   - 82 tests passed (api-gateway)
   - 189 total tests passing
```

---

## Key Design Decisions

### 1. Zod for Schema Validation

**Chosen:** Use Zod schemas for config validation

**Rationale:**
- Consistent with existing Zod usage in contracts
- Type-safe configuration
- Excellent error messages
- Composable schemas

### 2. Fail-Fast Semantics

**Chosen:** Exit process on invalid config

**Rationale:**
- No partial startup with missing config
- Clear error messages at startup
- Prevents runtime surprises
- Standard practice for production services

### 3. Boolean String Parsing

**Chosen:** Custom transformer for 'true', '1', 'yes' / 'false', '0', 'no'

**Rationale:**
- z.coerce.boolean() treats any non-empty string as true
- Environment variables are always strings
- '0' and 'false' should mean false

### 4. Optional vs Required Config

**Chosen:** Most config has defaults, security keys are optional

**Rationale:**
- Server can start for health checks without all config
- Security features validate at point of use
- Better developer experience for local development

---

## Usage Examples

### Startup with Valid Config

```bash
export HOST=0.0.0.0
export PORT=3000
export LOG_LEVEL=info
export CONNECTOR_SECRET_KEY=$(openssl rand -hex 32)

pnpm dev
# Server starts successfully
```

### Startup with Invalid Config

```bash
export PORT=99999  # Invalid port
export LOG_LEVEL=verbose  # Invalid log level

pnpm dev
# CONFIGURATION ERROR
# Server startup aborted
```

### Runtime Config Check

```typescript
import { requireConfig, loadConfig } from '@clearcompliance/shared';

const config = loadConfig();

// Lazy check at point of use
const key = requireConfig(
  config.security.connectorSecretKey,
  'Connector encryption',
  'CONNECTOR_SECRET_KEY'
);
```

---

## Next Phase

**Phase L: RBAC + Tenancy Hardening + Regulator UX**

Will add:
- Role-based access control implementation
- Tenancy boundary hardening
- Separate /regulator route tree with UX semantics
- JWT/real auth (if needed for MVP)

---

## References

- **Zod Documentation:** https://zod.dev
- **Config Module:** `packages/shared/src/config/`
- **Server:** `apps/api-gateway/src/server.ts`

---

**Phase K Status:** COMPLETE
**Build Status:** All tests passing (189 tests), type check clean
**Ready for:** Phase L implementation
