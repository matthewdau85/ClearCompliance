# Demo Fixtures v1

Core identity and configuration fixtures for the ClearCompliance demo environment.

## Contents

| File | Description |
|------|-------------|
| `organisation.json` | Demo organisation (ClearCompliance Demo Pty Ltd) |
| `users.json` | Demo users (owner, admin, member) |
| `accounts.json` | Ledger accounts including designated tax accounts |
| `periods.json` | Fixed-date periods (Q4 2025 locked, Q1 2026 open) |
| `config.json` | Tax profile and configuration |

## IDs

All demo entity IDs are prefixed with `demo_` to prevent collision with production data:

- Organisation: `demo_org_clearcompliance_v1`
- Users: `demo_user_owner`, `demo_user_admin`, `demo_user_member`
- Accounts: `demo_acc_*`
- Periods: `demo_period_*`

## Fixed Dates

Periods use fixed dates to avoid "today drift":

- **Q4 2025**: 2025-10-01 to 2025-12-31 (LOCKED)
- **Q1 2026**: 2026-01-01 to 2026-03-31 (OPEN)

## Personas

The four demo personas (`fixtures/demo/personas/`) derive their identity
fixtures from this directory: each persona holds only a `persona.json`
delta, and `buildPersonaFixtures()` derives its organisation, users,
accounts, periods and config from these v1 files. See
`fixtures/demo/personas/README.md`. Scenario event data stays per-persona
(it is genuinely different per business).

## Usage

```bash
# Seed the demo environment
pnpm demo:seed

# This will:
# 1. Create/update demo organisation
# 2. Create/update demo users
# 3. Create/update demo accounts
# 4. Create/update demo periods
# 5. Print credentials for demo access
```

## Idempotency

The seed script is idempotent - running it multiple times produces the same result.
Existing demo entities are updated (upserted) rather than duplicated.

## Scenario Data

This fixture contains only core identities. Scenario data (ledger entries,
audit events, etc.) is generated in Phase O using the mock connectors.
