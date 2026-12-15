# GitHub Secrets & Variables Setup Guide

> **Last verified:** 24 February 2026 | **Codebase:** v1.43.0 | **Status:** Content verified

This guide documents every secret, variable, and environment required by the ClearCompliance CI/CD workflows.

> **Reference:** [GitHub Docs — Encrypted Secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions) | [Variables](https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/store-information-in-variables)

---

## Quick Reference

| Name | Type | Workflows | Required |
|------|------|-----------|----------|
| `SLACK_WEBHOOK_URL` | Secret | release, deploy, deploy-aws | No |
| `SNYK_TOKEN` | Secret | security | No |
| `GITLEAKS_LICENSE` | Secret | security | No |
| `AWS_DEPLOY_ROLE_ARN` | Secret | deploy-aws, terraform-plan | For AWS deploys |
| `ECR_REPO_API` | Secret | deploy-aws | For AWS deploys |
| `CLOUDFRONT_DISTRIBUTION_ID` | Secret | deploy-aws | No |
| `KUBE_CONFIG_STAGING` | Secret | deploy | **FROZEN (ADR-0013)** — do not set; the k8s path is frozen |
| `KUBE_CONFIG_PRODUCTION` | Secret | deploy | **FROZEN (ADR-0013)** — do not set; the k8s path is frozen |
| `API_URL` | Variable | build, deploy-aws | No (default: `''`) |
| `VITE_API_URL` | Variable | deploy-aws | No (default: `'/api'`) |
| `DEMO_MODE` | Variable | build | No (default: `'false'`) |
| `WEBAPP_URL` | Variable | deploy-aws | No (default: `''`) |

`GITHUB_TOKEN` is auto-provisioned by GitHub Actions and does not need configuration.

---

## What Works Without Any Secrets

These workflows run with zero additional configuration:

| Workflow | File | Trigger |
|----------|------|---------|
| **Test** | `test.yml` | Push to `main`/`dev`, PRs |
| **Build** | `build.yml` | Push to `main`/`dev`/tags, PRs |
| **Release** | `release.yml` | Tag push (`v*`) — release creation works; Slack notification skips |
| **Security** | `security.yml` | Push, PRs, weekly cron — CodeQL and container scans work; Snyk/Gitleaks skip |

---

## Secrets Setup

All secrets are set at: **Settings > Secrets and variables > Actions > New repository secret**

### SLACK_WEBHOOK_URL

Sends deployment and release notifications to a Slack channel.

**Used by:** `release.yml`, `deploy-aws.yml` (`deploy.yml` is frozen, ADR-0013)

**How to obtain:**

1. Go to [api.slack.com/apps](https://api.slack.com/apps) and create a new app (or select an existing one)
2. Under **Incoming Webhooks**, toggle "Activate Incoming Webhooks" on
3. Click **Add New Webhook to Workspace** and select the target channel (e.g. `#deployments`)
4. Copy the webhook URL (format: `https://hooks.slack.com/services/T.../B.../...`)

**Behaviour if missing:** All notification steps have `continue-on-error: true` — workflows complete normally, notifications are silently skipped.

---

### SNYK_TOKEN

Runs dependency vulnerability scanning via Snyk.

**Used by:** `security.yml` (dependency-scan job)

**How to obtain:**

1. Sign up at [snyk.io](https://snyk.io) (free tier available for open source)
2. Go to **Account Settings > API Token**
3. Copy the token

**Behaviour if missing:** Snyk scan step is skipped (`continue-on-error: true`). The `pnpm audit` scan still runs independently.

---

### GITLEAKS_LICENSE

Enables the Gitleaks secret scanning action.

**Used by:** `security.yml` (secret-scan job)

**How to obtain:**

1. Visit [gitleaks.io](https://gitleaks.io) to obtain a license key
2. For open-source repos, Gitleaks works without a license via the CLI; the GitHub Action requires a license for private repos

**Behaviour if missing:** Gitleaks action may skip or produce a warning. TruffleHog (the secondary scanner) runs independently with `continue-on-error: true`.

---

### AWS_DEPLOY_ROLE_ARN

IAM role ARN for OIDC-based authentication from GitHub Actions to AWS. Used for ECR pushes, ECS deploys, S3 syncs, CloudFront invalidations, and Terraform plans.

**Used by:** `deploy-aws.yml`, `terraform-plan.yml`

**How to obtain:**

1. In AWS IAM, create an OIDC identity provider for GitHub Actions:
   - Provider URL: `https://token.actions.githubusercontent.com`
   - Audience: `sts.amazonaws.com`
2. Create an IAM role with a trust policy scoped to this repo:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{
       "Effect": "Allow",
       "Principal": {
         "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
       },
       "Action": "sts:AssumeRoleWithWebIdentity",
       "Condition": {
         "StringEquals": {
           "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
         },
         "StringLike": {
           "token.actions.githubusercontent.com:sub": "repo:matthewdau85/ClearCompliance:*"
         }
       }
     }]
   }
   ```
3. Attach policies: `AmazonECS_FullAccess`, `AmazonECR_FullAccess`, `AmazonS3FullAccess`, `CloudFrontFullAccess`, plus custom Terraform state access
4. Copy the role ARN (format: `arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME`)

**Behaviour if missing:** All AWS deploy and Terraform plan jobs fail immediately.

---

### ECR_REPO_API

The ECR repository name for the API Gateway Docker image (not the full URI — just the repo name).

**Used by:** `deploy-aws.yml`

**How to obtain:**

1. In AWS ECR, create a repository: `clearcompliance/api-gateway`
2. The value is the repository name: `clearcompliance/api-gateway`

**Behaviour if missing:** Docker build-and-push step in AWS deploy fails.

---

### CLOUDFRONT_DISTRIBUTION_ID

CloudFront distribution ID for the webapp, used to invalidate cache after S3 deploy.

**Used by:** `deploy-aws.yml`

**How to obtain:**

1. In AWS CloudFront, find the distribution serving the webapp S3 bucket
2. Copy the Distribution ID (format: `E1ABCDEF123456`)

**Behaviour if missing:** Cache invalidation step is skipped gracefully (the workflow checks for empty value). New content will still propagate when the existing cache TTL expires.

---

### KUBE_CONFIG_STAGING — FROZEN (ADR-0013)

> Do not set this secret. The Kubernetes deploy path (`deploy.yml`) is
> frozen and parked in `.github/workflows-disabled/`; no cluster exists.
> Kept here as a record only.

Base64-encoded kubeconfig for the staging Kubernetes cluster.

**Used by:** `deploy.yml` (deploy-staging job)

**How to obtain:**

1. Export the kubeconfig for the staging cluster:
   ```bash
   kubectl config view --minify --flatten --context=staging
   ```
2. Base64-encode the output:
   ```bash
   kubectl config view --minify --flatten --context=staging | base64 -w0
   ```
3. Use the base64 string as the secret value

**Behaviour if missing:** Staging deploy job fails at kubectl context setup.

---

### KUBE_CONFIG_PRODUCTION — FROZEN (ADR-0013)

> Do not set this secret. The Kubernetes deploy path (`deploy.yml`) is
> frozen and parked in `.github/workflows-disabled/`; no cluster exists.
> Kept here as a record only.

Base64-encoded kubeconfig for the production Kubernetes cluster.

**Used by:** `deploy.yml` (deploy-production and rollback jobs)

**How to obtain:**

Same process as `KUBE_CONFIG_STAGING` but using the production context:

```bash
kubectl config view --minify --flatten --context=production | base64 -w0
```

**Behaviour if missing:** Production deploy job fails at kubectl context setup.

---

## Variables Setup

Variables are set at: **Settings > Secrets and variables > Actions > Variables tab > New repository variable**

Variables can also be scoped to specific environments (staging vs production) under **Settings > Environments > [env] > Environment variables**.

### API_URL

The public URL of the deployed API. Used in Docker build args and smoke tests.

**Used by:** `build.yml`, `deploy-aws.yml`

**Example values:**
- Repository-level: `https://api.clearcompliance.com.au`
- Staging environment: `https://staging-api.clearcompliance.com.au`
- Production environment: `https://api.clearcompliance.com.au`

**Default if unset:** Empty string (webapp connects to same origin).

---

### VITE_API_URL

The API URL baked into the webapp at build time via Vite.

**Used by:** `deploy-aws.yml`

**Example values:**
- `/api` (if using a reverse proxy on the same domain)
- `https://api.clearcompliance.com.au` (if API is on a separate domain)

**Default if unset:** `'/api'`

---

### DEMO_MODE

Controls whether the webapp build includes demo mode.

**Used by:** `build.yml`

**Values:** `'true'` or `'false'`

**Default if unset:** `'false'`

---

### WEBAPP_URL

The public URL of the deployed webapp. Used for smoke tests after deploy.

**Used by:** `deploy-aws.yml`

**Example values:**
- Staging: `https://staging.clearcompliance.com.au`
- Production: `https://app.clearcompliance.com.au`

**Default if unset:** Empty string (smoke test skips).

---

## Environments Setup

Create two environments at: **Settings > Environments > New environment**

### staging

- **Name:** `staging`
- **Protection rules:** None required (auto-deploys on push to `main`)
- **Environment secrets/variables:** Override `API_URL`, `WEBAPP_URL`, `VITE_API_URL` if different from repo-level defaults

### production

- **Name:** `production`
- **Protection rules (recommended):**
  - Required reviewers: at least 1 approver before deploy
  - Wait timer: 5 minutes (allows time to abort)
- **Environment secrets/variables:** Override `API_URL`, `WEBAPP_URL`, `VITE_API_URL` with production values

---

## Verification

After configuring secrets, verify each one works:

| Secret | How to verify |
|--------|--------------|
| `SLACK_WEBHOOK_URL` | Push a `v*` tag and check for the release notification in your Slack channel |
| `SNYK_TOKEN` | Push to `dev` and check the Security workflow's "Dependency Scan" job |
| `GITLEAKS_LICENSE` | Push to `dev` and check the Security workflow's "Secret Scan" job |
| `AWS_DEPLOY_ROLE_ARN` | Run Deploy to AWS manually via Actions > Deploy to AWS > Run workflow (staging) |
| `ECR_REPO_API` | Same as above — check the "Build & Push Images" job |
| `CLOUDFRONT_DISTRIBUTION_ID` | Same as above — check the "Deploy Webapp to S3" job |
| `KUBE_CONFIG_STAGING` | **FROZEN (ADR-0013)** — do not set; the k8s path is frozen |
| `KUBE_CONFIG_PRODUCTION` | **FROZEN (ADR-0013)** — do not set; the k8s path is frozen |

---

## Setup Checklist

Copy this checklist and tick off as you go:

```
[ ] SLACK_WEBHOOK_URL          — Slack incoming webhook
[ ] SNYK_TOKEN                 — Snyk API token
[ ] GITLEAKS_LICENSE           — Gitleaks license key
[ ] AWS_DEPLOY_ROLE_ARN        — AWS IAM OIDC role ARN
[ ] ECR_REPO_API               — ECR repository name
[ ] CLOUDFRONT_DISTRIBUTION_ID — CloudFront distribution ID
[ ] KUBE_CONFIG_STAGING        — FROZEN (ADR-0013), do not set
[ ] KUBE_CONFIG_PRODUCTION     — FROZEN (ADR-0013), do not set
[ ] API_URL (variable)         — API endpoint URL
[ ] VITE_API_URL (variable)    — Webapp build-time API URL
[ ] DEMO_MODE (variable)       — Demo mode flag
[ ] WEBAPP_URL (variable)      — Webapp endpoint URL
[ ] staging environment        — Created in Settings > Environments
[ ] production environment     — Created with protection rules
```
