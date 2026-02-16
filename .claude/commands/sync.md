---
model: sonnet
---

Sync branches. This repo uses direct push to dev and main (solo dev, no PRs).

First, check state:

!git status
!git branch --show-current
!git fetch origin

RULES:
- If there are uncommitted changes, STOP: "Uncommitted changes. Commit or stash first."

SCENARIOS:

**If on `dev`:**
1. Show what's new on main: `git log HEAD..origin/main --oneline`
2. If main has new commits (e.g. from merged Dependabot PRs):
   "Main has <n> new commits. Merge into dev? (yes / abort)"
   On approval: `git merge origin/main --no-edit && git push`
3. If nothing new: "dev is up to date with main."

**If on `main`:**
1. Show what's new on dev: `git log HEAD..origin/dev --oneline`
2. If dev has new commits:
   "Dev has <n> new commits. Merge into main? (yes / abort)"
   On approval: `git merge origin/dev --no-edit && git push`
3. Then sync dev: `git checkout dev && git merge main --no-edit && git push && git checkout main`

**If on a feature branch:**
1. Show what's new on dev: `git log HEAD..origin/dev --oneline`
2. If nothing new: "Already up to date with dev."
3. If dev has new commits: merge dev in: `git merge origin/dev --no-edit`

After sync, show final status:
"Synced. Both dev and main are up to date."
