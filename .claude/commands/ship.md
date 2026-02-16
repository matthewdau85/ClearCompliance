---
model: sonnet
---

Ship current changes: stage → commit → push in one flow.

First, check state:

!git status
!git diff --stat
!git branch --show-current

RULES:
- If no changes exist (staged or unstaged), STOP: "Nothing to ship."
- NEVER use --no-verify, --force, or --amend.

STEP 0 — ASSESS COMMIT GRANULARITY:
Look at all the changed files. Do they represent ONE logical change or MULTIPLE?

If changes span multiple concerns (e.g. a new API route + frontend page + tests),
propose splitting into separate commits:
"These changes cover multiple concerns. I recommend splitting into:
  1. feat(api): add account delete endpoint (2 files)
  2. feat(webapp): add account edit/archive UI (1 file)
Ship as separate commits? (yes / single commit instead / abort)"

If splitting, repeat Steps 1–2 for each group, then push once at the end.

STEP 1 — STAGE:
Show what will be staged (new, modified, deleted files).
Prefer staging specific files over `git add -A`.
Ask: "Stage these changes? (all / select / abort)"
Stage the approved files with `git add`.

STEP 2 — COMMIT:
Analyse the staged diff:
!git diff --cached

Generate a Conventional Commit message with:
- Subject: all lowercase, ≤50 chars
- Scope: one of api, webapp, shared, plugins, db, docs, ci, deps, config, release
- Body: what and why, wrapped at 72 chars, max 100 per line
- Footer: Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
- Use HEREDOC format for commit

Present it: "Commit message: `<message>` — Approve? (yes / edit / skip)"
Commit on approval.

STEP 3 — PUSH:
Check if branch has diverged from remote.
If diverged, ask about --force-with-lease.
Otherwise push normally. Set upstream with `-u` if needed.

After all steps, show summary:
"Staged <n> files → Committed `<hash>` → Pushed to origin/<branch>"
