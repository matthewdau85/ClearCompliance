# Vercel and GitHub Actions deployment policy

**Status:** Implementation draft — activate after Vercel and GitHub settings are verified  
**Date:** 30 November 2026  
**Applies to:** ClearCompliance webapp (apps/webapp)

## Objective

Remove Vercel from the per-commit CI path. GitHub Actions is the source of truth for tests, type checks, security scans and build verification. Vercel is used only for deployments deliberately initiated through the manual GitHub Actions workflow.

This avoids consuming Vercel deployment quota during routine commits, documentation changes and pull-request iteration. It does not increase or bypass Vercel's plan quota for deployments that are actually requested.

## Repository implementation

- apps/webapp/vercel.json sets git.deploymentEnabled to false, disabling automatic Git-triggered deployments for this Vercel project when this file is located at the configured Vercel Root Directory.
- Existing test.yml, build.yml and security.yml workflows remain the CI checks. They run through GitHub Actions and do not require Vercel.
- vercel-deploy.yml is manual-only (workflow_dispatch). It installs workspace dependencies, builds the webapp, pulls the Vercel project settings, creates a prebuilt artefact and deploys it.
- Select preview for a preview deployment or production for a production deployment. Production must use a protected GitHub Environment with required reviewers.

## Required one-time account configuration

Repository files cannot create Vercel or GitHub account secrets or environment protection rules. An account owner must complete these steps:

1. In Vercel, open the clearcompliance-webapp project and confirm Root Directory = apps/webapp. The vercel.json file must be inside that configured root.
2. Confirm the project is linked to the intended Vercel account/team and serves the intended webapp.
3. In GitHub repository Settings → Secrets and variables → Actions, create:
   - VERCEL_TOKEN — a scoped Vercel deployment token.
   - VERCEL_ORG_ID — the Vercel team/user scope ID.
   - VERCEL_PROJECT_ID — the project ID for clearcompliance-webapp.
4. In GitHub Settings → Environments, create preview and production. Configure required reviewers and deployment branch restrictions for production; allow only main for production deployments.
5. Confirm the production environment has the correct Vercel production environment variables and domain configuration.
6. After this repository change is merged, verify that a normal PR commit no longer starts an automatic Vercel build. Then run the manual workflow once against a non-production preview ref and verify the URL and application behaviour.
7. Only after preview verification, test the protected production workflow. Do not deploy this remediation to a live customer environment merely to test the pipeline.

## Important Vercel behaviour

- Disabling Git deployments does not disable Vercel CLI deployments. The manual workflow uses the Vercel CLI.
- Vercel deployment quotas still apply to every deployment that is deliberately created. This design avoids unnecessary automatic deployments; it does not evade plan limits.
- Do not use Vercel's Ignored Build Step as the primary quota workaround: Vercel documents that deployments canceled by that step still count as deployments.
- If the Vercel project root is not apps/webapp, do not assume this configuration will be loaded. Correct the project root or relocate the config to the actual project root before relying on it.
- If the Vercel integration still triggers builds, disconnect the Git repository in Vercel Project Settings → Git and continue with the manual CLI workflow.

## CI and deployment separation

| Activity | System | Trigger |
|---|---|---|
| Lint, typecheck, format, unit/integration/E2E tests | GitHub Actions | Push / pull request |
| Docker build and image validation | GitHub Actions | Push / pull request |
| Security and dependency scans | GitHub Actions | Push / pull request / schedule |
| Vercel preview deployment | GitHub Actions + Vercel CLI | Manual dispatch |
| Vercel production deployment | GitHub Actions + Vercel CLI | Manual dispatch + protected environment approval |

## Rollback

Use the Vercel dashboard deployment history to promote a known-good deployment or redeploy a previous verified commit. Record the deployed commit SHA and URL in the GitHub Actions run summary. A successful deployment is not proof that the application is legally, regulatorily or operationally approved for customer use.
