# Repository cleanup and recovery

**Initial cleanup snapshot:** 11 December 2026 AEST, before subsequent recovery commits. **Scope:** repository presentation and backlog organisation.

The live recovery queue is [issue #183](https://github.com/matthewdau85/ClearCompliance/issues/183).
This file organises existing work; it does not approve a merge, close a PR or
establish security, regulatory or production readiness.

## Verified initial snapshot and boundaries

- Main: `d7e5d698255ddeb343d94dc96e2365832071d433`, dated 29 November.
- GitHub returned 68 open PRs in one `state=open&per_page=100` response. All 68
  appear below, including stacked branches and dependency updates.
- Exact-head PR workflow queries on 11 December: #178 and #182 have Test/Build/Security
  failures; #184 and #187 have Build success with Test/Security failures; #188 has
  Test/Build/Security failures. #180 returned no runs from the filtered endpoint:
  unknown, not a pass. These summaries do not prove each failure's cause.
- The inventory and #184 CI summaries describe its pre-cleanup head `7877aab`.
  Adding this documentation changes that head and requires new CI/review evidence;
  the recorded Build success cannot be reused for the resulting commit.
- HQ_Shared STATUS, modified 10 December, reports a green local suite on 29 November
  at `d7e5d69`, with six webapp skips. That report is historical and was not rerun here.
- Job-step/log excerpts in the development desk were captured 3 December. Keep
  those distinct from current run summaries.
- Proposed controls in unmerged PRs are not capabilities of main. Sydney Bedrock
  work in #188, for example, does not establish Australian-only production processing.
- Branch protection, deployment-account settings, CI allowance, Windows checkout,
  real-database tests and external sign-offs were not verified in this cleanup.

## Later recovery and completion evidence

The initial metadata below is retained as historical evidence, including original
head/base SHAs. Later repairs and results are recorded in the [CI recovery record](../operations/CI_RECOVERY_2026-12-11.md)
and [current organisation handoff](../organisation/HANDOFFS.md). Use live exact-head
checks for review. Main was subsequently read back as unprotected; CodeQL upload
requires unavailable account settings access. Neither setting is claimed enabled.

## CI capability check - 11 December

The owner authorised a retry of the failed Test jobs for #178. Run
[46383370752, attempt 4](https://github.com/matthewdau85/ClearCompliance/actions/runs/46383370752)
started successfully on head `279958554817ff84d5ac3249e501750db439b184`
(synthetic merge checkout `4725e6d496ee1250c092473bcccdefe16db6b863`).
Lint (including type and formatting checks), Commit Lint, Unit Tests and
Integration Tests passed. API E2E completed with 30 passed and 19 failed;
the browser E2E job was still running at this observation. One captured API
error is a duplicate BAS draft for the selected period; do not attribute all
19 failures to that error. Actual execution and accessible logs are restored,
but the Test workflow is not a pass and Build/Security were not rerun here.

The 68-PR snapshot predates category labels added in this cleanup. Its original
labels are historical; all 68 received an existing workstream label, additively.

## Work sequence

| Workstream                         | Disposition                                   | Evidence required before advancing                                                           |
| ---------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------- |
| CI recovery, #178                  | First implementation priority                 | Exact-head Test, Build and Security with accessible diagnostics; preserve required checks    |
| Tenant writes, #180                | Stacked on #178                               | Verify new base after integration; tenant-negative tests and separate OAuth/PKCE review      |
| Regulatory containment, #182       | Recovery priority after a dependable baseline | SBR containment, payment boundaries and isolated migration/service tests; independent review |
| Governance/presentation, #184      | Draft documentation review                    | Link/content checks and independent review; no application changes                           |
| Other security and regulatory work | Hold for overlap review                       | Resolve shared paths and migration conflicts before rebase or consolidation                  |
| Tax, features, UX and dependencies | Preserve for sequenced review                 | Source-backed correctness and compatibility evidence after core recovery                     |

At most three implementation workstreams remain active under #183. This document
adds no new implementation PR and does not weaken CI or release gates.

## Dependencies and overlap decisions

- #180 and #177 target #178's branch, not main. Merging into a feature branch does
  not mean the change is on main.
- Closed #181 was merged into #179's assurance branch. It is excluded from the
  open inventory and must not be counted as a main-branch release.
- The learning chain is #159 -> #160 -> #161 -> #162 -> #163.
- The tax chain includes #135 -> #142 -> #146 and #135 -> #167; #164 -> #168.
- Review #145/#169/#174 together for TFN/RLS/ledger overlap. The plaintext TFN-drop
  migration stays held until the refactor, data and staging prerequisites are proven.
- Review #143/#154/#172 for redaction overlap, #173/#188 for AI data-path overlap,
  and #128/#133/#151/#168/#182 for conflicting lodgement/payment assumptions.
- Similar titles or touching the same files do not prove duplication. Before
  closing anything as superseded, compare the full patch with the replacement,
  preserve unique changes/tests, record the replacement and retain source history.
- Major dependency upgrades require explicit compatibility review. Age alone is
  not grounds to merge or discard them. Dependabot success is not application CI.

## Complete open-PR register

Workstreams follow #183, with #184 governance, #187 dependencies and #188 AI
residency added. Classification is based on metadata and existing recovery
planning; it is not a line-by-line code review. Current heads can move.
The [machine-readable inventory](recovery/pr-inventory-2026-12-11.json) preserves
full head/base SHAs, dates, draft states and original labels from the capture.

| PR                                                               | Workstream                             | Title                                                                                                           | Base                              | Head      | Disposition                          |
| ---------------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------- | --------- | ------------------------------------ |
| [#188](https://github.com/matthewdau85/ClearCompliance/pull/188) | AI data residency                      | feat(ai): one canonical Bedrock client (Sydney au only) — item 4                                                | `main`                            | `b7b6fd1` | Held for sequenced review            |
| [#187](https://github.com/matthewdau85/ClearCompliance/pull/187) | Infrastructure and dependencies        | chore(deps): bump the minor-and-patch group across 1 directory with 26 updates                                  | `main`                            | `292c3bb` | Held for sequenced review            |
| [#184](https://github.com/matthewdau85/ClearCompliance/pull/184) | Governance and repository presentation | docs(governance): adopt AI engineering operating system                                                         | `main`                            | `7877aab` | Draft governance review              |
| [#182](https://github.com/matthewdau85/ClearCompliance/pull/182) | Regulatory safeguards                  | fix(compliance): contain SBR and enforce tax-service boundaries                                                 | `main`                            | `ee4dfa2` | Active recovery; blocked on evidence |
| [#180](https://github.com/matthewdau85/ClearCompliance/pull/180) | Security                               | fix(security): enforce tenant scope on connector writes                                                         | `fix/ci-baseline-2026-11-30`      | `cf3dcaa` | Active recovery; blocked on evidence |
| [#179](https://github.com/matthewdau85/ClearCompliance/pull/179) | Assurance                              | docs(assurance): define ATO DSP and secure connector readiness                                                  | `main`                            | `2f6d560` | Held for sequenced review            |
| [#178](https://github.com/matthewdau85/ClearCompliance/pull/178) | CI recovery                            | ci: restore a usable verification baseline                                                                      | `main`                            | `2799585` | CI first                             |
| [#177](https://github.com/matthewdau85/ClearCompliance/pull/177) | Assurance                              | docs(security): initial security and delivery audit                                                             | `fix/ci-baseline-2026-11-30`      | `790740a` | Held for sequenced review            |
| [#176](https://github.com/matthewdau85/ClearCompliance/pull/176) | Infrastructure and dependencies        | docs(cull): delete stale tradie demo fixture files (periods.json, users.json)                                   | `main`                            | `23daa35` | Held for sequenced review            |
| [#175](https://github.com/matthewdau85/ClearCompliance/pull/175) | UX and education                       | fix(learn): correct BAS W5 total quiz answer and FY26 SG rate to 12%                                            | `main`                            | `0003a30` | Held for sequenced review            |
| [#174](https://github.com/matthewdau85/ClearCompliance/pull/174) | Security                               | fix(security): per-org advisory lock in LedgerService.postEntry + tampered-changes negative test                | `main`                            | `03932cc` | Held for sequenced review            |
| [#173](https://github.com/matthewdau85/ClearCompliance/pull/173) | Security                               | fix(security): flag the Anthropic US AI path, strip TFN-like patterns before any AI call                        | `main`                            | `09115c1` | Held for sequenced review            |
| [#172](https://github.com/matthewdau85/ClearCompliance/pull/172) | Security                               | fix(security): nested log redaction, email off console.log, Sentry body-PII scrub                               | `main`                            | `979305c` | Held for sequenced review            |
| [#171](https://github.com/matthewdau85/ClearCompliance/pull/171) | Security                               | fix(security): remove default secrets, close the staging header-auth bypass, fail-closed rate limiting          | `main`                            | `526531d` | Held for sequenced review            |
| [#170](https://github.com/matthewdau85/ClearCompliance/pull/170) | Security                               | fix(security): split TFN and connector-secret keys, rotation runbook, last-4 masking                            | `main`                            | `c4f9cf3` | Held for sequenced review            |
| [#169](https://github.com/matthewdau85/ClearCompliance/pull/169) | Security                               | fix(security): RLS coverage for the 12 unprotected tenant tables + fail-closed path                             | `main`                            | `8c54a8c` | Held for sequenced review            |
| [#168](https://github.com/matthewdau85/ClearCompliance/pull/168) | Regulatory safeguards                  | feat(tax): held-money one-way guard — close BAS-payment, import and REVERSAL bypasses                           | `tax/g1-paygw`                    | `6e5d1f1` | Held for sequenced review            |
| [#167](https://github.com/matthewdau85/ClearCompliance/pull/167) | Tax engine                             | feat(tax): SIC rates + harden GIC endpoint (stacked on #135)                                                    | `gap2/gic`                        | `b429c22` | Held for sequenced review            |
| [#166](https://github.com/matthewdau85/ClearCompliance/pull/166) | Tax engine                             | feat(tax): FTL penalty unit $364 from 1 Jul 2026, single source of truth                                        | `main`                            | `85bdc57` | Held for sequenced review            |
| [#165](https://github.com/matthewdau85/ClearCompliance/pull/165) | Tax engine                             | feat(tax): Payday Super / new SGC regime                                                                        | `main`                            | `712b1f9` | Held for sequenced review            |
| [#164](https://github.com/matthewdau85/ClearCompliance/pull/164) | Tax engine                             | feat(tax): G1/G11 unclassified warning + lodge block; fix PAYGW table lookup                                    | `main`                            | `ea46c83` | Held for sequenced review            |
| [#163](https://github.com/matthewdau85/ClearCompliance/pull/163) | UX and education                       | feat(learn): Markdown lesson rendering, OWNER-only Load Courses, working BAS tooltips, no-quiz Mark as Read     | `fix/clearlearn-global-search`    | `5734d98` | Held for sequenced review            |
| [#162](https://github.com/matthewdau85/ClearCompliance/pull/162) | UX and education                       | feat(search): global search over help + Learn; GlobalSearch renders new result types                            | `fix/clearlearn-help-pages`       | `96110df` | Held for sequenced review            |
| [#161](https://github.com/matthewdau85/ClearCompliance/pull/161) | UX and education                       | fix(help): missing help pages, Profile entry, BAS deadlines, honest lodgement wording, real version             | `fix/clearlearn-content-review`   | `d0ddfc1` | Held for sequenced review            |
| [#160](https://github.com/matthewdau85/ClearCompliance/pull/160) | UX and education                       | feat(learn): review metadata, Payday Super course, 2026-27 lesson (21 courses / 66 lessons)                     | `fix/clearlearn-quiz-certificate` | `ebdc61b` | Held for sequenced review            |
| [#159](https://github.com/matthewdau85/ClearCompliance/pull/159) | UX and education                       | fix(learn): stop awarding 100% for unassessed lessons; certificate title + PDF + public verify                  | `main`                            | `caa50a0` | Held for sequenced review            |
| [#158](https://github.com/matthewdau85/ClearCompliance/pull/158) | Infrastructure and dependencies        | chore(deploy): one deploy path — Terraform staging; freeze k8s/Docker/Oracle                                    | `main`                            | `6461059` | Held for sequenced review            |
| [#157](https://github.com/matthewdau85/ClearCompliance/pull/157) | Tax engine                             | feat(paygw): STP Phase 2 residency-aware withholding scales                                                     | `main`                            | `e869c00` | Held for sequenced review            |
| [#156](https://github.com/matthewdau85/ClearCompliance/pull/156) | Tax engine                             | fix(bas): correct PAYG instalment T-label mapping (T3/T4/T7/T8/T9/T11/5A)                                       | `main`                            | `850ae90` | Held for sequenced review            |
| [#155](https://github.com/matthewdau85/ClearCompliance/pull/155) | Tax engine                             | feat(fbt): per-benefit taxable-value computation (ATO methods)                                                  | `main`                            | `8d91736` | Held for sequenced review            |
| [#154](https://github.com/matthewdau85/ClearCompliance/pull/154) | Security                               | fix(gap4): extend pino log redaction to bank/card/secrets and nested TFN paths                                  | `main`                            | `86e5a69` | Held for sequenced review            |
| [#153](https://github.com/matthewdau85/ClearCompliance/pull/153) | Tax engine                             | feat(tax): ATO-verified 2025-26 fuel tax credit rates, date-banded                                              | `main`                            | `09c83a1` | Held for sequenced review            |
| [#152](https://github.com/matthewdau85/ClearCompliance/pull/152) | UX and education                       | [draft] design/ux gap 2: discoverable Simple/Full toggle; Settings & connections + Regulator nav groups         | `main`                            | `a1ca15e` | Held for sequenced review            |
| [#151](https://github.com/matthewdau85/ClearCompliance/pull/151) | Regulatory safeguards                  | feat(compliance): TPB/AFSL/AML gates, APP 8 consent, regulator audit trail, EVTE/PVT readiness, lodgement trail | `main`                            | `bd854f7` | Held for sequenced review            |
| [#149](https://github.com/matthewdau85/ClearCompliance/pull/149) | Tax engine                             | feat(tax): Medicare family/dependant thresholds, verified 2025-26 figures                                       | `main`                            | `366c022` | Held for sequenced review            |
| [#148](https://github.com/matthewdau85/ClearCompliance/pull/148) | Business functionality                 | feat(banking): linked bank account + bank evidence + leakage detection/alerts                                   | `main`                            | `9727726` | Held for sequenced review            |
| [#147](https://github.com/matthewdau85/ClearCompliance/pull/147) | Tax engine                             | fix(tax): consolidate SGC to one implementation, wire into TaxType/service                                      | `main`                            | `0291b51` | Held for sequenced review            |
| [#146](https://github.com/matthewdau85/ClearCompliance/pull/146) | Tax engine                             | feat(paygw): Schedule 1 Scales 3/4/5/6 and working holiday makers                                               | `gap2/au-2026`                    | `48e709b` | Held for sequenced review            |
| [#145](https://github.com/matthewdau85/ClearCompliance/pull/145) | Security                               | fix(gap4): DB-enforce TFN paths via RLS transaction, drop plaintext TFN column                                  | `main`                            | `f30a5b6` | Held for sequenced review            |
| [#144](https://github.com/matthewdau85/ClearCompliance/pull/144) | UX and education                       | [draft] design/ux gap 1: Workflow is the default landing for AGENT/OWNER; Dashboard becomes the SME view        | `main`                            | `539dbff` | Held for sequenced review            |
| [#143](https://github.com/matthewdau85/ClearCompliance/pull/143) | Security                               | feat(security): audit-log redaction, tenant isolation, MFA gate, pen-test-ready config                          | `main`                            | `7e9d11c` | Held for sequenced review            |
| [#142](https://github.com/matthewdau85/ClearCompliance/pull/142) | Tax engine                             | feat(plugins): Australia 2026-27 tax year plugin (au-2026)                                                      | `gap2/gic`                        | `3ed3fe4` | Held for sequenced review            |
| [#141](https://github.com/matthewdau85/ClearCompliance/pull/141) | Business functionality                 | feat(practice): multi-client dashboard, practice reporting, RBAC + plain-language BAS summary                   | `main`                            | `23fa7d2` | Held for sequenced review            |
| [#140](https://github.com/matthewdau85/ClearCompliance/pull/140) | UX and education                       | [draft] design/ux gap 8: brand colour system — teal #0E7C6B + ink #14213D, status colours for status only       | `main`                            | `bc9e229` | Held for sequenced review            |
| [#139](https://github.com/matthewdau85/ClearCompliance/pull/139) | UX and education                       | [draft] design/ux gap 7: SVG logo lockup at one height (32px desktop / 28px mobile)                             | `main`                            | `96a132c` | Held for sequenced review            |
| [#138](https://github.com/matthewdau85/ClearCompliance/pull/138) | Regulatory safeguards                  | feat(xero): read-only sandbox import guard — Demo Company only, live-verified, BAS-matched                      | `main`                            | `fdbdbf3` | Held for sequenced review            |
| [#137](https://github.com/matthewdau85/ClearCompliance/pull/137) | UX and education                       | [draft] design/ux gap 6: allow pinch-zoom — remove user-scalable=no from viewport                               | `main`                            | `065f54f` | Held for sequenced review            |
| [#136](https://github.com/matthewdau85/ClearCompliance/pull/136) | Tax engine                             | refactor(plugins): one engine + one loader, per-year data tables                                                | `main`                            | `0536645` | Held for sequenced review            |
| [#135](https://github.com/matthewdau85/ClearCompliance/pull/135) | Tax engine                             | fix(gic): ATO quarterly GIC rates, daily compounding, monitor coverage                                          | `main`                            | `ecb4d91` | Held for sequenced review            |
| [#134](https://github.com/matthewdau85/ClearCompliance/pull/134) | Regulatory safeguards                  | feat(trial): $0 trial safety gates — scope, kill criteria, onboarding, client approval, metrics                 | `main`                            | `44100b3` | Held for sequenced review            |
| [#133](https://github.com/matthewdau85/ClearCompliance/pull/133) | Regulatory safeguards                  | feat(sbr): lodgement proof path — EVTE/PVT-ready SBR, gated LODGED (gap 6)                                      | `main`                            | `8fac09f` | Held for sequenced review            |
| [#132](https://github.com/matthewdau85/ClearCompliance/pull/132) | Business functionality                 | feat(scheduler): persistent job store — definitions, run history, missed-slot detection                         | `main`                            | `2e1aa7e` | Held for sequenced review            |
| [#130](https://github.com/matthewdau85/ClearCompliance/pull/130) | Business functionality                 | feat(notifications): due-date reminders, approval-request and error-alert plumbing (mock sender)                | `main`                            | `a142d63` | Held for sequenced review            |
| [#129](https://github.com/matthewdau85/ClearCompliance/pull/129) | Business functionality                 | feat(bas): server-side BAS working-paper PDF export                                                             | `main`                            | `796d47d` | Held for sequenced review            |
| [#128](https://github.com/matthewdau85/ClearCompliance/pull/128) | Regulatory safeguards                  | feat(bas): client approval before lodgement (DRAFT → PENDING_APPROVAL → APPROVED → LODGED)                      | `main`                            | `3361a05` | Held for sequenced review            |
| [#124](https://github.com/matthewdau85/ClearCompliance/pull/124) | Infrastructure and dependencies        | chore(ci): bump docker/metadata-action from 5 to 6                                                              | `main`                            | `3e59a51` | Held for sequenced review            |
| [#123](https://github.com/matthewdau85/ClearCompliance/pull/123) | Infrastructure and dependencies        | chore(ci): bump gitleaks/gitleaks-action from 2 to 3                                                            | `main`                            | `4ae4890` | Held for sequenced review            |
| [#116](https://github.com/matthewdau85/ClearCompliance/pull/116) | Infrastructure and dependencies        | chore(deps): bump node from 20-alpine to 26-alpine in /apps/webapp                                              | `main`                            | `f5bbc1d` | Held for sequenced review            |
| [#115](https://github.com/matthewdau85/ClearCompliance/pull/115) | Infrastructure and dependencies        | chore(deps): bump node from 20-alpine to 26-alpine in /apps/api-gateway                                         | `main`                            | `d4e3569` | Held for sequenced review            |
| [#105](https://github.com/matthewdau85/ClearCompliance/pull/105) | Infrastructure and dependencies        | chore(ci): bump docker/build-push-action from 6 to 7                                                            | `main`                            | `1441f16` | Held for sequenced review            |
| [#104](https://github.com/matthewdau85/ClearCompliance/pull/104) | Infrastructure and dependencies        | chore(ci): bump docker/setup-buildx-action from 3 to 4                                                          | `main`                            | `cfdea2b` | Held for sequenced review            |
| [#103](https://github.com/matthewdau85/ClearCompliance/pull/103) | Assurance                              | Add Isaacus enrichment integration strategy document                                                            | `main`                            | `0e73ff3` | Held for sequenced review            |
| [#101](https://github.com/matthewdau85/ClearCompliance/pull/101) | Infrastructure and dependencies        | chore(ci): bump actions/download-artifact from 7 to 8                                                           | `main`                            | `56b33c9` | Held for sequenced review            |
| [#98](https://github.com/matthewdau85/ClearCompliance/pull/98)   | Infrastructure and dependencies        | chore(deps): bump eslint from 9.39.2 to 10.0.2                                                                  | `main`                            | `4de7442` | Held for sequenced review            |
| [#97](https://github.com/matthewdau85/ClearCompliance/pull/97)   | Infrastructure and dependencies        | chore(deps): bump react-router-dom from 6.30.3 to 7.13.1                                                        | `main`                            | `b9a5143` | Held for sequenced review            |
| [#96](https://github.com/matthewdau85/ClearCompliance/pull/96)   | Infrastructure and dependencies        | chore(deps): bump @types/node from 20.19.30 to 25.3.3                                                           | `main`                            | `0b57143` | Held for sequenced review            |
| [#95](https://github.com/matthewdau85/ClearCompliance/pull/95)   | Infrastructure and dependencies        | chore(deps): bump prisma from 5.22.0 to 7.4.2                                                                   | `main`                            | `ee9e08a` | Held for sequenced review            |
| [#94](https://github.com/matthewdau85/ClearCompliance/pull/94)   | Infrastructure and dependencies        | chore(deps): bump tailwindcss from 3.4.19 to 4.2.1                                                              | `main`                            | `e9163a2` | Held for sequenced review            |

## Acceptance and stop point

This cleanup is ready for review when every captured open PR is represented once,
local documentation links resolve, fixed passing/compliance badges are removed,
current assurance gaps are visible and the proposed commit is preserved in #184.
No application tests are needed for a documentation-only patch; that does not
waive required repository CI or independent review before integration.

The repository is not "production ready" when this document is complete. The
next technical step is #178 diagnostics and verification. Do not merge #184 or
promote a release while its required checks or review are unresolved.

## CI remediation checkpoint

PR #184 is stacked on #178's recovery branch so it inherits the same package-manager,
workflow and E2E fixes. It must be retargeted and reverified after #178 is independently
reviewed and integrated. No merge or release follows automatically.

The governance scope is now explicitly documented and allowed by commitlint; all
other type, scope and subject checks remain enforced. Documentation is formatted
with the repository's pinned Prettier version. Actual CI outcomes supersede the
earlier diagnostic snapshot above.
