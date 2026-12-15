# ADR-0013: One Deploy Path — Terraform Staging

## Status

Proposed

## Context

ClearCompliance has at least seven ways to put the app somewhere, accumulated
one per era, and nothing says which one is real. That is the problem this
ADR fixes: a new deploy, a trial, or a production incident each starts with
"which deploy path?", and the paths disagree about where the app runs, what
image registry it uses, and which secrets exist.

### Why each path exists

| # | Path | Where it came from | Status after this ADR |
|---|------|-------------------|----------------------|
| 1 | **Kubernetes** — `k8s/` (16 files: base + staging + production + monitoring), `scripts/deploy/{deploy,migrate,rollback}.sh`, `.github/workflows/deploy.yml` | The original deploy design (Feb–Jun 2026): kubectl/kustomize, GHCR images, `clearcompliance-{env}` namespaces, `*.example.com` URLs. `deploy.yml` deploys staging on every push to `main`. | **Frozen.** No cluster was ever provisioned for it: `deploy.yml` references `k8s/production/canary/`, which does not exist, and secrets `KUBE_CONFIG_STAGING` / `KUBE_CONFIG_PRODUCTION` were never the deploy mechanism for the AWS design. |
| 2 | **Docker Compose** — `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.caddy.yml`, `Caddyfile`, `apps/*/Dockerfile` | Local development and demo. Compose is how a developer runs the stack on a laptop (`make dev-db`, `scripts/demo-up.sh`). | **Local/demo only, not a deploy path.** Kept for development. The header of `docker-compose.yml` now says so. |
| 3 | **Imperative AWS bootstrap** — `scripts/deploy-aws.sh` (52 KB, 10 phases) and `scripts/aws-bootstrap.sh` (35 KB, 12 phases) | One-person bootstrap scripts written to stand AWS up from nothing: state backend, ACM certs, Terraform apply, image push, migration, ECS/S3 deploy, GitHub OIDC. `deploy-aws.sh` and `aws-bootstrap.sh` duplicate each other phase-for-phase, and both duplicate what `deploy-aws.yml` now does in CI. | **Frozen as deploy paths.** `deploy-aws.sh` keeps its one-time bootstrap phases only (1–4, 9: prereqs, config, state backend, ACM certs, OIDC); its deploy phases (5–8, 10) refuse to run. `aws-bootstrap.sh` is fully frozen — it has no single-phase mode, so it cannot be split safely. |
| 4 | **Terraform + CI app deploy** — `infra/terraform/` (5 modules + staging/production envs), `.github/workflows/terraform-plan.yml`, `.github/workflows/deploy-aws.yml` | The AWS Sydney (`ap-southeast-2`) design: VPC, ECS Fargate, RDS, ElastiCache, ALB, S3 + CloudFront, Secrets Manager, KMS. Staging is cost-optimised (~$108/month in `infra/terraform/environments/staging/main.tf`). This is also the design PR #126 (AU-hosting decision) records: all data in AWS Sydney. | **The single deploy path (staging only).** See Decision. |
| 5 | **Oracle free-VM trial** — `scripts/deploy-oracle.sh`, `docs/operations/ORACLE_FREE_VM_TRIAL_GUIDE.md`, `docs/operations/TRIAL_DEPLOY_CHECKLIST.md` | June 2026: a $0 trial on an Oracle Cloud Always Free ARM VM, because AWS was never free (NAT ~$33/mo) and the trial was unfunded. Docker Compose on a single VM, demo data only. | **Frozen.** The trial design it served is superseded by the $0 closed technical trial framework (PR #125); the Oracle VM was a cost workaround, not a hosting decision. The running VM, if any, is unaffected — only re-running the bootstrap is blocked. |
| 6 | **Alternative clouds in docs** — `docs/operations/deployment.md` §10 (GCP Cloud Run, Azure Container Apps), §11.1 (Traefik + Let's Encrypt) | Aspirational sections in the Feb 2026 deployment guide. No GCP/Azure code, credentials, or workflows exist. | **Frozen (documentation only).** Marked as such in `deployment.md`; nothing to delete because nothing was built. |
| 7 | **Release images** — `.github/workflows/build.yml`, `.github/workflows/release.yml` | Build pipelines publishing API/webapp images to GHCR on push and on `v*` tags. | **Not a deploy path; unchanged.** They publish images. GHCR images feed the frozen k8s path and the local Docker demo. |

Two facts force the choice rather than merely suggesting it:

- The Terraform staging plan is the only path whose infrastructure was ever
  actually specified end-to-end for the AU-hosting decision (VPC → ECS →
  RDS → ALB → CDN, all `ap-southeast-2`), and `deploy-aws.yml` already
  deploys onto exactly those resource names (`clearcompliance-{env}-cluster`,
  `clearcompliance-{env}-webapp` bucket).
- The Terraform backend was never applied (`backend "s3"` is still commented
  out in staging `main.tf`; only `backend.tf.example` exists), so there is
  no live state to migrate away from — freezing the other paths costs
  nothing already running, and unfreezing one later is a revert, not a
  migration.

## Decision

- **The single deploy path is: Terraform (staging) for infrastructure +
  `deploy-aws.yml` for the application, both staging-only, both in AWS
  Sydney (`ap-southeast-2`).** The documented procedure is
  `docs/operations/deployment.md` §0.
- **Staging only.** The production Terraform environment
  (`infra/terraform/environments/production/`) stays in the repo as code,
  but it is not a deploy target: `terraform-plan.yml` plans staging only
  and `deploy-aws.yml` accepts staging only. Production is a future
  decision (funding, domain, data), not a flag flip.
- **Everything else is frozen, not deleted.** Frozen paths are parked
  (`.github/workflows/deploy.yml` moved to `.github/workflows-disabled/`),
  marked (`FROZEN` headers/banners in code and docs), and guarded (frozen
  scripts exit non-zero with a pointer to this ADR). Nothing is deleted:
  there are no tests covering any deploy script or workflow, so deletion
  would be unverifiable, and a frozen file can be revived by revert.
- **Docker Compose stays for local development and demo only** — it is a
  dev tool, not a deploy target.
- **Bootstrap exception:** the one-time AWS setup the single path still
  needs (Terraform state backend, ACM certs, GitHub OIDC) has no other
  tooling, so `deploy-aws.sh --phase 1|2|3|4|9` remains permitted. Its
  deploy phases (5–8, 10) and full runs are refused. The bootstrap steps
  are also documented as plain commands in `deployment.md` so the script
  is not load-bearing.

## Consequences

- One answer to "how do I deploy?": `deployment.md` §0. No more choosing
  between k8s, Compose, Oracle, and two bootstrap scripts.
- `deploy.yml` can no longer fire on push to `main` and attempt a kubectl
  deploy against a cluster that does not exist. That was the live risk:
  it was the only deploy workflow triggered by pushing to `main`.
- Staging deploys keep working exactly as `deploy-aws.yml` does them today
  (ECR build → ECS run-task migration → ECS service update → S3 sync →
  CloudFront invalidation → smoke tests). Nothing about the live path
  changes in this ADR.
- Production deploys are impossible until someone deliberately unfreezes
  them — by design. The production Terraform code is not deleted, so the
  cost of that decision later is a workflow change, not a rewrite.
- The Oracle trial bootstrap cannot be re-run. If a trial on a free VM is
  ever needed again, unfreeze it via the procedure below rather than
  writing an eighth path.
- `terraform plan` in CI now covers staging only; a production-only
  Terraform mistake will not be caught by CI until production is
  unfrozen. Accepted: production is not a deploy target today.

## Unfreezing a path

1. Open a PR that removes the `FROZEN` guard/banner from that path only,
   restores it to CI/defaults if applicable, and states why the single
   path cannot serve the need.
2. Update this ADR's table (Status → the new state) and
   `docs/operations/deployment.md` §0 in the same PR.
3. Do not unfreeze by editing a frozen script in place on a host. The
   freeze is the record; the PR is the review.
