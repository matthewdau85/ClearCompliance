# ClearCompliance

Australian tax-compliance software in development, with a TypeScript API,
React web application and supporting packages for calculations, records and
integrations.

[![License: Proprietary](https://img.shields.io/badge/License-Proprietary-red.svg)](LICENSE)
[![CI](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/matthewdau85/ClearCompliance/actions/workflows/test.yml)

## Project status

**Development and recovery. Production readiness has not been established.**

The repository contains implemented code, prototypes and proposed changes at
varying levels of verification. The presence of a route, connector, workflow or
platform shell does not establish that it is safe, activated or released.

- Recovery is coordinated in [issue #183](https://github.com/matthewdau85/ClearCompliance/issues/183), beginning with the CI baseline in [PR #178](https://github.com/matthewdau85/ClearCompliance/pull/178).
- Historical local test results do not establish passing CI on current PR heads.
  Use the actual workflow results and exact commit, rather than a fixed test-count badge.
- No ATO endorsement, DSP acceptance, production lodgement, live payment processing,
  Australian-only hosting or complete security certification is asserted here.
- Security, privacy, tax-service boundaries and migration prerequisites remain
  release gates. See the [recovery register](docs/governance/REPOSITORY_CLEANUP.md)
  and [marketing claims register](docs/MARKETING_CLAIMS_REGISTER.md).

This README describes the development repository. It is not a customer offer,
tax advice or an assurance report.

## Start here

| Task                                            | Reference                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Organisation and stakeholder working documents  | [Organisation pack](docs/organisation/README.md)                                                       |
| Understand the recovery sequence and PR backlog | [Repository cleanup and recovery](docs/governance/REPOSITORY_CLEANUP.md)                               |
| Set up local development                        | [Quick start](docs/QUICKSTART.md)                                                                      |
| Contribute or review a change                   | [Contributing](CONTRIBUTING.md) and [engineering protocol](docs/governance/AI_ENGINEERING_PROTOCOL.md) |
| Understand the system                           | [Architecture](docs/architecture/ARCHITECTURE.md)                                                      |
| Report a security concern                       | [Security policy](SECURITY.md)                                                                         |
| Find documentation                              | [Documentation guide](docs/README.md) and [full index](docs/INDEX.md)                                  |

## Local development

Use the Node version in [.nvmrc](.nvmrc) and the exact pnpm version declared in
[package.json](package.json). At the reviewed baseline, the package manager is
`pnpm@9.15.9`.

```sh
pnpm install --frozen-lockfile
pnpm prisma:generate
```

Configure an isolated local environment using [.env.example](.env.example) and
the quick-start guide before starting the API. Use synthetic data and freshly
generated development credentials. Example configuration is not a production
security baseline. Never commit credentials or customer data.

Database provisioning, migrations and demo seeding are separate steps. Inspect
the selected branch and migration guidance first; the held plaintext TFN-drop
migration must remain held until its prerequisites are verified. Do not point
setup or test commands at a shared or production database.

After local configuration is complete, start each process in a separate terminal:

```sh
# API
pnpm dev

# Web application
pnpm dev:webapp
```

## Validation

Run checks appropriate to the changed code and record the exact commit, command,
exit code and skipped checks. Package scripts define the commands:

```sh
pnpm test
pnpm typecheck
pnpm build
pnpm lint
pnpm format:check
```

Some scripts require Bash; use Git Bash or WSL on Windows. Database integration
and browser tests require their own isolated services and configuration. Missing,
skipped or inaccessible checks are not passes. CI and independent review must
cover the final candidate before merge or release.

## Repository layout

| Path                   | Purpose                                                  |
| ---------------------- | -------------------------------------------------------- |
| `apps/api-gateway/`    | Fastify API and application services                     |
| `apps/webapp/`         | React web application                                    |
| `packages/shared/`     | Shared contracts and calculation code                    |
| `packages/plugins/`    | Jurisdiction and tax-year plugins                        |
| `packages/connectors/` | External integration implementations                     |
| `infra/prisma/`        | Database schema and migrations                           |
| `desktop-app/`         | Electron packaging code                                  |
| `mobile-app/`          | Capacitor shell and packaging code                       |
| `tests/`               | Integration, end-to-end and load-test resources          |
| `docs/`                | Architecture, operating guidance and working assessments |

Desktop/mobile packaging code is not evidence of current distributed releases.
Connector and payment code is not evidence of provider approval or activation.
For release history, see [CHANGELOG.md](CHANGELOG.md); verify dated claims against
the code, current checks and deployment evidence.

## Licence

Proprietary. See [LICENSE](LICENSE) and [CONFIDENTIALITY.md](CONFIDENTIALITY.md).
