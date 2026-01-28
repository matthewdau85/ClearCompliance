# Periods and Locking

## Period model
- Default: quarterly
- Optional: monthly
- Period boundaries must be explicit (start/end timestamps).

## Lock semantics
- When a period is locked:
  - No mutation to inputs that would affect obligations
  - No mutation to ledger entries in that period (except via explicit reopen/version bump)
  - Evidence packs are tied to the locked period state

## Reopen/version bump (recommended)
If you must change data after lock:
- Create a new period version (or explicit reopen action)
- Record audit event with reason and author
- Evidence pack must record:
  - prior pack reference
  - diff summary (what changed)
  - new hashes

## Demo requirement
- Seed fixtures with fixed dates
- Seed a known period that contains those dates
- Always show:
  - compute -> lock -> pack -> verify