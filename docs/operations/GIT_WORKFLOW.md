# Git Workflow & Tagging Strategy

> **Last verified:** 24 February 2026 | **Codebase:** v1.37.0 | **Status:** Content verified

## Branching Strategy

### Branch Roles

**`main` - Stable Releases**
- Contains only vetted, production-ready releases
- Merges from `dev` at milestone completions
- Protected branch (requires PR reviews when collaborating)
- Always deployable/stable

**`dev` - Active Development**
- All daily development happens here
- Receives feature branches (when collaborating)
- Tested and verified before merging to `main`
- May contain work-in-progress

### Workflow

```
Solo Development (Current):
  dev <- work directly on dev

When Collaboration Starts:
  feature/description <- create branch from dev
  feature/description -> dev (via PR)

Milestone Releases:
  dev -> main (merge at milestone completions)
  main <- tag with version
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

## Merge Strategy

### When to Merge `dev` -> `main`

- GA releases (v1.0.0, v1.1.0, etc.)
- Critical security patches
- After full test suite passes (2,213+ tests)

### How to Merge

```bash
# 1. Ensure dev is clean and tested
git checkout dev
pnpm test
pnpm typecheck

# 2. Switch to main and merge
git checkout main
git merge dev --no-edit

# 3. Tag the release
git tag -a v1.0.1 -m "v1.0.1: description"

# 4. Push main and tag
git push origin main
git push origin v1.0.1

# 5. Back to dev
git checkout dev
```

### When NOT to Merge

- Individual feature completions (stay on dev)
- Experimental work
- Work-in-progress features
- Before tests pass

## Future Workflow (When Collaboration Starts)

### Feature Branch Workflow

```bash
# 1. Create feature branch from dev
git checkout dev
git pull origin dev
git checkout -b feature/add-new-calculator

# 2. Work on feature, commit, push
git push origin feature/add-new-calculator

# 3. Create PR: feature/add-new-calculator -> dev
# 4. After review/approval, merge PR
# 5. Delete feature branch
```

### Branch Protection (Future)

When collaboration starts, enable on `main`:
- Require PR reviews
- Require status checks (CI)
- No force pushes
- No direct commits

---

**Last Updated:** 2026-02-07 (v1.0.0 GA)
