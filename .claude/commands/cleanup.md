---
model: haiku
---

Clean up local branches that have been merged or are stale.

!git fetch --prune origin
!git branch -vv

Find branches that are:
1. Merged into main or dev: `git branch --merged main` and `git branch --merged dev`
2. Tracking a deleted remote branch (shows "[gone]" in `git branch -vv`)
3. Not `main` or `dev` (never delete these)

List all candidates for deletion and ask:
"These local branches can be cleaned up:
  <branch> — merged into main
  <branch> — remote branch deleted

Delete all? (yes / select / abort)"

On approval, delete with `git branch -d <branch>` (safe delete — won't delete unmerged).
Show summary of what was cleaned.
