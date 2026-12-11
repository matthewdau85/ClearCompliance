# Organisation and stakeholder handoff

Start at README.md in this directory, then the charter, scope and adoption checklist. The document register contains accountable roles and draft states. Roles are responsibilities, not claims of appointed staff or a board.

Source: current project/repository evidence and official ATO, TPB, OAIC, ASIC and ACCC guidance linked in the source register. Older catalogue references were audited against the untruncated tree; LEGACY_REFERENCE_GAPS.csv preserves missing targets. The regenerated docs/INDEX.md is a navigation index, not assurance that every historical document is current.

Financial values are explicitly illustrative AUD assumptions. Actual operator/ABN, IP chain, cash, contracts, demand and independent reports remain unverified; the adoption checklist identifies the evidence and blocking uses. Do not insert invented signatures or registration numbers.

Maintain in #184. Preserve its #178 dependency and retarget/reverify after authorised integration. No external communications, offers, accounts, spend, production release or migrations are authorised by writing this pack.

Validation: check relative links against the combined branch tree; ensure all registered documents exist with unique IDs; verify CSV arithmetic, metadata, placeholders and pinned formatting before push. Record final check results in #183/PR description.

## Reconciliation of this conversation's requests — 11 December 2026

| Request                                 | Completed work                                                                                                                               | Remaining gate                                                                                    |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Publish the development desk            | Owner-private recovery refresh published and deployment verified at source f439b6f                                                           | Publication verified; latest delivery record is in issue #183                                     |
| Bring its information up to date        | Current repository heads, CI evidence and organisation-pack navigation reconciled                                                            | It remains a dated manual snapshot                                                                |
| Tidy GitHub professionally              | README/security claims corrected; 68 open PRs inventoried and labelled; engineering protocol and evidence template saved                     | Changes remain on review branches; main integration requires passing gates and independent review |
| Retry and repair CI                     | Toolchain executes; API E2E 52 passed; Build, unit, integration and lint passed on 4a72bf7; 36 focused tenant/bootstrap/Fastify tests passed | Test/Build pass at b5ab8ec; CodeQL upload/settings and independent review remain blocked          |
| Complete internal/stakeholder documents | 22 controlled documents, registers, forms, navigation and illustrative AUD scenario saved                                                    | Factual evidence, policy adoption and professional decisions are recorded separately              |
| Finish unfinished work                  | No previously requested item is silently dropped; blockers and continuation owners are explicit                                              | Do not mark missing access, evidence or approval as completed                                     |

The repository's main branch was read back as unprotected. The connected GitHub
capability does not expose settings mutations, and browser settings access requires
sign-in. Matthew does not have the login details available. Do not ask for secrets
in chat or activate a paid feature to work around this limitation. Keep manual
release gates, CodeQL failure and the protected-deployment requirement visible.

The HQ_Shared status remains under its existing single-writer sync arrangement.
This handoff does not overwrite unrelated project work. Wider backlog features,
held TFN migrations, regulated integrations and externally executed approvals are
not silently treated as completed by the documentation stage.

## Verified publication checkpoint

The refreshed owner-private development desk was published successfully at
https://clearcompliance-development-desk.lilackiwi1024.chatgpt.site . Source commit:
`f439b6fbbeed7626b2cdf9e6649da754db094405`. Deployment:
`appgdep_6b1b954f98308191847d5f1d1c66075c`. The snapshot explicitly reports pending
browser verification and does not claim release readiness or live synchronisation.

At 6a457a7, browser E2E reached 144 passed / three mobile selector failures /
65 not run. The actual mobile controls use role=tab; those three selectors are
corrected on b5ab8ec. Its required current-head results are the next checkpoint.
The date-null reconciliation crash is fixed, with a fresh-period browser assertion.
The default ADMIN identity and AI-off trial fence remain unchanged and are now
asserted as boundaries. Enabled-AI and OWNER interactive browser paths need
separate fixtures; this demo suite does not certify those paths.

Existing webapp unit exclusions remain visible: the historical six skipped tests
are not converted into passing assertions by a successful Unit job. Keep their
triage in the wider recovery backlog. API-gateway unit tests report 1471 passed
on the current recovery head; this is software test evidence, not independent
security or regulatory approval.

## Verified recovery checkpoint — b5ab8ec (historical)

Candidate: `b5ab8ec4fc9940934485f2d3e08684bd2f2f3d42`.

- [Test run 48727227416](https://github.com/matthewdau85/ClearCompliance/actions/runs/48727227416): success. Browser E2E 212 passed (four minutes); API E2E 52 passed; API unit suite 1471 passed. Six existing webapp unit skips remain explicit.
- [Build run 48727227493](https://github.com/matthewdau85/ClearCompliance/actions/runs/48727227493): success.
- [Security run 48727227426](https://github.com/matthewdau85/ClearCompliance/actions/runs/48727227426): failure. Dependency, licence and secret scans pass; CodeQL upload fails because code scanning is disabled. Container scan is skipped by the existing pull-request design, not counted as passing.

The mobile-role correction completed the 212-test run at that head. A later cross-branch tour race justified the additional regression below. Independent review and exact integrated-head verification remain required before merge. Main remains unchanged; branch protection and code scanning are not enabled by these documents. Formal operator/IP evidence, actual financial/customer data and professional approvals remain evidence gates, not fabricated completed work.

The current live Site source/deployment and delivery checkpoint are recorded in
[recovery issue #183](https://github.com/matthewdau85/ClearCompliance/issues/183).
The earlier publication event above is retained as a verified historical checkpoint.

## Stable workflow and first-visit tour coverage

The separate f5bc88e documentation run reported 211 passed / one sorting failure.
Its trace ended on the dashboard with the first-visit tour active: the delayed
tour had redirected a workflow scenario. Workflow fixtures now use the existing
seen-tour presentation preference. A separate first-visit scenario exercises auto
start, accessible dismissal, saved preference and manual restart. Only the
SVG mask is hidden from assistive technology; the interactive tour dialog remains
exposed. No authentication/role/AI guard is bypassed. Local discovery finds 213
browser tests across eleven files, preserving all 212 earlier scenarios.

Read [issue #183](https://github.com/matthewdau85/ClearCompliance/issues/183) for the
final exact-head checks and latest Site deployment. Older test and publication
events in this file are retained with their actual heads; they do not certify a
later commit. Keep current-head checks and independent review as merge gates.
