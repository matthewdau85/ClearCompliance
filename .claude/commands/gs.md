---
model: haiku
---

Show a complete git status overview.

Run all of these:

!git branch --show-current
!git status --short
!git log --oneline -5
!git log --oneline @{u}..HEAD 2>/dev/null
!git log --oneline HEAD..@{u} 2>/dev/null
!gh pr list --head $(git branch --show-current) 2>/dev/null

Present a clean summary:
- Current branch
- Uncommitted changes (if any)
- Unpushed commits (if any)
- Commits behind remote (if any)
- Open PR for this branch (if any, with URL)
- Last 5 commits

Do not suggest any actions unless asked.
