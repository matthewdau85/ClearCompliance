#!/usr/bin/env bash
set -euo pipefail

# repo-bootstrap-advisor.sh
# MVP repo bootstrap + re-runnable audit/apply. NO CI. NO workflows.
# Designed for WSL/Linux. ASCII, LF.
#
# Commands:
#   ./repo-bootstrap-advisor.sh init
#   ./repo-bootstrap-advisor.sh audit
#   ./repo-bootstrap-advisor.sh apply
#   ./repo-bootstrap-advisor.sh help
#
# Notes:
# - Stores config at: .repo-bootstrap/plan.json
# - Can re-run audit/apply to check or adjust repo setup
# - Uses gh (optional) for GitHub repo creation + settings

say() { printf "%s\n" "$*"; }
die() { printf "ERROR: %s\n" "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

trim() { echo "${1:-}" | sed -e 's/^[[:space:]]\+//' -e 's/[[:space:]]\+$//'; }
lower() { echo "${1:-}" | tr '[:upper:]' '[:lower:]'; }

is_yes() {
  local a
  a="$(lower "$(trim "${1:-}")")"
  [[ "$a" == "y" || "$a" == "yes" || "$a" == "true" || "$a" == "1" ]]
}

prompt() {
  local q="${1:-}" def="${2:-}"
  local ans=""
  if [ -n "$def" ]; then
    read -r -p "$q [$def]: " ans || true
    ans="$(trim "$ans")"
    if [ -z "$ans" ]; then ans="$def"; fi
  else
    read -r -p "$q: " ans || true
    ans="$(trim "$ans")"
  fi
  printf "%s" "$ans"
}

confirm() {
  local q="${1:-Are you sure?}" def="${2:-no}"
  local ans
  ans="$(prompt "$q (yes/no)" "$def")"
  is_yes "$ans"
}

require_tools() {
  have git || die "git is required"
  have jq || die "jq is required (sudo apt install -y jq)"
}

repo_root_or_empty() {
  # Print repo root if inside a git repo, else print empty string.
  if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    git rev-parse --show-toplevel
  else
    echo ""
  fi
}

mkdirp() { mkdir -p "$1"; }

json_get() {
  local file="$1" key="$2"
  jq -r "$key // empty" "$file" 2>/dev/null || true
}

json_set_atomic() {
  local file="$1"
  local tmp
  tmp="$(mktemp)"
  cat > "$tmp"
  mkdirp "$(dirname "$file")"
  mv "$tmp" "$file"
}

write_file_if_missing() {
  local path="$1"
  local content="$2"
  if [ -f "$path" ]; then
    return 0
  fi
  mkdirp "$(dirname "$path")"
  printf "%s" "$content" > "$path"
}

write_file_overwrite() {
  local path="$1"
  local content="$2"
  mkdirp "$(dirname "$path")"
  printf "%s" "$content" > "$path"
}

# --------------------------
# Templates (NO CI)
# --------------------------

T_GITIGNORE=$'node_modules/\ndist/\nbuild/\ncoverage/\n.playwright/\n.env\n.env.*\n.DS_Store\n*.log\n.vscode/\n.idea/\n'

T_EDITORCONFIG=$'root = true\n\n[*]\ncharset = utf-8\nend_of_line = lf\ninsert_final_newline = true\ntrim_trailing_whitespace = true\n\n[*.md]\ntrim_trailing_whitespace = false\n\n[*.{js,jsx,ts,tsx,json,yml,yaml,css,scss,html,md}]\nindent_style = space\nindent_size = 2\n'

# Ensures LF normalization. Avoid CRLF drift via WSL/Windows tooling.
T_GITATTRIBUTES=$'* text=auto eol=lf\n*.png binary\n*.jpg binary\n*.jpeg binary\n*.gif binary\n*.pdf binary\n*.zip binary\n'

T_CODEOWNERS_HEADER=$'# Code owners\n# Use GitHub usernames or teams.\n# Example:\n# * @yourhandle\n'

T_SECURITY=$'# Security Policy\n\n## Reporting a Vulnerability\n\nIf you believe you have found a security vulnerability, please do not open a public issue.\nInstead, contact the maintainer privately.\n\n## Prototype Disclaimer\n\nThis repository may contain prototype code and documentation.\nDo not store production secrets here.\n'

T_CONTRIBUTING=$'# Contributing (MVP)\n\n## Branching\n- Default integration branch: dev\n- Feature branches: feat/<short>, fix/<short>, chore/<short>, docs/<short>\n- Merge into dev via PR.\n- Merge dev -> main only when you are ready to tag a stable milestone.\n\n## Commit messages\nUse conventional-ish prefixes:\n- feat: ...\n- fix: ...\n- chore: ...\n- docs: ...\n- sec: ...\n\n## No secrets\n- Never commit API keys, tokens, passwords, private keys.\n- Use .env locally (ignored by git).\n'

T_PULL_REQUEST_TEMPLATE=$'## What\n\n## Why\n\n## How\n\n## Risk\n\n## Evidence / Screenshots\n\n## Checklist\n- [ ] No secrets committed\n- [ ] Docs updated if needed\n'

T_DOCS_INDEX=$'# Documentation\n\n## MVP docs\n- DECISIONS.md\n- ARCHITECTURE.md\n- DEMO_RUNBOOK.md\n- CRYPTO_CANONICALIZATION.md\n- THREAT_MODEL.md\n'

T_DECISIONS=$'# Decisions (MVP locked)\n\nThis document records MVP decisions for ClearCompliance / APGMS.\n\n## Product posture\n- Prototype, but enforces compliance-grade determinism/auditability.\n\n## Period model\n- Default quarterly periods, with option for monthly.\n- Periods can be locked.\n- Evidence packs must be tied to a locked period and be provably \"as-at\".\n\n## Ledger invariants\n- Entry types + validation rules.\n- Balance recomputation function with golden fixtures.\n- Idempotency key support for posting.\n\n## Idempotency across mutations\n- MVP: store response JSON (practical) with redaction.\n- Request dedupe table.\n- Transaction boundaries around critical writes.\n\n## Contracts / schema validation\n- MVP: Zod across all endpoints.\n- Zod schemas in packages/shared/contracts.\n- Shared contract types consumed by UI + API.\n\n## Connector credential storage\n- MVP encryption: app-managed key (env var).\n- Audit events on secret changes.\n\n## Audit log tamper story\n- MVP: hash chaining enabled.\n- Each audit event stores prevHash and eventHash.\n- eventHash = sha256(canonicalJson(eventFields + prevHash)).\n\n## Evidence verification\n- Provide verify command and manifest verification.\n- Signature placeholder.\n\n## Regulator access\n- RegulatorToken(scope=\"EVIDENCE_READ_TENANT\")\n- Middleware restricts endpoints to evidence-only.\n- Logs regulator access.\n\n## Demo seed\n- MVP: seed core tables only:\n  - org/user\n  - tax profile\n  - designated account\n  - period(s)\n  - ledger entries\n  - obligations\n  - one evidence pack\n- Deterministic fixtures with explicit dates that sit inside the chosen quarter/month.\n- Predictable lock/reopen behavior.\n\n## Tests\n- Unit/integration: Vitest\n- E2E smoke: Playwright\n- MVP test floor:\n  - tax engine determinism\n  - ledger recompute invariants\n  - evidence canonicalization snapshot\n  - setup gating integration\n  - tenant isolation integration\n  - e2e smoke: login -> setup -> dashboard\n\n## Config\n- MVP: Zod config schema.\n- Validate on startup.\n- Fail fast + print redacted config summary.\n'

T_ARCHITECTURE=$'# Architecture (MVP)\n\n## High-level\nClearCompliance / APGMS is a prototype, Australia-only control plane for PAYGW/GST obligations.\nIt enforces deterministic calculations, period locking, and regulator-grade evidence packs.\n\n## MVP components (planned)\n- Webapp (React)\n- API gateway (Fastify)\n- Shared contracts (Zod schemas + types)\n- Tax engine (deterministic)\n- Ledger (invariant-checked)\n- Evidence pack generator + verifier\n- Mock connectors (normalized events)\n\n## Multi-tenant model (MVP)\n- Server enforces org scoping for all queries.\n- No endpoint accepts orgId from clients.\n- Tenant isolation tests exist.\n'

T_CRYPTO_CANON=$'# Canonicalization & Hashing (MVP)\n\n## Canonical JSON\nDefine and use one canonicalization algorithm everywhere evidence/audit hashing is used.\n\nMVP rules (example; adjust if needed):\n- UTF-8\n- Stable key ordering (lexicographic)\n- No insignificant whitespace\n- Numbers normalized (no NaN/Infinity)\n- Dates/times normalized to ISO-8601 UTC (Z)\n\n## Hash chaining\nEach audit event stores:\n- prevHash\n- eventHash = sha256(canonicalJson(eventFields + prevHash))\n\n## Evidence packs\n- Manifest contains checksums for all pack files.\n- Verification recomputes and compares.\n- Signature placeholder for future.\n'

T_THREAT_MODEL=$'# Threat Model (MVP)\n\n## Attacker goals\n- Steal tokens\n- Extract connector secrets\n- Break tenant isolation\n- Tamper with evidence/audit logs\n\n## Top risks\n- Token theft\n- Credential exposure\n- Tenant breakout\n- Non-deterministic evidence\n\n## MVP mitigations\n- Tenant scoping enforced server-side\n- No orgId accepted from clients\n- Encrypted credential storage (env key)\n- Audit hash chaining\n- Evidence pack checksums + verifier\n- Structured logging with requestId + redaction\n'

T_DEMO_RUNBOOK=$'# Demo Runbook (MVP)\n\n## Goal\nDemonstrate a fully mocked app that behaves like the production design intent:\n- Setup gating\n- Period selection (quarterly default, monthly optional)\n- Deterministic ledger + obligations\n- Evidence pack generation tied to locked period\n- Evidence verification\n- Regulator read-only access token flow\n\n## Deterministic dates\nUse explicit fixture dates that sit inside the seeded period.\nNever use \"today\"-relative fixtures.\n\n## One-click demo mode (MVP)\nEventually: pnpm demo:up\nMVP now: a scripted runbook is sufficient.\n\n## Suggested demo flow\n1) Login (demo user)\n2) Setup wizard completes tenant profile\n3) Dashboard shows current period (seeded)\n4) View obligations and ledger recompute\n5) Lock period\n6) Generate evidence pack\n7) Verify evidence pack (CLI)\n8) Open regulator mode (token)\n\n## Stress testing (MVP)\n- Rerun seed and confirm idempotency\n- Attempt duplicate submissions with same idempotency key\n- Attempt cross-tenant access and confirm 403/404\n- Lock period and confirm immutability\n- Verify evidence pack checksums\n\n## Edge cases to demonstrate\n- Period rollover\n- Lock/reopen behavior (predictable)\n- Missing connector events -> obligations still deterministic (with empty inputs)\n- Redaction in stored responses\n'

# A detailed README will be written (overwrite) during init/apply.
# (Kept in separate function for readability.)

readme_content() {
  local repo_name="$1"
  local repo_desc="$2"
  cat <<EOF
# ${repo_name}

${repo_desc}

This repository is intentionally bootstrapped as an **MVP, NO-CI** repo with strong hygiene:
- Clear documentation skeleton
- Line-ending normalization (LF)
- Security basics (no secrets)
- Branching and contribution conventions
- Optional GitHub remote creation

The goal is to avoid early friction while still looking credible to stakeholders.

---

## What this repo is (MVP posture)

**Prototype, but compliance-grade in design intent.**

Even while mocked, the product posture is:
- Deterministic computations and outputs
- Locked periods and “as-at” evidence
- Auditability (hash chaining)
- Tenant isolation by default

---

## How to use the bootstrap script

This repo is created/managed by:

\`repo-bootstrap-advisor.sh\`

### Modes

- \`init\`: create a new repo from scratch (files + git + optional GitHub remote)
- \`audit\`: scan current repo and report gaps vs MVP baseline
- \`apply\`: apply MVP baseline to current repo (non-destructive where possible)

### Examples

Create a new repo:

\`\`\`bash
./repo-bootstrap-advisor.sh init
\`\`\`

Audit the current repo:

\`\`\`bash
./repo-bootstrap-advisor.sh audit
\`\`\`

Apply missing baseline files/settings:

\`\`\`bash
./repo-bootstrap-advisor.sh apply
\`\`\`

---

## Branching strategy (MVP)

### Recommended (what this repo defaults to)

- \`dev\`: integration branch (default)
- \`main\`: “stable milestones” branch (created and pushed, but not default)
- feature branches: \`feat/*\`, \`fix/*\`, \`chore/*\`, \`docs/*\`

**Flow:**
- Feature branch -> PR -> merge to \`dev\`
- Periodically PR \`dev\` -> \`main\` when you want a stable milestone

### When to use main-only instead

Use **main-only** if:
- You’re solo
- You want the simplest possible workflow
- You are not yet running integration work in parallel

You can add \`dev\` later at any time.

### When to use dev + release branches (later)

Add \`release/*\` branches when:
- You have users
- You need hotfixes while continuing work on \`dev\`
- You need staged releases

---

## Licensing choice

Default is **proprietary** for commercial protection. You can switch later.

---

## Documentation you should fill in

The docs folder contains skeletons you should keep updated:

- \`docs/DECISIONS.md\`: your locked MVP decisions (period model, ledger invariants, idempotency, contracts, audit hash chain, regulator tokens, demo seed discipline)
- \`docs/ARCHITECTURE.md\`: how the system is structured
- \`docs/DEMO_RUNBOOK.md\`: how to demo and stress test
- \`docs/CRYPTO_CANONICALIZATION.md\`: canonical JSON + hashing story
- \`docs/THREAT_MODEL.md\`: one-page threat model

These are the fastest way to pass early stakeholder diligence.

---

## GitHub remote creation (optional)

If you have GitHub CLI installed and authenticated:

\`\`\`bash
gh auth login
\`\`\`

The script can create and push a private repo, set the default branch, and push both \`dev\` and \`main\`.

---

## No CI (by design)

CI is intentionally excluded early to avoid blocking you before real deterministic commands exist.

Add CI only once:
- there is a real root \`package.json\`
- there are deterministic scripts like \`pnpm test\`, \`pnpm typecheck\`
- the demo scripts are deterministic and idempotent

---

## “pnpm workspace or not?”

This bootstrap script does **not** force a Node/pnpm structure.

Choose **workspace** if:
- you plan multiple packages (webapp, api, shared contracts, tax engine)
- you want shared tooling and consistent dependency management

Choose **single package** if:
- you’re prototyping a single service first
- you want minimal structure

You can migrate to a pnpm workspace later without changing the repo hygiene baseline.

---

## Security baseline (MVP)

- Do not commit secrets.
- Use \`.env\` locally (ignored by git).
- If you add connector mocks, ensure redaction exists before storing request/response JSON.
- Keep audit + evidence hashing deterministic and documented.

---

## Next step (typical)

1) Keep docs accurate while you build the mocked product
2) Add a minimal package.json only when you’re ready
3) Add CI only when you have deterministic scripts

EOF
}

# --------------------------
# Plan handling
# --------------------------

plan_dir=".repo-bootstrap"
plan_file="$plan_dir/plan.json"

write_plan() {
  local rootDir="$1" repoName="$2" repoDesc="$3" defaultBranch="$4" visibility="$5" license="$6" codeowners="$7"
  local createGithubRemote="$8" githubOwner="$9" makeMain="${10}" setDefault="${11}"

  local j
  j="$(jq -n \
    --arg rootDir "$rootDir" \
    --arg repoName "$repoName" \
    --arg repoDesc "$repoDesc" \
    --arg defaultBranch "$defaultBranch" \
    --arg visibility "$visibility" \
    --arg license "$license" \
    --arg codeowners "$codeowners" \
    --arg githubOwner "$githubOwner" \
    --arg makeMain "$makeMain" \
    --arg setDefault "$setDefault" \
    --arg createGithubRemote "$createGithubRemote" \
    '{
      rootDir: $rootDir,
      repoName: $repoName,
      repoDesc: $repoDesc,
      defaultBranch: $defaultBranch,
      visibility: $visibility,
      license: $license,
      codeowners: $codeowners,
      githubOwner: $githubOwner,
      createGithubRemote: ($createGithubRemote == "true"),
      createMainBranch: ($makeMain == "true"),
      setGithubDefaultBranch: ($setDefault == "true"),
      noCI: true
    }'
  )"
  json_set_atomic "$plan_file" <<<"$j"
}

load_plan_or_die() {
  [ -f "$plan_file" ] || die "Missing $plan_file. Run: ./repo-bootstrap-advisor.sh init"
}

# --------------------------
# Repo baseline apply
# --------------------------

ensure_repo_baseline_files() {
  local codeowners_owner="$1"
  local repo_name="$2"
  local repo_desc="$3"
  local license="$4"

  write_file_if_missing ".gitignore" "$T_GITIGNORE"
  write_file_if_missing ".editorconfig" "$T_EDITORCONFIG"
  write_file_if_missing ".gitattributes" "$T_GITATTRIBUTES"

  mkdirp ".github"
  write_file_if_missing ".github/pull_request_template.md" "$T_PULL_REQUEST_TEMPLATE"

  mkdirp ".github/ISSUE_TEMPLATE"
  write_file_if_missing ".github/ISSUE_TEMPLATE/bug_report.md" $'# Bug report\n\n## What happened\n\n## Expected\n\n## Steps to reproduce\n\n## Logs/screenshots\n'
  write_file_if_missing ".github/ISSUE_TEMPLATE/feature_request.md" $'# Feature request\n\n## What\n\n## Why\n\n## Acceptance criteria\n'

  mkdirp ".github"
  write_file_if_missing ".github/CODEOWNERS" "${T_CODEOWNERS_HEADER}* ${codeowners_owner}\n"

  write_file_if_missing "SECURITY.md" "$T_SECURITY"
  write_file_if_missing "CONTRIBUTING.md" "$T_CONTRIBUTING"

  mkdirp "docs"
  write_file_if_missing "docs/README.md" "$T_DOCS_INDEX"
  write_file_if_missing "docs/DECISIONS.md" "$T_DECISIONS"
  write_file_if_missing "docs/ARCHITECTURE.md" "$T_ARCHITECTURE"
  write_file_if_missing "docs/DEMO_RUNBOOK.md" "$T_DEMO_RUNBOOK"
  write_file_if_missing "docs/CRYPTO_CANONICALIZATION.md" "$T_CRYPTO_CANON"
  write_file_if_missing "docs/THREAT_MODEL.md" "$T_THREAT_MODEL"

  # README is overwritten (detailed) because it is meant to be the front door.
  write_file_overwrite "README.md" "$(readme_content "$repo_name" "$repo_desc")"

  # License file
  if [ ! -f "LICENSE" ]; then
    case "$(lower "$license")" in
      mit)
        printf "%s\n" "MIT License" "" "Copyright (c) $(date +%Y) ${codeowners_owner}" "" \
          "Permission is hereby granted, free of charge, to any person obtaining a copy" \
          "of this software and associated documentation files (the \"Software\"), to deal" \
          "in the Software without restriction, including without limitation the rights" \
          "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell" \
          "copies of the Software, and to permit persons to whom the Software is" \
          "furnished to do so, subject to the following conditions:" "" \
          "THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND." > LICENSE
        ;;
      unlicense)
        printf "%s\n" "This is free and unencumbered software released into the public domain." > LICENSE
        ;;
      proprietary|*)
        printf "%s\n" "Proprietary - All Rights Reserved" > LICENSE
        ;;
    esac
  fi

  # Bootstrap plan dir
  mkdirp "$plan_dir"
}

git_init_if_needed() {
  if [ ! -d ".git" ]; then
    git init >/dev/null
  fi
}

git_has_commits() {
  git rev-parse --verify HEAD >/dev/null 2>&1
}

git_current_branch() {
  git rev-parse --abbrev-ref HEAD 2>/dev/null || echo ""
}

git_ensure_branch() {
  local name="$1"
  if git show-ref --verify --quiet "refs/heads/$name"; then
    return 0
  fi
  git branch "$name"
}

git_checkout_branch() {
  local name="$1"
  # use switch if available
  if git switch "$name" >/dev/null 2>&1; then
    return 0
  fi
  git checkout "$name" >/dev/null 2>&1 || die "Failed to checkout branch: $name"
}

git_commit_if_dirty() {
  local msg="$1"
  if [ -n "$(git status --porcelain=v1)" ]; then
    git add -A
    git commit -m "$msg" >/dev/null
    return 0
  fi
  return 1
}

gh_ready() {
  have gh || return 1
  gh auth status >/dev/null 2>&1 || return 1
  return 0
}

gh_repo_exists() {
  local owner="$1" repo="$2"
  gh repo view "$owner/$repo" >/dev/null 2>&1
}

gh_remote_present() {
  git remote get-url origin >/dev/null 2>&1
}

gh_create_or_attach_remote() {
  local owner="$1" repo="$2" visibility="$3"
  local vis_flag="--private"
  if [ "$(lower "$visibility")" == "public" ]; then vis_flag="--public"; fi

  if gh_remote_present; then
    return 0
  fi

  if gh_repo_exists "$owner" "$repo"; then
    say "GitHub repo exists already. Attaching remote origin."
    git remote add origin "https://github.com/$owner/$repo.git"
    return 0
  fi

  say "Creating GitHub repo $owner/$repo ($visibility) and adding remote origin."
  gh repo create "$repo" $vis_flag --source=. --remote=origin >/dev/null
}

gh_push_branch() {
  local branch="$1"
  git push -u origin "$branch" >/dev/null
}

gh_set_default_branch() {
  local owner="$1" repo="$2" branch="$3"
  gh repo edit "$owner/$repo" --default-branch "$branch" >/dev/null
}

# --------------------------
# Audit
# --------------------------

audit_repo() {
  require_tools
  local root
  root="$(repo_root_or_empty)"
  [ -n "$root" ] || die "Not inside a git repo. Run init or cd into a repo and run apply/audit."

  cd "$root"

  say "============================================================"
  say "Audit: MVP baseline (NO CI)"
  say "Repo: $root"
  say "============================================================"

  local fail=0

  # Must not contain workflows (NO CI)
  if [ -d ".github/workflows" ]; then
    say "[WARN] Found .github/workflows. This bootstrap is NO CI by design."
    say "       If you want, remove the folder or leave it (but it violates this baseline)."
  else
    say "[OK] No CI workflows present."
  fi

  # Core hygiene
  for f in .gitignore .editorconfig .gitattributes README.md LICENSE SECURITY.md CONTRIBUTING.md; do
    if [ -f "$f" ]; then
      say "[OK] $f"
    else
      say "[MISSING] $f"
      fail=1
    fi
  done

  # Docs
  for f in docs/README.md docs/DECISIONS.md docs/ARCHITECTURE.md docs/DEMO_RUNBOOK.md docs/CRYPTO_CANONICALIZATION.md docs/THREAT_MODEL.md; do
    if [ -f "$f" ]; then
      say "[OK] $f"
    else
      say "[MISSING] $f"
      fail=1
    fi
  done

  # Git state
  if git_has_commits; then
    say "[OK] git has commits"
  else
    say "[FAIL] git has no commits"
    fail=1
  fi

  local b
  b="$(git_current_branch)"
  say "[INFO] current branch: $b"

  if [ -f "$plan_file" ]; then
    say "[OK] plan file: $plan_file"
    say "[INFO] plan defaultBranch: $(json_get "$plan_file" '.defaultBranch')"
  else
    say "[WARN] no plan file found at $plan_file (apply/init will create it)."
  fi

  # Remote
  if gh_remote_present; then
    say "[OK] origin remote present: $(git remote get-url origin)"
  else
    say "[INFO] origin remote not present"
  fi

  if [ "$fail" -eq 0 ]; then
    say "============================================================"
    say "Audit result: PASS (baseline present)"
    say "============================================================"
  else
    say "============================================================"
    say "Audit result: NEEDS APPLY (missing items found)"
    say "Run: ./repo-bootstrap-advisor.sh apply"
    say "============================================================"
  fi
}

# --------------------------
# Apply
# --------------------------

apply_repo() {
  require_tools
  local root
  root="$(repo_root_or_empty)"
  [ -n "$root" ] || die "Not inside a git repo. cd into the repo and run apply."

  cd "$root"

  # load plan if present; else interactively gather minimal info
  local repoName repoDesc defaultBranch visibility license codeowners githubOwner createGithubRemote createMainBranch setGithubDefaultBranch

  if [ -f "$plan_file" ]; then
    repoName="$(json_get "$plan_file" '.repoName')"
    repoDesc="$(json_get "$plan_file" '.repoDesc')"
    defaultBranch="$(json_get "$plan_file" '.defaultBranch')"
    visibility="$(json_get "$plan_file" '.visibility')"
    license="$(json_get "$plan_file" '.license')"
    codeowners="$(json_get "$plan_file" '.codeowners')"
    githubOwner="$(json_get "$plan_file" '.githubOwner')"
    createGithubRemote="$(json_get "$plan_file" '.createGithubRemote')"
    createMainBranch="$(json_get "$plan_file" '.createMainBranch')"
    setGithubDefaultBranch="$(json_get "$plan_file" '.setGithubDefaultBranch')"
  else
    repoName="$(basename "$root")"
    repoDesc="$(prompt "One-line description" "Prototype workspace")"
    defaultBranch="$(prompt "Default branch name" "dev")"
    visibility="$(prompt "GitHub visibility (private/public)" "private")"
    license="$(prompt "License (mit/unlicense/proprietary)" "proprietary")"
    codeowners="$(prompt "CODEOWNERS default owner (e.g. @yourhandle)" "@matthewdau85")"
    githubOwner="$(prompt "GitHub owner/user" "matthewdau85")"
    createGithubRemote="$(prompt "Create/attach GitHub remote now? (yes/no)" "yes")"
    createMainBranch="$(prompt "Ensure main branch exists (yes/no)" "yes")"
    setGithubDefaultBranch="$(prompt "Set GitHub default branch to defaultBranch (yes/no)" "yes")"
    write_plan "$root" "$repoName" "$repoDesc" "$defaultBranch" "$visibility" "$license" "$codeowners" \
      "$(is_yes "$createGithubRemote" && echo true || echo false)" \
      "$githubOwner" \
      "$(is_yes "$createMainBranch" && echo true || echo false)" \
      "$(is_yes "$setGithubDefaultBranch" && echo true || echo false)"
  fi

  say "Applying MVP baseline (NO CI) to: $root"

  ensure_repo_baseline_files "$codeowners" "$repoName" "$repoDesc" "$license"

  # ensure no workflows directory if strict (we won't delete automatically, but warn)
  if [ -d ".github/workflows" ]; then
    say "[WARN] .github/workflows exists. Baseline is NO CI. Consider removing it."
  fi

  git_init_if_needed

  # ensure commits
  if ! git_has_commits; then
    git add -A
    git commit -m "chore: initial repo scaffold (no CI)" >/dev/null
  else
    git_commit_if_dirty "chore: apply repo baseline (no CI)" >/dev/null || true
  fi

  # branch setup
  # We assume current branch is fine; ensure defaultBranch exists and checkout it.
  git_ensure_branch "$defaultBranch"
  git_checkout_branch "$defaultBranch"

  # create main if requested
  if is_yes "$createMainBranch"; then
    git_ensure_branch "main"
  fi

  # remote
  if is_yes "$createGithubRemote"; then
    if ! gh_ready; then
      say "[WARN] gh not ready (missing or not authenticated). Skipping remote creation."
      say "       Run: gh auth login"
    else
      gh_create_or_attach_remote "$githubOwner" "$repoName" "$visibility"
      # push default branch
      gh_push_branch "$defaultBranch"
      # push main if exists
      if git show-ref --verify --quiet "refs/heads/main"; then
        gh_push_branch "main"
      fi
      if is_yes "$setGithubDefaultBranch"; then
        gh_set_default_branch "$githubOwner" "$repoName" "$defaultBranch" || true
      fi
    fi
  fi

  say "Done."
  say "Repo: $(pwd)"
  say "Branch: $(git_current_branch)"
  say "Remote: $(git remote -v 2>/dev/null || true)"
}

# --------------------------
# Init (new repo)
# --------------------------

init_repo() {
  require_tools

  say "============================================================"
  say "Repo Bootstrap (MVP, NO CI) + Re-runnable audit/apply"
  say "============================================================"
  say "Detected:"
  say "- git: $(git --version | awk '{print $3}')"
  say "- jq:  yes"
  say "- gh:  $(have gh && echo yes || echo no) (optional)"
  say ""

  # Recommend absolute path to avoid nesting mistakes.
  local parent_default="/home/matth/src"
  local parent repoName repoDesc defaultBranch visibility license codeowners
  local createGithubRemote githubOwner createMainBranch setGithubDefaultBranch

  parent="$(prompt "Where should the repo live (ABSOLUTE parent folder)" "$parent_default")"
  parent="$(trim "$parent")"
  # if relative, resolve
  if [[ "$parent" != /* ]]; then
    say "[WARN] You entered a relative path. Resolving against current directory."
    parent="$(realpath -m "$parent")"
  fi
  [ -d "$parent" ] || die "Parent folder does not exist: $parent"

  repoName="$(prompt "Repo name (folder + GitHub repo name)" "ClearCompliance")"
  repoName="$(trim "$repoName")"
  [ -n "$repoName" ] || die "Repo name required"

  repoDesc="$(prompt "One-line description for README" "Prototype workspace")"
  defaultBranch="$(prompt "Default branch name" "dev")"
  defaultBranch="$(trim "$defaultBranch")"
  [ -n "$defaultBranch" ] || die "Default branch required"

  visibility="$(prompt "GitHub visibility (private/public)" "private")"
  license="$(prompt "License (mit/unlicense/proprietary)" "proprietary")"
  codeowners="$(prompt "CODEOWNERS default owner (e.g. @yourhandle)" "@matthewdau85")"

  createGithubRemote="$(prompt "Create GitHub remote repo with gh now? (yes/no)" "yes")"
  githubOwner="$(prompt "GitHub owner/user" "matthewdau85")"

  createMainBranch="$(prompt "Create main branch too? (yes/no)" "yes")"
  setGithubDefaultBranch="$(prompt "Set GitHub default branch to $defaultBranch? (yes/no)" "yes")"

  local rootDir="$parent/$repoName"
  if [ -e "$rootDir" ]; then
    die "Target folder exists: $rootDir (move it or choose a different repo name)"
  fi

  mkdirp "$rootDir"
  cd "$rootDir"

  # Save plan
  write_plan "$rootDir" "$repoName" "$repoDesc" "$defaultBranch" "$visibility" "$license" "$codeowners" \
    "$(is_yes "$createGithubRemote" && echo true || echo false)" \
    "$githubOwner" \
    "$(is_yes "$createMainBranch" && echo true || echo false)" \
    "$(is_yes "$setGithubDefaultBranch" && echo true || echo false)"

  # Init git
  git init >/dev/null

  # Apply baseline files
  ensure_repo_baseline_files "$codeowners" "$repoName" "$repoDesc" "$license"

  # Initial commit
  git add -A
  git commit -m "chore: initial repo scaffold (no CI)" >/dev/null

  # Branching
  # Create default branch if not main; then checkout it.
  # If init created "master" or "main", we just create/checkout desired branch and leave others alone.
  git_ensure_branch "$defaultBranch"
  git_checkout_branch "$defaultBranch"

  if is_yes "$createMainBranch"; then
    git_ensure_branch "main"
  fi

  # Remote
  if is_yes "$createGithubRemote"; then
    if ! gh_ready; then
      say "[WARN] gh not ready. Skipping remote creation."
      say "       Install: sudo apt install -y gh"
      say "       Auth:    gh auth login"
    else
      gh_create_or_attach_remote "$githubOwner" "$repoName" "$visibility"
      gh_push_branch "$defaultBranch"
      if git show-ref --verify --quiet "refs/heads/main"; then
        gh_push_branch "main"
      fi
      if is_yes "$setGithubDefaultBranch"; then
        gh_set_default_branch "$githubOwner" "$repoName" "$defaultBranch" || true
      fi
    fi
  fi

  say ""
  say "Done."
  say "Repo: $(pwd)"
  say "Branch: $(git_current_branch)"
  if gh_remote_present; then
    say "Remote: $(git remote get-url origin)"
  else
    say "Remote: (none)"
  fi
  say ""
  say "Next:"
  say "- ./repo-bootstrap-advisor.sh audit   (to scan baseline)"
  say "- ./repo-bootstrap-advisor.sh apply   (to apply baseline changes later)"
}

usage() {
  cat <<EOF
repo-bootstrap-advisor.sh (MVP, NO CI)

Usage:
  ./repo-bootstrap-advisor.sh init
  ./repo-bootstrap-advisor.sh audit
  ./repo-bootstrap-advisor.sh apply
  ./repo-bootstrap-advisor.sh help
EOF
}

main() {
  local cmd="${1:-help}"
  case "$cmd" in
    init) init_repo ;;
    audit) audit_repo ;;
    apply) apply_repo ;;
    help|--help|-h) usage ;;
    *) usage; exit 1 ;;
  esac
}

main "$@"
