# Git Workflow & Tagging Strategy

> **Last verified:** 24 February 2026 | **Codebase:** v1.41.0 | **Status:** Content verified

## Branching Strategy

### Branch Roles

**`main` - Default Branch (Active Development + Releases)**
- Default branch; all daily development happens here
- Always contains the latest production-ready code
- Push directly to `main` (solo dev project — no PRs required)
- Tagged at each release milestone

**Feature Branches**
- Created from `main` for discrete, isolated work items
- Merged back to `main` when complete
- Deleted after merge (auto-delete enabled on GitHub)

### Workflow

```
Solo Development:
  main <- work directly on main

Feature Branch Workflow:
  feature/description <- create from main
  feature/description -> main (merge, then delete branch)

Releases:
  main <- tag with version after tests pass
```

## Tagging Strategy

### Strict SemVer

All tags from v1.0.0 onward use **strict Semantic Versioning**:

```
vMAJOR.MINOR.PATCH[-prerelease]

Examples:
  v1.0.0        GA release
  v1.0.1        Patch fix
  v1.1.0        New feature
  v2.0.0        Breaking change
  v1.1.0-rc1    Release candidate
  v1.1.0-beta.1 Beta pre-release
```

### Rules

1. **Always use annotated tags** (with `-a` and `-m`):
   ```bash
   git tag -a v1.0.1 -m "v1.0.1: P0 security hardening"
   ```

2. **Tag message format:** `vX.Y.Z: <short summary>`

3. **Version bumps:**
   - **Patch** for bug fixes and hardening
   - **Minor** for new features
   - **Major** for breaking changes

4. **Pre-release candidates:** `v1.1.0-rc1`, `v1.1.0-rc2`, etc.

5. **Push tags explicitly:**
   ```bash
   git push origin v1.0.1
   ```

6. **Do not backfill** missed historical tags — tag current state and move forward

### Current Tags

```
v0.1.0-phase-a   Phase A: Periods + Snapshots (legacy scheme)
v0.1.1-phase-b   Phase B: Ledger (legacy scheme)
...
v0.2.0-phase1    Phase 1 Complete (legacy scheme)
v1.0.0-rc1       First release candidate (Sprint 10 complete)
v1.0.0-rc2       Second release candidate (post-sprint hardening)
v1.0.0           GA release
```

> **Note:** Tags prior to v1.0.0-rc1 use a legacy `v0.MINOR.PATCH-phase-LETTER` scheme.
> Do not extend that scheme. All new tags use strict SemVer.

### Release Pipeline

**WARNING:** `.github/workflows/release.yml` triggers on `v*` tag push.
This creates a GitHub Release and builds Docker images. The workflow includes
a `test-gate` job that must pass before publishing.

## Release Workflow

### When to Tag a Release

- GA releases (v1.0.0, v1.1.0, etc.)
- Critical security patches
- After full test suite passes (2,764+ tests)

### How to Release

```bash
# 1. Ensure main is clean and tested
git checkout main
pnpm test
pnpm typecheck

# 2. Tag the release
git tag -a v1.0.1 -m "v1.0.1: description"

# 3. Push main and tag
git push origin main
git push origin v1.0.1

# 4. Create GitHub Release
gh release create v1.0.1 --generate-notes
```

### When NOT to Tag

- Individual feature completions (push to main, tag at milestone)
- Experimental work
- Work-in-progress features
- Before tests pass

## Feature Branch Workflow

Use feature branches for discrete, isolated work items:

```bash
# 1. Create feature branch from main
git checkout main
git pull origin main
git checkout -b feature/add-new-calculator

# 2. Work on feature, commit, push
git push origin feature/add-new-calculator

# 3. Merge to main when complete
git checkout main
git merge feature/add-new-calculator
git push origin main

# 4. Delete feature branch
git branch -d feature/add-new-calculator
# (remote auto-deletes on GitHub)
```

---

**Last Updated:** 2026-02-26 (v1.41.0)
