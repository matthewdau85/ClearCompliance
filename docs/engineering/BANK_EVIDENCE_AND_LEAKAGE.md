# Bank evidence and leakage detection — the "zero leakage" proof

## Why this exists

A bank deciding whether to hold segregated trust money asks one
question: can money leave without being seen? The trust-account
number used to be three plain strings in organisation settings — a
bare assertion anyone could type. A funding used to be a bare ledger
entry — money "set aside" with no bank transfer shown, checked, or
even claimed. This PR replaces both with proof, and adds the
reconciliation that closes the loop.

## What is in this PR (stakeholder 8)

Gap-4 / banking work, landed here with its tests (see "Coordination"):

- `packages/shared/src/banking/linkedBankAccount.ts` — LinkedBankAccount
  contracts: BSB/account validation, legal-holder name, purpose,
  verification lifecycle (nothing unverified may be used for payments),
  masked last-4 only on every read surface.
- `packages/shared/src/banking/bankEvidence.ts` — funding requires bank
  evidence (statement line / micro-deposit / Basiq-CDR match), verified
  against THIS funding (amount, account, date) before anything posts.
- `packages/shared/src/banking/debtorIdentity.ts` — fail-closed debtor
  identity (real legal name, forbidden placeholders rejected).
- `apps/api-gateway/src/services/linkedBankAccountService.ts` (+ route
  `routes/linkedBankAccounts.ts`) — full BSB/account stored ONLY as an
  AES-256-GCM blob; plaintext decrypted only inside verification
  matching and evidence checks, then discarded.
- `apps/api-gateway/src/services/trustAccountFundingService.ts` — the
  funding gate: verified account, then verified evidence, then post —
  in that order, failing closed. Evidence is still required in
  simulation mode: a simulated ledger that can be funded without
  evidence teaches the wrong thing.
- `apps/api-gateway/src/services/basiqBankFeedService.ts` — the bank
  feed the reconciliation reads.
- `infra/prisma/migrations/20261129000000_linked_bank_accounts/` (SQL,
  gap-4) + the `LinkedBankAccount` model + enums added to
  `infra/prisma/schema.prisma` by this PR (the schema patch the
  migration references as `03-prisma-linked-bank-account.patch`).
  `packages/shared/src/index.ts` now exports `./banking/index.js`, which
  the services and route import.

New in this PR:

- `packages/shared/src/banking/leakageDetection.ts` — the
  reconciliation: fundings vs bank feed. Findings: funding without
  evidence, evidence amount mismatch, evidence reused across two
  fundings, cross-account movement, funding from an unverified /
  suspended account, bank movement with no funding. `zeroLeakageReport`
  states funded accounts (recorded) against the bank's target of 100.
- `packages/shared/src/banking/leakageAlerts.ts` — every finding raises
  exactly one alert (CRITICAL, HIGH for unrecorded movements),
  deduplicated by finding identity.

## Coordination

The banking contracts, the three services, the route, the migration
SQL and their tests are gap-4/connector-agent work (28 Nov, un-PR'd
patches under `~/workspace/cc-gap-closure/patches-2026-11-29/files/`),
landed verbatim except: the schema model (written here to match the
migration SQL), the shared-index export (needed by the services'
imports), and the two leakage lines in `banking/index.ts`. If gap 4
opens its own PR first, this PR should be rebased onto it and the
overlap dropped.

## What remains EXTERNAL

- The bank proof itself: 100 active funded segregated accounts with
  zero leakage. That needs 100 real funded accounts and a real bank
  feed. Zero findings over zero accounts is reported as "nothing
  checked", not as "zero leakage".
- A bank agreement / account opening (commercial, not code).

## Tests

`packages/shared/src/banking/*.test.ts`,
`apps/api-gateway/src/services/{linkedBankAccountService,basiqBankFeedService,trustAccountFundingService}.test.ts`
— run with `pnpm --filter @clearcompliance/shared test` and
`pnpm --filter @clearcompliance/api-gateway test`.
