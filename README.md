# ClearCompliance

Prototype compliance-grade platform for Australian PAYGW/GST obligations with deterministic ledgering, locked periods, and evidence packs.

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

`repo-bootstrap-advisor.sh`

### Modes

- `init`: create a new repo from scratch (files + git + optional GitHub remote)
- `audit`: scan current repo and report gaps vs MVP baseline
- `apply`: apply MVP baseline to current repo (non-destructive where possible)

### Examples

Create a new repo:

```bash
./repo-bootstrap-advisor.sh init
```

Audit the current repo:

```bash
./repo-bootstrap-advisor.sh audit
```

Apply missing baseline files/settings:

```bash
./repo-bootstrap-advisor.sh apply
```

---

## Branching strategy (MVP)

### Recommended (what this repo defaults to)

- `dev`: integration branch (default)
- `main`: “stable milestones” branch (created and pushed, but not default)
- feature branches: `feat/*`, `fix/*`, `chore/*`, `docs/*`

**Flow:**
- Feature branch -> PR -> merge to `dev`
- Periodically PR `dev` -> `main` when you want a stable milestone

### When to use main-only instead

Use **main-only** if:
- You’re solo
- You want the simplest possible workflow
- You are not yet running integration work in parallel

You can add `dev` later at any time.

### When to use dev + release branches (later)

Add `release/*` branches when:
- You have users
- You need hotfixes while continuing work on `dev`
- You need staged releases

---

## Licensing choice

Default is **proprietary** for commercial protection. You can switch later.

---

## Documentation you should fill in

The docs folder contains skeletons you should keep updated:

- `docs/DECISIONS.md`: your locked MVP decisions (period model, ledger invariants, idempotency, contracts, audit hash chain, regulator tokens, demo seed discipline)
- `docs/ARCHITECTURE.md`: how the system is structured
- `docs/DEMO_RUNBOOK.md`: how to demo and stress test
- `docs/CRYPTO_CANONICALIZATION.md`: canonical JSON + hashing story
- `docs/THREAT_MODEL.md`: one-page threat model

These are the fastest way to pass early stakeholder diligence.

---

## GitHub remote creation (optional)

If you have GitHub CLI installed and authenticated:

```bash
gh auth login
```

The script can create and push a private repo, set the default branch, and push both `dev` and `main`.

---

## No CI (by design)

CI is intentionally excluded early to avoid blocking you before real deterministic commands exist.

Add CI only once:
- there is a real root `package.json`
- there are deterministic scripts like `pnpm test`, `pnpm typecheck`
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
- Use `.env` locally (ignored by git).
- If you add connector mocks, ensure redaction exists before storing request/response JSON.
- Keep audit + evidence hashing deterministic and documented.

---

## Next step (typical)

1) Keep docs accurate while you build the mocked product
2) Add a minimal package.json only when you’re ready
3) Add CI only when you have deterministic scripts