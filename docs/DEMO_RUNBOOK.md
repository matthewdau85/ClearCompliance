# Demo Runbook (MVP)

## Goal
Demonstrate a fully mocked app that behaves like the production design intent:
- Setup gating
- Period selection (quarterly default, monthly optional)
- Deterministic ledger + obligations
- Evidence pack generation tied to locked period
- Evidence verification
- Regulator read-only access token flow

## Deterministic dates
Use explicit fixture dates that sit inside the seeded period.
Never use "today"-relative fixtures.

## One-click demo mode (MVP)
Eventually: pnpm demo:up
MVP now: a scripted runbook is sufficient.

## Suggested demo flow
1) Login (demo user)
2) Setup wizard completes tenant profile
3) Dashboard shows current period (seeded)
4) View obligations and ledger recompute
5) Lock period
6) Generate evidence pack
7) Verify evidence pack (CLI)
8) Open regulator mode (token)

## Stress testing (MVP)
- Rerun seed and confirm idempotency
- Attempt duplicate submissions with same idempotency key
- Attempt cross-tenant access and confirm 403/404
- Lock period and confirm immutability
- Verify evidence pack checksums

## Edge cases to demonstrate
- Period rollover
- Lock/reopen behavior (predictable)
- Missing connector events -> obligations still deterministic (with empty inputs)
- Redaction in stored responses
