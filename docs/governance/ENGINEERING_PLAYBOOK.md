# Owner quick-start

Start every task from an issue, not an open-ended implementation request. During recovery use #183 and #178 only until CI baseline is established.

## Implementation checklist

Read AGENTS.md and the engineering protocol. Work on issue [number] only. Inspect base SHA, existing PR overlaps and acceptance criteria. Present a bounded plan; implement on a dedicated branch, run targeted local checks and report exact outcomes. No direct push to main/dev, paid usage, deployment or merge. Stop for missing evidence or risk. Prepare draft PR and handoff.

## Independent review checklist

Review PR [number] at [head SHA] against issue and base. Inspect actual diff and tests independently. Identify correctness, security, privacy, regulatory, migration and regression findings with severity and file/line evidence. Do not assume tests ran. Return blocking findings and specific remediation; re-review changed head.

## Release checklist

Verify exact head, integrated base, actual Test/Build/Security outcomes, review findings, dependency order, rollback and owner approval. If any evidence missing, report BLOCKED. Do not merge or deploy without authority.

## Daily routine

Open #183, select highest-priority unblocked issue, agree the implementation scope, run local checks, obtain independent review, then consume CI allowance once for reviewed head. Prepare a short decision brief rather than opening more feature PRs.

## Handoff template

Issue/PR: ; base/head: ; scope: ; files: ; commands/results: ; review findings: ; risks/rollback: ; blocked gates: ; next action/owner: .
