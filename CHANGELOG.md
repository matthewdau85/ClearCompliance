# Changelog

All notable changes to ClearCompliance APGMS.

## [1.42.0] — 2026-02-28

### Added

- *(docs)* Master implementation plan from all assessment recommendations
- *(docs)* Consolidated 20 overlapping docs (311 → 291 files)
- *(webapp)* AI cross-border consent UI and wizard integration
- *(webapp)* Onboarding progress card and restart tour button
- *(plugins)* ATO conformance test suite with known scenarios
- *(docs)* External engagement briefs (legal, pentest, WCAG, PIA, SOC2)
- *(docs)* AWS KMS migration and backup immutability architecture
- *(docs)* GitHub/DevOps expert persona #23 (all 33 persona items resolved)
- *(docs)* Comprehensive issue register with 84 open items
- *(docs)* Technology stack production suitability assessment

### Fixed

- *(webapp)* Replace jargon with plain language across 18 files
- *(webapp)* BAS delete dialog upgraded to IrreversibleActionModal
- *(webapp)* Add `prefers-reduced-motion` CSS for WCAG 2.1 SC 2.3.3
- *(webapp)* Fix muted-foreground contrast ratio for WCAG AA compliance
- *(docs)* Update stale metrics across 65+ files to v1.42.0 ground truth
- *(docs)* Fix cross-references after doc consolidation (35 files updated)
- *(deps)* Upgrade fastify 5, vitest 4, zod 4, react 19, vite 7

## [1.41.0] — 2026-02-27

### Added

- *(docs)* Unified institutional review assessment (regulatory, investment, board, red team)
- *(docs)* Reassessment, recommendations, and marketing positioning corrections

## [1.40.0] — 2026-02-26

### Added

- *(webapp, api)* UX Phase 6 — performance and polish (lazy loading, skeleton states, optimistic updates)

## [1.39.0] — 2026-02-26

### Added

- *(webapp, api)* UX Phase 5 — mobile optimisation (responsive layouts, touch targets, bottom tab bar)

## [1.38.0] — 2026-02-25

### Added

- *(webapp, api)* WCAG 2.1 AA accessibility and PDF evidence export
- *(webapp)* Re-engagement banner and production transition wizard
- *(webapp)* Contextual tooltip component with field content map
- *(webapp)* Role-based navigation and progressive disclosure
- *(api, webapp)* Aggregated BAS workflow status endpoint and expandable stepper UI
- *(api)* Track lastLoginAt and add user preferences endpoints
- *(db)* Add lastLoginAt and preferences fields to User model
- *(docs)* ATO compliance audit and platform assessment
- *(docs)* Cryptographic, network security, and capacity management policies

## [1.37.0] — 2026-02-22

### Added

- *(api, webapp)* Prototype/production mode toggle (OWNER-only)
- *(api)* SBR XML serialization, ATO callbacks, M2M JWT signing
- *(api)* STP config, account/period bootstrap, TFN encryption
- *(api)* Simpler BAS engine, STP Phase 2, super fund management
- *(api)* ABR lookup, tax registration profile, BAS label config
- *(api)* Phases 4-10 tax law compliance — PAYG divisions, instalment variations, no-TFN withholding, GST apportionment, evidence hardening

### Bug Fixes

- *(api)* Resolve 11 pre-existing BasService test failures

### Tests

- *(api)* Add tests for 5 untested services

## [1.36.0] — 2026-02-21

### Added

- *(webapp)* Improved data seed selection UX — numbered step indicator, "Selected" badge, amber confirm state, dashed placeholder
- *(docs)* 22 multi-disciplinary platform assessment personas (CISO, tax law, ATO auditor, VC, BAS agent, pentest, accessibility, AI ethics, DR specialist, and 13 more)

### Bug Fixes

- *(webapp)* Cross-page data unification — every mutation now invalidates all related query keys across pages
- *(webapp)* Fix demo data: per-period reconciliation results, missing Q4 BAS payment ledger entries, Q3 ATO reference number
- *(webapp)* BAS lodgment now only satisfies BAS_LODGMENT obligations (not SUPER/PAYGW), handles OVERDUE status
- *(webapp)* BasWorkflowPage overdue banner filtered to BAS_LODGMENT obligations only
- *(webapp)* Reset Workflow button now re-shows the DemoGuide on the dashboard (was clearing localStorage without updating React state)
- *(webapp)* Fix ingest-sweep hook using wrong query key (`basReturns` → `bas`)
- *(webapp)* Add missing cross-invalidation to useLedger (bas), usePayTo (bas, obligations), useIngestSweep (reconciliation, obligations, nextActions)

## [1.35.3] — 2026-02-21

### Bug Fixes

- *(webapp)* Unify DemoApiClient storage with defensive copies and harden PeriodContext
- *(webapp)* Return shallow copies from DemoApiClient to unblock React Query rerenders
- *(webapp)* Restore live mutation UX state updates across all pages

### Documentation

- *(docs)* Add Windows installer guide (WINDOWS_INSTALLER.md) and mobile apps guide (MOBILE_APPS.md) to repo root
- *(docs)* Update all root-level docs to reflect v1.35.3 codebase (test counts, endpoint counts, model counts, connector counts)

## [1.35.2] — 2026-02-21

### Bug Fixes

- *(webapp)* BAS page auto-prepares when navigated from workflow
- *(webapp)* Step 1 requires period entries, prepare BAS always enabled

## [1.35.0] — 2026-02-21

### Added

- *(webapp)* Inline BAS preparation from workflow step 4
- *(webapp)* BAS workflow dropdown, pull data, and deadline improvements
- *(ci)* User journey simulation script and stress test report

### Bug Fixes

- *(api)* BAS duplicate handling, billing Zod validation, trust-headers mode
- *(webapp)* Improve demo client fidelity and data consistency
- *(webapp)* BAS workflow accept step, back-nav links, chat history

### Repo Hygiene

- *(docs,config)* Update stale counts across 90+ docs, repo cleanup, changelog sync

## [1.34.0] — 2026-02-21

### Breaking Changes

- **Payroll tax removed** — platform is now federal tax only (8 tax types). Removed calculator, configs, routes, UI options, plugin data, and Prisma enum across all packages.

### Added

- *(webapp)* BAS Workflow: spaced-out period dropdown labels, inline Pull Data button
- *(webapp)* Global period/BAS selector on BAS Workflow page — shows all OPEN + LOCKED periods with BAS status
- *(webapp)* Auto-return to workflow after completing a step (reconciliation, allocations, BAS prepare/lodge)
- *(webapp)* Reconciliation status now tracked independently in workflow step derivation

### Bug Fixes

- *(webapp)* Step 3 (Reconcile) now derives from actual reconciliation status, not BAS preparation
- *(webapp)* Locked Periods section shows correct status icons (green for LODGED/PAID, amber for DRAFT/pending)
- *(webapp)* Reconciliation mutation now invalidates BAS queries for cross-page workflow consistency
- *(webapp)* Derive BAS detail state from query cache — eliminates stale local copies after mutations
- *(webapp)* BAS adjustments and delete now invalidate query cache for cross-page consistency
- *(webapp)* Restore live workflow/status updates and settings refresh after mutations
- *(webapp)* Live mutation UX state updates (Alerts, Obligations, Reconciliation)
- *(webapp)* Sync workflow and obligation live status updates
- *(webapp)* Add ledger query invalidation after allocation execution
- *(webapp)* Remove non-existent ATO_CONFIRMED status from BAS workflow stepper
- *(webapp)* Fix BasWorkflowPage test data (missing periodStart/periodEnd) and double-render assertion
- *(webapp)* Fix 10 demo mutations that failed to persist changes to source arrays (alerts, obligations, BAS, incidents, anomalies)
- *(webapp)* Improve obligation action wording: "Mark Satisfied" → "Paid / Fulfilled", "Record Waiver" → "Waive"
- *(webapp)* Add cross-page query invalidation to 10 mutation hooks (period lock/reopen, BAS prepare/lodge/confirm, ledger post, ingest sweep, connector sync, trust fund, PayTo payment)
- *(webapp)* Fix stale detail panels on Periods, Incidents, and PayTo pages — derive from cache via useMemo
- *(webapp)* Fix 6 remaining demo mutations (accounts CRUD, integrations CRUD) to persist to source arrays
- *(webapp)* Fix createIncident, createPayToAgreement, updatePayToAgreement demo persistence
- *(webapp)* Add 44-test comprehensive DemoApiClient functional test suite
- *(webapp)* resetDemoData now restores all mutated DEMO_* arrays and instance state to pristine values
- *(webapp)* BAS workflow no longer shows all-complete on fresh demo (LODGED returns excluded from outstanding filter)
- *(webapp)* Auto-select most recent period on Allocations, Reconciliation, and BAS pages
- *(webapp)* executeAllocations persists gap reduction to DEMO_ALLOCATION_RESULTS
- *(webapp)* reconcilePeriod tracks per-period state; returns BALANCED + canLock=true after running
- *(webapp)* Add 10 reset tests verifying read-after-write-after-reset consistency
- *(shared,plugins)* Correct tax calculators per ATO-published values (LCT, Super, GST)
- *(docs)* Normalise "lodgement" → "lodgment" (ATO standard Australian English) across 61 files
- *(docs)* Update stale test counts, endpoint counts, source file counts, and version references across 90+ docs

### Repo Hygiene

- Remove `docs/archive/design-extract/` (101-file abandoned prototype, 1 MB)
- Remove duplicate connector placeholder SVGs (`public/images/connectors/`)
- Remove duplicate desktop icon (`icon-512.png`)
- Remove stale session log from `docs/archive/`
- Remove `mobile-app/package-lock.json` (inconsistent with pnpm workspace)
- Optimize connector SVGs with svgo
- Add Prisma migration to remove `PAYROLL_TAX_PAID` from `LedgerEntryType` enum

## [1.17.0] — 2026-02-15

### Added

- Automated connector ingestion pipeline (weekly/fortnightly/monthly)
- IngestSweepService orchestrator: connector sync → transaction import → tax allocation
- Configurable sweep frequency and tax type filtering per organisation
- IngestSweepLog model for run history and audit trail
- Three new API endpoints: POST /ingest-sweep/trigger, GET /ingest-sweep/status, GET /ingest-sweep/history
- Startup wizard enhanced to 6 steps with auto-ingest configuration
- Settings page Automated Ingestion card with toggle, frequency, and tax type controls
- Dashboard Automated Ingestion status widget with Run Now button
- Scheduler task for daily ingest-sweep execution
- Demo mode support for all ingest-sweep features

## [1.16.0] — 2026-02-15

### Features

- *(api,db)* Auto Tax Sweep — automatically allocate PAYGW/GST/Super to trust accounts when locking a period
- *(api)* `autoSweepEnabled` org setting with schema migration
- *(api)* Idempotent allocation execution (duplicate sweep calls produce no duplicates)
- *(api)* AutoSweepService with calculate→execute orchestration and audit trail
- *(api)* Tax spec endpoint now includes `penaltyConfig` with GIC/FTL/SGC rates
- *(plugins)* PenaltyConfig added to all 5 tax year plugins (au-2021 through au-2025)
- *(webapp)* AI Insights dashboard widget with anomaly count and BAS forecast
- *(webapp)* AI-powered Natural Language Search tab on AI page
- *(webapp)* AI Smart Categorization in ledger entry posting (AI Suggest button)
- *(webapp)* AI search toggle in Global Search (Ctrl+K)
- *(webapp)* Anomaly badges on Periods page for unacknowledged AI alerts
- *(webapp)* AI BAS Forecast banner on BAS page
- *(webapp)* Period selector in ContextBar navigates to Periods page
- *(webapp)* Periods page reads URL `?periodId=` param to auto-open detail panel
- *(webapp)* 10 new help content entries (tax, accounts, allocations, reconciliation, payto, trust, agents, tokens, profile, wizard)
- *(webapp)* Help search extended to cover requiredInputs, commonMistakes, and acceptance
- *(webapp)* Proactive compliance warnings — GIC, FTL penalties, SGC consequences
- *(webapp)* Obligations page: overdue/upcoming warnings with current GIC rate, penalty estimate in detail panel
- *(webapp)* BAS page: failure-to-lodge penalty warning for draft returns
- *(webapp)* Periods page: overdue period warnings linking to ATO penalties
- *(webapp)* Trust accounts page: underfunding warning with GIC rate
- *(webapp)* PenaltyConfig exposed via TaxSpecContext (rates sourced from active tax spec)
- *(webapp)* Auto-sweep toggle on Settings page
- *(webapp)* Lock period response includes auto-sweep results with toast feedback
- *(webapp)* CSV bulk import for ledger entries with client-side parsing and preview
- *(webapp)* Ledger transaction search filter
- *(webapp)* Bank feed transaction preview on connected integrations
- *(webapp)* Updated ATO_PAGE_CONTEXT with penalty and GIC information

### Tests

- Auto-sweep service: 5 tests (sweep enabled/disabled, idempotent, partial allocations)
- Allocation service: updated with idempotency mock
- Periods route: updated with auto-sweep mock

## [1.14.0] — 2026-02-15

### Bug Fixes

- *(webapp)* Use relative paths for logo in Electron file:// context
- *(webapp)* Add missing org/agent methods to demo API client
- *(webapp)* Correct search API path after VITE_API_URL fix
- *(config)* Add webapp API URL verification to desktop build
- *(config)* Re-enable DevTools keyboard shortcut after menu removal
- *(config)* Fix sandboxed preload require and version passing
- *(config)* Remove non-Windows Prisma engines from all locations
- *(config)* Detect cross-compile before npm install in clean-build
- *(config)* Harden desktop app startup robustness (6 fixes)
- *(docs)* Standardise "lodgment" spelling across all source and documentation

### Features

- *(config)* Remove default Electron menu bar (menus removed, Ctrl+Shift+I preserved)
- *(db,api)* Tax spec selection — `activeTaxSpecIds` on Organisation, `GET /v1/tax/active-specs`
- *(webapp)* TaxSpecContext provides dynamic rates (GST, Super, FBT, Medicare) app-wide
- *(webapp)* Settings page tax specification selector with rate display
- *(webapp)* Dynamic rate text replacement in LegalDisclaimer and TaxCalculator
- *(webapp)* Universal row detail panels — slide-out drawer on every table/list page
- *(webapp)* Dashboard KPI cards link to filtered views (Periods, Accounts, Alerts)
- *(webapp)* Dashboard chart segments clickable for navigation
- *(webapp)* Recent Periods rows navigate to period detail
- *(webapp)* Chart text fitting — angled X-axis labels, proper margins, responsive font sizes
- *(api)* Evidence packs include README.txt and ledger_entries.csv in ZIP downloads
- *(webapp)* Evidence page format selector (ZIP/JSON) with professional download UX
- *(docs)* Learning Framework with 21 courses, 4 competency levels, and 4 learning paths

## [1.13.0] - 2026-02-14

### Features

- *(config)* Desktop ASAR packaging, Docker hardening, convenience scripts
- *(config)* APGMS branding, NSIS installer, code obfuscation

### Bug Fixes

- *(config)* Override en_US.UTF-8 locale for embedded-postgres initdb
- *(config)* Handle corrupted Postgres data directory on startup
- *(config)* Skip Postgres initdb when data directory already exists
- *(config)* Use dynamic import for ESM-only embedded-postgres
- *(config)* Add author email and homepage for electron-builder deb
- *(config)* Pin embedded-postgres to 16.11.0-beta.16

## [1.12.1] - 2026-02-14

### Bug Fixes

- *(config)* Pin embedded-postgres to 16.11.0-beta.16

## [1.12.0] - 2026-02-14

### Bug Fixes

- *(api,webapp,shared)* Full audit — align connector enums, fix types, improve desktop packaging

### Testing

- *(api,shared)* Add 2025-26 tax year integration tests and update assessment

## [1.11.0] - 2026-02-13

### Documentation

- Add architecture, security, governance, and operations documentation

### Bug Fixes

- *(api,shared)* Security hardening across auth, tenant isolation, and RBAC

### Miscellaneous

- *(ci)* Expand GitHub templates and add code of conduct

## [1.10.0] - 2026-02-13

### Features

- *(config)* Add Electron desktop app packaging
- *(api)* Agent client management service and routes
- *(api)* Enforce agent access levels in tenant isolation
- *(shared,db)* Add AGENT role to RBAC, access expiry, and client contracts
- *(webapp)* Agent client management UI

### Bug Fixes

- *(api)* Block writes to non-open periods and fix variance calc
- *(api,webapp)* Comprehensive audit fixes across 12 files
- *(api)* Rewrite org routes and fix auth middleware for agent switching

### Testing

- *(api)* Add agent client service and JWT round-trip tests

### Miscellaneous

- *(config)* Add changelog and update gitignore for artifacts
- *(ci)* Bump softprops/action-gh-release from 1 to 2 (#44)
- *(ci)* Bump pnpm/action-setup from 2 to 4 (#45)
- *(ci)* Bump actions/download-artifact from 4 to 7 (#46)
- *(ci)* Bump orhun/git-cliff-action from 2 to 4 (#47)
- *(ci)* Bump aws-actions/configure-aws-credentials from 4 to 6 (#48)

## [1.9.0] - 2026-02-12

### Bug Fixes

- *(ci)* Overhaul auto-fix agent with 12 bug fixes and optimizations
- *(api)* Add /actions route alias and fix soak false positives
- *(ci)* Run webapp e2e directly via npx playwright
- *(webapp)* Tour audit fixes - positioning bug, nav guard, a11y

### Features

- *(ci)* Add autonomous test-fix-iterate agent script
- *(webapp)* One-command demo launch with rich seed data and guide
- *(webapp)* Interactive guided tour with spotlight overlay
- *(api,webapp)* Agent multi-org switching, bas auto-payment, demo ux

## [1.8.2] - 2026-02-08

### Bug Fixes

- *(webapp)* Fix 12 e2e test selector strict-mode violations
- *(api)* Address 5 code weaknesses found in soak testing

## [1.8.1] - 2026-02-08

### Bug Fixes

- *(api)* Set tenant context in auth middleware before user queries

## [1.8.0] - 2026-02-08

### Features

- *(api)* Add payto agreements, payments, and trust accounts

## [1.7.1] - 2026-02-08

### Bug Fixes

- *(webapp)* Learn module toggle in settings now persists correctly

## [1.7.0] - 2026-02-08

### Bug Fixes

- *(webapp)* Replace hardcoded demo clients with context-aware api client
- *(webapp)* Make demo chart data match ledger entries and obligations
- *(webapp)* Remove count in brackets from pie chart labels

### Features

- *(webapp)* Show aud amounts and percentages on all chart labels

## [1.6.0] - 2026-02-08

### Bug Fixes

- *(webapp)* Add field validation with error messages to all forms

### Features

- *(webapp,api)* Bas/ato lodgment separation with lifecycle stepper

## [1.5.0] - 2026-02-08

### Documentation

- Update demo instructions, test counts, and endpoint paths

### Features

- *(webapp)* Add recharts visualizations to all data pages
- *(webapp)* Add demo data engine, profile page, and fix all test failures

## [1.4.1] - 2026-02-08

### Bug Fixes

- *(api)* Resolve test failures, tenant isolation, signing key, ai disclaimers

### Features

- *(api)* Openapi schemas for all routes, pluggable rate limiter (closes #27, closes #31)

### Styling

- *(webapp)* Enlarge logo on all pages and move search bar to right

## [1.4.0] - 2026-02-07

### Documentation

- Comprehensive assessment and doc accuracy updates

### Features

- *(webapp)* Viewport-contained layout, enhanced search, and ux polish
- *(webapp,api)* Sidebar, breadcrumbs, period selector, sentry, a11y
- *(shared)* Au-2025-26 plugin, medicare levy, payg instalments
- *(plugins)* Add historical au-2021 to au-2023 plugins, fix au-2024 max base

## [1.3.1] - 2026-02-07

### Bug Fixes

- *(api,webapp)* Code quality and archived status support
- *(config)* Make docker compose stack fully buildable and healthy

### Miscellaneous

- *(ci)* Bump actions/checkout from 4 to 6
- *(ci)* Bump actions/upload-artifact from 4 to 6
- *(ci)* Bump codecov/codecov-action from 3 to 5
- *(ci)* Bump azure/k8s-set-context from 3 to 4
- *(ci)* Bump actions/setup-node from 4 to 6
- *(deps)* Bump the minor-and-patch group across 1 directory with 4 updates
- *(ci)* Bump actions/github-script from 7 to 8
- *(ci)* Bump slackapi/slack-github-action from 1.24.0 to 2.1.1
- *(ci)* Bump docker/build-push-action from 5 to 6
- *(ci)* Bump github/codeql-action from 2 to 4

## [1.3.0-rc1] - 2026-02-07

### Bug Fixes

- *(webapp)* Align learn module types with prisma schema
- *(api,webapp)* Address audit findings, add diagrams, logos, and demo users

### Features

- *(webapp)* Add interactive quiz panel to learn module
- *(webapp,api)* Add pagination, new pages, validation, and dark mode
- *(api)* Add jwt auth service, routes, and learn module toggle
- *(webapp)* Add login, signup, wizard, and auth-aware navbar
- *(api,webapp)* Add 9 new connectors and auth-method connect modal

### Testing

- Add auth, connector, wizard, and login tests

## [1.2.0] - 2026-02-07

### Bug Fixes

- *(shared)* Align cuidzod test with intentional any-string design
- *(webapp)* Increase navbar logo size from h-8 to h-12
- *(webapp)* Enlarge logo to h-14 and navbar to h-20
- *(webapp)* Make logo visually dominant in navbar
- *(webapp)* Align audit types with backend response schemas

### Features

- *(api,shared)* Add clearlearn and ai compliance features
- *(webapp,api)* Brand app with logo, favicon, and tagline
- *(webapp)* Wire all backend endpoints to frontend ui
- *(webapp,api)* Add help system, help page, and demo data reset

### Miscellaneous

- *(release)* Merge dev into main for v1.2.0

## [1.1.0-rc1] - 2026-02-06

### Features

- *(api,shared,docs)* Add bas preparation, lodgment and auto-payment

## [1.0.1] - 2026-02-06

### Bug Fixes

- *(api)* P0 hardening — tenant create enforcement, occ, cors, release gate

### Documentation

- *(docs)* Correct all documentation for v1.0.0 release
- *(docs)* Use placeholder for security contact email

## [1.0.0] - 2026-02-06

### CI/CD

- Remove unnecessary build and browser-install steps from test pipeline

## [1.0.0-rc2] - 2026-02-06

### Bug Fixes

- *(api)* Close cross-tenant data leak paths with async local storage
- *(api)* Phase 2 correctness fixes for allocations, rate limiter, evidence
- *(shared)* Verification hardening with warn status, structured errors, deep health
- *(api)* Close g3/g13/swagger gaps with audit trail, e2e ci, and version fix

### Build

- *(ci)* Fix pipeline and add quality gates

### Documentation

- *(docs)* Add 7-phase documentation compliance audit
- *(docs)* Stage 1 governance foundation (p0 + p1 documents)
- *(docs)* Stages 2-3 compliance and operational maturity documents
- *(docs)* Update audit reports post-documentation remediation

### Features

- *(ci)* Aws deployment architecture with ecs fargate, terraform iac, and ci/cd
- *(shared,plugins)* Replace mock paygw brackets with ato-certified coefficient calculator
- *(shared,plugins,api)* Add fbt calculator and fix flaky perf test

### Miscellaneous

- *(docs)* Consolidate audit docs, remove root-level duplicates

### Refactor

- *(docs)* Remove dual tenant isolation, consolidate phase docs into changelog

## [1.0.0-rc1] - 2026-02-06

### Bug Fixes

- *(security)* Sprint 1 - RBAC enforcement, auth hardening, snapshot protection, evidence verification

### CI/CD

- Implement Phase Y - CI/CD pipeline

### Documentation

- Update roadmap - MVP COMPLETE (all 16 phases A-P done)
- Add comprehensive APGMS audit report
- Add UX-Compliance gap analysis and remediation planning documents
- *(audit)* Sprint 10 full compliance audit + output artifacts

### Features

- *(plugins)* Implement Phase Q - plugin system + tax types
- *(tax)* Implement Phase R - tax calculation engine
- Complete Phase 2 (S-X) - allocation, reconciliation, webapp, docs
- *(security)* Implement Phase Z - security audit & hardening
- *(deploy)* Implement Phase AB - production deployment infrastructure
- *(connectors)* Implement Phase AC - real connector integrations
- *(ux)* Implement UX-Compliance controls (UX-C1 through UX-C8)
- *(security)* Sprint 2 - ledger immutability, evidence signing, CORS restriction, UX tests
- *(tests)* Sprint 3 - test coverage & read-only enforcement
- *(compliance)* Sprint 4 - obligations, alerts, incidents & evidence packs
- *(sprint5)* Route tests, frontend pages, gap report updates
- *(tests)* Sprint 6 - core route integration tests
- *(tests)* Sprint 7 - complete route test coverage (16/16 modules)
- *(compliance)* Sprint 8 - Scale 1 tax, ledger immutability, configurable thresholds
- *(compliance)* Sprint 9 - close all high-priority gaps, governance docs
- *(compliance)* Sprint 10 - close all medium/low gaps, full alignment

### Miscellaneous

- Untrack tsbuildinfo files (in gitignore)

### Performance

- Implement Phase AA - performance testing & optimization

## [0.1.15-phase-p] - 2026-01-30

### Documentation

- Update roadmap for Phase O completion

### Features

- *(demo)* Implement Phase P - demo docs, stress/edge-case harness

## [0.1.14-phase-o] - 2026-01-30

### Documentation

- Update roadmap - Phase N complete, next Phase O

### Features

- *(connectors)* Implement Phase O - mock connectors and scheduler

## [0.1.13-phase-n] - 2026-01-30

### Documentation

- Update roadmap - Phase M complete, next Phase N

### Features

- *(phase-n)* Rate limiting + evidence storage

## [0.1.12-phase-m] - 2026-01-30

### Documentation

- Update roadmap - Phase L complete, next Phase M
- *(phase-m)* Comprehensive documentation update

## [0.1.11-phase-l] - 2026-01-30

### Documentation

- Update roadmap - Phase K complete, next Phase L

### Features

- *(rbac)* Implement Phase L - RBAC with central capability map

## [0.1.10-phase-k] - 2026-01-30

### Documentation

- Update roadmap - Phase J complete, next Phase K

### Features

- *(config)* Implement Phase K - config schema validation fail-fast

## [0.1.9-phase-j] - 2026-01-30

### Documentation

- Update roadmap - Phase I complete, next Phase J

### Features

- *(testing)* Implement Phase J - test floor with Playwright E2E

## [0.1.8-phase-i] - 2026-01-30

### Documentation

- Update roadmap - Phase H complete, next Phase I

### Features

- *(demo)* Implement Phase I - demo seed with core identities

## [0.1.7-phase-h] - 2026-01-30

### Documentation

- Update roadmap - Phase G complete, next Phase H

### Features

- *(regulator)* Implement Phase H - regulator tokens + evidence-only access

## [0.1.6-phase-g] - 2026-01-30

### Documentation

- Update roadmap - Phase F complete, next Phase G

### Features

- *(evidence)* Implement Phase G - evidence pack generation + verify CLI

## [0.1.5-phase-f] - 2026-01-30

### Documentation

- Update roadmap - Phase E complete, next Phase F

### Features

- *(audit)* Implement Phase F - audit log verification + requestId middleware

## [0.1.4-phase-e] - 2026-01-30

### Documentation

- Add git workflow and tagging strategy documentation

### Features

- *(credentials)* Implement Phase E - encrypted connector credentials + audit events

## [0.2.0-phase1] - 2026-01-28

### Documentation

- Fix phase numbering consistency (C=3rd, D=4th of A-P sequence)

## [0.1.3-phase-d] - 2026-01-28

### Features

- *(contracts)* Implement Phase D - shared Zod contracts and validation

## [0.1.2-phase-c] - 2026-01-28

### Features

- *(idempotency)* Implement Phase C - global idempotency and dedup

## [0.1.1-phase-b] - 2026-01-28

### Documentation

- *(apgms)* Update roadmap with Phase A completion status

### Features

- *(ledger)* Implement Phase B - ledger with deterministic recompute

### Miscellaneous

- Remove obsolete repo bootstrap scaffolding

## [0.1.0-phase-a] - 2026-01-28

### Documentation

- Add ClearCompliance APGMS docs pack
- Wire docs navigation + authority rules

### Features

- *(domain)* Implement Phase A - periods, snapshots, and canonical hashing

### Miscellaneous

- Initial repo scaffold (no CI)

