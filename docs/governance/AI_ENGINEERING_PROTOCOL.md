# AI engineering operating system v1.0

Status: proposed for adoption; controls are procedural until verified in repository settings. Pilot: ClearCompliance, recovery issue #183. Reusable across repositories by substituting project constraints.

## Authority and roles

Owner sets outcomes, priorities, risk acceptance and budget. Engineering lead maps dependencies and architecture. Developer implements only approved issue scope. Independent reviewer uses a fresh context and checks diff against requirements, not developer assertions. Security reviewer checks trust boundaries, tenant isolation, secrets, dependencies and negative tests. Regulatory reviewer checks source-backed ATO DSP, TASA/TPB and privacy boundaries; cannot certify approval. QA reproduces tests and checks regressions. Release manager checks exact head and integration evidence, rollback and deployment authorisation. These are roles, not claims of separate humans or running agents. ChatGPT coordinates, Claude or another available model independently reviews, Codex/VS Code implements and executes locally; no paid API usage.

## Lifecycle and gates

1. Intake: create issue with outcome, non-goals, acceptance criteria, risks, dependencies, expected files and owner. Classify P0 security, P1 correctness/compliance, P2 feature, P3 polish.
2. Plan: fetch latest base and open PR inventory; identify overlapping paths, stacked dependencies, migrations and rollback. Record base SHA. Stop if another active branch owns same change.
3. Implement: branch from approved base; small conventional commits; tests alongside code; no unrelated refactors. During recovery no direct pushes to main/dev; do not create new feature PRs. Preserve existing branches.
4. Verify locally: inspect package scripts and pinned versions; use Git Bash on Windows for shell-based scripts. Run targeted tests then lint/typecheck/build and full suite as applicable. Record commands, environment, exit codes, counts and skipped tests. Use isolated synthetic database, never production. On 8GB hardware run sequentially; do not require Docker on local machine.
5. Review: draft PR linked to issue; provide diff, acceptance evidence, migration and rollback notes. Independent review findings classified blocking/high/medium/low with file and line evidence. Fix and retest; repeat until blocking findings resolved. No self-certification or invented reviewer sign-off.
6. CI: inspect allowance before dispatch; $0 additional spend. Cancel superseded runs for same PR/workflow, not unrelated branches or production deployments. Avoid push loops; batch reviewed changes. Required Test, Build and Security must pass on exact current head and integrated base as required. Skipped, missing, cancelled or stale results are not passes. Do not change required checks merely to merge. Diagnose failed job logs before retrying; if no steps/logs, check runner/billing/settings and reproduce locally.
7. Merge: verify current SHA, review disposition, dependencies, migrations and rollback. Owner approval or explicitly delegated bounded merge authority required; no bypass. Use repository-approved merge method; stacked PRs must be retargeted/rebased and reverified. Do not delete source branches before confirming preservation.
8. Release: separate approval, staging verification, migration plan and backup, smoke tests, monitoring and rollback. No live SBR or payment activation absent verified regulatory and technical gates. No deployment from this governance change.

## ClearCompliance recovery

Historical local baseline d7e5d69 passed 29 Nov 2026 with six webapp skips per HQ STATUS.md; not current-head CI evidence. #178 first, then security workstream including #180 (stacked), then #182 regulatory safeguards, then #179 assurance. #183 holds full backlog classification. Preserve fail-closed SBR, no BAS auto-pay, tenant scope, AI consent and data minimisation. Held plaintext TFN-drop migration remains held until prerequisites verified. No real TFNs, OAuth secrets or customer data in prompts, logs or tests. Do not claim ATO approval or legal compliance from a passing test.

## Owner dashboard and escalation

Use #183 as recovery queue; at most three active implementation PRs, only one CI recovery run at a time initially. Report weekly or on request: active PRs, blocked items, CI allowance, verified SHA, unresolved high-risk findings, next decision. Escalate immediately for suspected exposure, destructive migration, cost or scope change. Otherwise batch nonurgent questions. No background monitoring implied.

## Evidence and handoff

Record issue/PR links, base/head SHA, changed files, commands and actual results, independent review findings, risk/rollback, outstanding gates, next owner and next action. Keep HQ STATUS/HANDOFFS aligned without overwriting unrelated content. Existing CONTRIBUTING technical guidance remains; recovery branch/merge restrictions take precedence after adoption.

## Settings activation checklist (owner)

Verify main protection and available plan entitlements; require PRs and actual Test/Build/Security checks where supported, restrict bypass, review CODEOWNERS ownership before enabling, keep Actions overage at zero, least-privilege workflow permissions, protected production deployment where supported. If free plan lacks enforcement, use documented manual gates; never claim protection enabled without readback. Review concurrency in #178, not in this docs-only change.
