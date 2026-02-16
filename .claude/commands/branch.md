---
model: haiku
---

Create a new feature branch from latest dev (or main).

First, check current state:

!git status
!git branch --show-current

RULES:
- If there are uncommitted changes, STOP and ask:
  "You have uncommitted changes. Should I stash them, commit them, or abort?"
- Only proceed once the working tree is clean.

Steps:
1. Checkout dev (primary development branch)
2. Pull latest from origin
3. Create and checkout a new branch

Branch naming convention:
- Feature: `feat/$ARGUMENTS` (kebab-case, lowercase)
- Bugfix: `fix/$ARGUMENTS` (if the argument starts with "fix" or "bug")
- Chore: `chore/$ARGUMENTS` (if the argument starts with "chore" or "refactor")
- Default to `feat/` prefix if unclear

If $ARGUMENTS is empty, ask the user to provide a branch name.

Confirm the branch name with the user BEFORE creating it:
"I'll create branch `<name>` from latest dev. Proceed?"
