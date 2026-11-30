# Trial gates — the $0 closed technical trial, as code

## Why this exists

The trial framework (PR #125, docs) says in prose what the trial is:
$0, simulated money only, synthetic data first, then a read-only Xero
sandbox, never real TFNs / bank details / client names, no data leaving
Australia without consent, and no access before the participation
agreement is signed. Prose does not stop anyone. `packages/shared/src/trial/`
is the check the operator runs before access and before every trial run.

## What is in this PR (stakeholders 1, 2, 6)

- `trialScope.ts` — the scope gate: SIMULATION_MODE on, agreement signed,
  client consent where a sandbox client entity is involved, no offshore
  component without consent, no real identifiers, no real money, no real
  lodgement. Returns every violation; `assertTrialScope` throws.
- `killCriteria.ts` — the §5 success table and §7 kill criteria, fixed
  before day 1 and not rewritable mid-trial. One wrong BAS field fails
  criterion 1; a kill event stops the trial. `decideGoNoGo` implements
  the §6 rule: accuracy/leak/trust failures can never be "conditional".
- `onboarding.ts` — the week 1–2 gate: sign → demo → synthetic run, in
  order. Incomplete onboarding past week 2 slips the start; it does not
  start incomplete.
- `clientApproval.ts` — the client approves, the agent never approves
  their own work, and a trial approval NEVER authorises lodgement
  (scope `TRIAL_REVIEW_ONLY`). Standalone record type: it does not
  depend on PR #128's `PENDING_APPROVAL`/`APPROVED` BasReturn statuses
  (draft, unmerged); reconcile when #128 lands.
- `trialMetrics.ts` — instrumented metrics for the investor question:
  accuracy (independent comparisons only), median minutes saved
  (measured, never assumed — a slower trial is reported honestly),
  retention. No data → null + a named gap. No revenue, no users, no
  projections: there are no paying users in a $0 trial.

## What remains EXTERNAL (code cannot close these)

- The trial itself: recruiting 3+ agents, running it, the go/no-go
  review, the trial report (private, off-repo — it names participants).
- The four written legal opinions (see `docs/LEGAL_OPINIONS_REQUIRED.md`).
- The first paying revenue: a real sale after the trial, not a metric.
- The participation agreement (lawyer-reviewed version governs).

## Tests

`packages/shared/src/trial/trialGates.test.ts`,
`trialFlow.test.ts` — run with `pnpm --filter @clearcompliance/shared test`.
