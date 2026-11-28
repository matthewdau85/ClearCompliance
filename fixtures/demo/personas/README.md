# Demo Personas

Four realistic demo businesses for the trial seed (`pnpm demo:seed:personas`):

| Persona | Organisation | ABN | PAYGW |
|---------|--------------|-----|-------|
| `sole-trader` | Jordan Smith Consulting | 11222333444 | No (GST only, no employees) |
| `cafe` | Corner Cafe Pty Ltd | 22333444555 | Yes (5 staff) |
| `tradie` | BuildRight Plumbing | 33444555666 | Yes (2 staff) |
| `online-seller` | PixelGoods Online | 44555666777 | Yes (GST, no employees) |

All data is synthetic and `demo_`-prefixed. Login (all demo users, password: `Demo123!`):
`owner@<persona>.demo.clearcompliance.local`.

## One base fixture + per-persona deltas

Each persona directory holds **only** a `persona.json` delta plus its own
`scenarios/`. The identity fixtures — organisation, users, accounts,
periods, config — are **derived** from the single canonical base in
`fixtures/demo/v1/` by `buildPersonaFixtures()` in
`apps/api-gateway/src/services/personaFixtures.ts`, and seeded via
`DemoSeedService.seedFixtures()`.

Previously each persona carried full copies of all five identity files.
The copies were near-identical (same account codes, same period dates,
same password hash) and drifted independently — e.g. the v1 files still
carry dangling `"$schema": "../../../schemas/…"` pointers (no `schemas/`
directory exists) while the persona copies had already dropped them.

Derivation rules:

- Every `demo_*` id is re-prefixed: `demo_acc_operating` becomes
  `<orgId>_acc_operating`; `lockedByUserId` is re-prefixed the same way.
- Only the OWNER and ADMIN users are kept (the base's MEMBER and
  REGULATOR users are not seeded for personas); email becomes
  `<local>@<persona>.demo.clearcompliance.local`; name becomes
  `<OrgName> Owner` / `<OrgName> Admin`; `passwordHash` is copied
  unchanged from the base user.
- Accounts and periods are copied verbatim apart from the id re-prefix.
- Config is the base config with `demo.organisationId`,
  `demo.defaultUserId` and `taxProfile.abn` replaced, plus any
  `taxProfile` overrides from the delta (only `sole-trader` overrides
  anything today: `paygwRegistered: false`).

## Why scenarios stay as per-persona files

Scenario event data is genuinely different per persona — different
amounts, dates and event counts (e.g. cafe Q1 sales: 3 events totalling
$260,700 vs the v1 demo's 6 events totalling $429,000; sole-trader and
online-seller have sales scenarios only, no payroll). Deriving them from
v1 would lose that data,
so `scenarios/` remains per-persona. Scenario `periodId`s already use the
persona's org-prefixed period ids and are unchanged by this refactor.

## Adding a persona

1. Add an entry to `PERSONAS` in `scripts/demo-seed-personas.ts`.
2. Create `fixtures/demo/personas/<key>/persona.json` (copy an existing
   one; only `key`, `organisation.id` / `.name` / `.abn` are required).
3. Add `fixtures/demo/personas/<key>/scenarios/*.json` as needed.
4. Add the expected derived output to
   `apps/api-gateway/src/services/personaFixtures.test.ts` and run the
   tests — derivation is covered by a test that asserts byte-equivalent
   output to the fixtures this refactor replaced.

## Usage

```bash
# Seed all four personas (identities + Q1 2026 scenarios)
pnpm demo:seed:personas

# Remove all demo_* orgs
pnpm demo:cleanup
```
