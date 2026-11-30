# Practice dashboard, practice reporting, RBAC, plain-language BAS

## Why this exists

Two different readers need the same BAS output in different forms.
An accountant/bookkeeper does not have one business; they have a book
of clients, each with its own BAS, due date, and state — and they need
to see, at a glance, which clients are due, stuck, or blocked, without
seeing another practice's clients. A small business owner does not
read BAS labels; they read "how much do I owe, for what, and by when"
— and every unexplained code (G1, 1A, W4, T9, label 9) is a reason to
distrust the figure. This PR is both slices.

## What is in this PR (stakeholders 4, 5)

- `packages/shared/src/practice/practiceDashboard.ts` — multi-client
  rollup: counts by state, due-soon (7 days), overdue, blocked,
  awaiting-client, and the total payable — null (not zero) when any
  unlodged return's amount is unknown. Same inputs, same counts as
  the report, so the two can never disagree.
- `packages/shared/src/practice/practiceReporting.ts` — the printable
  report: one row per client, sorted by due date, unknown amounts
  listed, not silently zeroed.
- `packages/shared/src/practice/practiceRbac.ts` + the capability-map
  edit (`rbac/capabilities.ts`: `practice:client:read`,
  `practice:report:read`, `practice:client:manage`) — role capability
  AND client scope. OWNER/ADMIN see any client of the practice; AGENT
  sees granted clients only; MEMBER sees only their own client;
  REGULATOR_READONLY gets no practice access. Route wiring (calling
  `hasCapability` first, then `canAccessClient`) is a follow-up at the
  route layer.
- `packages/shared/src/plainLanguage/basSummary.ts` — the BAS-
  calculator slice only: each figure explained in one plain line, a
  set-aside view (what to keep, for which bill, by when), and a jargon
  check that fails a summary shipping with an unexplained technical
  term. The glossary follows the calculator's own field mapping
  (`basService.ts`); re-check against PR #121 (ATO-correct label
  mapping, draft) before showing it to a real business.

## What this deliberately does NOT claim

The plain-language summary carries, on every view, the disclaimer:
"This is a calculator summary only. … It does not promise your money
is safe or set aside." The money-safety promise is not made here and
is not code's to make — it is the bank proof (strand 10, PR 5) plus
the legal opinions. A small business can say yes to the calculator
slice today; it cannot yet say yes to the money-safety promise.

## Tests

`packages/shared/src/practice/practice.test.ts`,
`packages/shared/src/plainLanguage/basSummary.test.ts` — run with
`pnpm --filter @clearcompliance/shared test`.
