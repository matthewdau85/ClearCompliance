# FROZEN — Kubernetes manifests

**Status: frozen since 2026-11-29 (ADR-0013). Do not apply these manifests.**

These manifests were the original deploy design (Feb–Jun 2026): kubectl /
kustomize, GHCR images, `clearcompliance-{env}` namespaces. They are frozen
because no cluster was ever provisioned for them — the deploy workflow that
used them (`.github/workflows/deploy.yml`, now parked in
`.github/workflows-disabled/`) referenced `k8s/production/canary/`, which
does not exist, and the AWS design superseded them.

**The single deploy path is Terraform staging + `deploy-aws.yml`:**
see `docs/operations/deployment.md` §0 and
`docs/adr/0013-single-deploy-path.md`.

The files are kept (not deleted) because there are no tests covering them,
so deletion would be unverifiable — and a frozen file can be revived by
revert. To unfreeze, follow the procedure in ADR-0013: a PR that removes
the freeze markers and states why the single path cannot serve the need.
