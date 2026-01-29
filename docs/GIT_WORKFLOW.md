# Git Workflow & Tagging Strategy

## Branching Strategy (Option A)

### Branch Roles

**`main` - Stable Milestones**
- Contains only vetted, milestone releases
- Merges from `dev` at phase group completions
- Protected branch (when collaboration starts)
- Always deployable/stable

**`dev` - Active Development**
- All daily development happens here
- Receives feature branches (when collaborating)
- Tested and verified before merging to `main`
- May contain work-in-progress

### Workflow

```
Solo MVP Development (Current):
  dev ← work directly on dev

When Collaboration Starts:
  feature/phase-x ← create branch from dev
  feature/phase-x → dev (via PR)

Milestone Releases:
  dev → main (merge at phase group completions)
  main ← tag with version
```

## Tagging Strategy

### Tag Format

**Individual Phases:** `v0.MINOR.PATCH-phase-LETTER`
- Example: `v0.1.3-phase-d`
- Increment PATCH for each phase (A, B, C, D...)
- Tagging is optional for individual phases (use for important checkpoints)

**Phase Groups (Milestones):** `v0.MAJOR.0-phaseGROUP`
- Example: `v0.2.0-phase1`
- Increment MINOR for each phase group completion
- These are merged to `main`

**Production Releases:** `v1.0.0`, `v1.1.0`, etc.
- Standard semantic versioning
- Only created when production-ready
- Tagged on `main` branch only

### Current Tags

```
v0.1.0-phase-a  Phase A: Periods + Snapshots
v0.1.1-phase-b  Phase B: Ledger with deterministic recompute
v0.1.2-phase-c  Phase C: Global idempotency + dedup
v0.1.3-phase-d  Phase D: Shared Zod contracts + validation
v0.2.0-phase1   Phase 1 Complete: Core skeleton + Ledger + Periods + Idempotency + Contracts
```

### Tagging Best Practices

1. **Tag individual phases** for important checkpoints:
   ```bash
   git tag v0.1.X-phase-LETTER COMMIT_SHA -m "Phase LETTER: Brief description"
   ```

2. **Tag phase groups** when milestone complete:
   ```bash
   git tag v0.MAJOR.0-phaseGROUP -m "Phase GROUP Complete: Summary of features"
   ```

3. **Always push tags** after creating:
   ```bash
   git push origin --tags
   ```

4. **Use annotated tags** (with `-m`) for better git history:
   - Includes tagger name, date, message
   - Treated as full objects in git
   - Better for releases

## Merge Strategy

### When to Merge `dev` → `main`

**Phase Group Completions:**
- Phase 1 (A-D): Core skeleton ✅ **DONE**
- Phase 2 (Phases related to evidence packs)
- Phase 3 (Phases related to regulator portal)
- Phase 6 (Final MVP hardening)

**How to Merge:**

```bash
# 1. Ensure dev is clean and tested
git checkout dev
pnpm test
pnpm typecheck

# 2. Tag the phase group on dev
git tag v0.MAJOR.0-phaseGROUP -m "Phase GROUP Complete: Summary"

# 3. Switch to main and merge
git checkout main
git merge dev --ff-only  # Fast-forward if possible

# 4. If fast-forward not possible (diverged histories)
git reset --hard dev  # Use with caution - only for solo dev

# 5. Push main and tags
git push origin main
git push origin --tags

# 6. Back to dev
git checkout dev
```

### When NOT to Merge

- Individual phase completions (stay on dev)
- Experimental work
- Work-in-progress features
- Before tests pass

## Future Workflow (When Collaboration Starts)

### Feature Branch Workflow

```bash
# 1. Create feature branch from dev
git checkout dev
git pull origin dev
git checkout -b feature/phase-e-encryption

# 2. Work on feature
# ... make changes, commit ...

# 3. Push feature branch
git push origin feature/phase-e-encryption

# 4. Create PR: feature/phase-e-encryption → dev
# 5. After review/approval, merge PR
# 6. Delete feature branch

# 7. At phase group completion, merge dev → main
```

### Branch Protection (Future)

When collaboration starts, enable on `main`:
- Require PR reviews
- Require status checks (CI)
- No force pushes (except initial setup)
- No direct commits

## Version Number Guide

### Current (MVP Development)

```
v0.MINOR.PATCH-phase-LETTER
 │   │      │         │
 │   │      │         └─ Phase letter (a, b, c, d, e...)
 │   │      └─────────── Patch for individual phases
 │   └────────────────── Minor for phase groups
 └────────────────────── Major = 0 (pre-production)

v0.MAJOR.0-phaseGROUP
 │   │         │
 │   │         └─ Phase group number (1, 2, 3...)
 │   └─────────── Major for groups (increments: 2, 3, 4...)
 └─────────────── Still pre-production
```

### Post-MVP (Production)

```
v1.0.0  - First production release
v1.1.0  - Minor feature additions
v1.1.1  - Patch/bug fixes
v2.0.0  - Breaking changes
```

## Summary

- **Work on `dev`** for all development
- **Tag individual phases** for checkpoints
- **Merge to `main`** at phase group completions
- **Tag milestones** on `main` after merge
- **Keep `main` stable** and deployable
- **Use semantic versioning** for production releases

---

**Last Updated:** 2026-01-29 (Phase 1 Complete)
