---
model: haiku
---

Push the current branch to remote.

First, check state:

!git status
!git branch --show-current
!git log --oneline -3

RULES:
- NEVER use `--force`. Only `--force-with-lease` is permitted, and only when needed.
- If there are uncommitted changes, ask:
  "You have uncommitted changes. Commit first with /commit, or push what's already committed?"

DETECT IF FORCE-WITH-LEASE IS NEEDED:

Check if the branch was recently rebased (local and remote have diverged):
`git status` will show "Your branch and 'origin/<branch>' have diverged"

If diverged (after a rebase):
  Ask: "Branch has diverged from remote (likely after a rebase).
  Push with --force-with-lease? (This is safe — it won't overwrite others' work.)"
  On approval: `git push --force-with-lease`

If not diverged:
  1. Check if upstream is set: `git rev-parse --abbrev-ref --symbolic-full-name @{u} 2>/dev/null`
  2. If no upstream: `git push -u origin <current-branch>`
  3. If upstream exists: `git push`

After pushing, show the result and remote URL.
