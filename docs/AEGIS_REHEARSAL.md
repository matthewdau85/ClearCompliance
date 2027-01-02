# Aegis internal rehearsal

Use an isolated development checkout and a disposable synthetic database. Run the existing API with AEGIS_REHEARSAL=true and NODE_ENV=development. Start the webapp with VITE_AEGIS_REHEARSAL=true against that API. Sign in as a test user with ALLOCATION_CALCULATE access and open Dashboard. Avoid offline demo clients. Disable both flags and restart to remove the rehearsal. No migration is needed.

POST /allocations/rehearse accepts scenario, withdrawalCents (non-negative integer), decision and an optional reason code. It reads no customer records and makes no ledger writes. Never enter client data. The example uses selected GST and withholding inputs and excludes other BAS labels. The date is a snapshot date, not a filing deadline.

## Walkthrough

Use A$1,500 as the proposed withdrawal. Ask the director to explain the reserve before and after, identify missing inputs, then cancel, retain or simulate an override. The agent selector rehearses review on one screen. It grants no permission and records no authenticated approval.

| Case | Opening AUD | Estimate AUD | Projected gap AUD |
| --- | ---: | ---: | ---: |
| Fully funded | 9,000 | 7,400 | 0 |
| Underfunded | 5,300 | 7,400 | 3,600 |
| Corrected credits | 9,000 | 7,800 | 300 |
| Missing payroll | 9,000 | Unknown | Unknown |

Download the worksheet and run `node scripts/verify-aegis-rehearsal.mjs path/to/worksheet.json`. A pass checks arithmetic only. Alter the projected gap by one cent and confirm rejection. Record the revision, case, observed totals, completion, misunderstood warnings and defects in the existing trial log.

## Release decisions

1. Before external testing, run full CI and authenticated PostgreSQL tests across organisations, concurrent retries, failed audit insertion, system reversals and BAS payment permissions. Verify existing deployment failures, rollback, keyboard navigation and screen-reader announcements. Generic ledger POST now rejects REVERSAL. Check callers before merging. The validation endpoint still uses a positive magnitude and is not authorisation to post.
2. Reconcile this walkthrough with CLOSED_TECHNICAL_TRIAL.md. Confirm operator, consent, reviewer independence and simulation controls. After outreach approval target five practitioner conversations, four completed walkthroughs, three identifying the same gap and two written expressions of interest. Stop for any material calculation error.
3. Before a paid pilot require reviewed terms, privacy, TPB scope, integration rights, Australian hosting, restore tests, access review, support, refunds and billing. Test A$150 once only after approval. A worksheet cannot substitute for signed evidence or a real approval workflow.
4. Before public release require two complete reporting cycles across at least two participants, measured support costs, repeat demand, approved claims and a verified rollback. Keep banking, lodgement and personalised legal risk assessments outside this release pending separate approvals.

## PostgreSQL regression test

Use a dedicated disposable PostgreSQL database named `aegis_rehearsal` on localhost with `schema=public` (historical migrations depend on public). Set `AEGIS_TEST_DATABASE_URL` and `DATABASE_URL` to that same dedicated URL in an isolated test shell; set `NODE_ENV=test`. Generate Prisma Client, run `pnpm exec prisma migrate deploy --schema=infra/prisma/schema.prisma` and verify migrate status before running `pnpm --filter @clearcompliance/api-gateway exec vitest run src/routes/ledgerPostgres.integration.test.ts`. An absent test URL skips the suite, not a pass. The fixture rejects unrecognised database names. Preserve failures for diagnosis; stop the disposable server when testing finishes. The prior schema-only rehearsal is not equivalent to deployed migrations.

The test signs temporary tokens, runs Fastify hooks and exercises the posting, withdrawal validation and rehearsal routes. It injects an exception immediately after the audit insert and checks rollback. Three identical concurrent posts must return a single entry ID. Two distinct concurrent posts must both persist. The test also checks the audit chain. It does not boot the deployment stack or prove the migration history. The ledger service relies on PostgreSQL READ COMMITTED isolation for cache visibility after waiting on the organisation audit lock.
