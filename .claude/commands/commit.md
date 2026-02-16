---
model: sonnet
---

Generate a commit message and commit staged changes.

First, check state:

!git status
!git diff --cached --stat
!git diff --cached

RULES:
- If nothing is staged, check for unstaged changes:
  - If unstaged changes exist, ask: "Nothing is staged. Stage all changes and commit?"
  - If no changes at all, inform the user and stop.
- NEVER use --no-verify or skip hooks.
- NEVER use --amend unless the user explicitly requests it.

Generate a Conventional Commit message following this format:
```
<type>(<scope>): <short description>

<body - what changed and why, wrapped at 72 chars>

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>
```

Types: feat, fix, refactor, docs, test, chore, style, perf, ci, build
Scope: MUST be one of: api, webapp, shared, plugins, db, docs, ci, deps, config, release
Subject: ALL lowercase (commitlint enforced)
Body lines: max 100 chars each (commitlint enforced)
Body: must have leading blank line after subject

Check recent commits to match the project's existing style:
!git log --oneline -5

Present the commit message to the user:
"Proposed commit message:
```
<message>
```
Commit with this message? (or suggest changes)"

Only commit after the user approves.

Use HEREDOC format for the commit:
```
git commit -m "$(cat <<'EOF'
<message>
EOF
)"
```
