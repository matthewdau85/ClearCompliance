# Contributing to ClearCompliance

Thank you for your interest in contributing to ClearCompliance APGMS.

## Getting Started

### Prerequisites

- Node.js 20+ (see `.nvmrc`)
- pnpm 9+ (`npm install -g pnpm`)
- PostgreSQL 15+ (or Docker)
- Git with SSH key configured

### Setup

```bash
# Clone the repository
git clone git@github.com:matthewdau85/ClearCompliance.git
cd ClearCompliance

# Install dependencies
pnpm install

# Generate Prisma client
pnpm prisma:generate

# Run database migrations (requires PostgreSQL)
pnpm prisma:migrate

# Seed demo data
pnpm demo:seed

# Verify setup
pnpm test
```

### Development Workflow

```bash
# Start API server (port 3000)
pnpm dev

# Start webapp (port 5173, in another terminal)
cd apps/webapp && pnpm dev

# Run tests (all packages)
pnpm test

# Run specific test file
pnpm --filter @clearcompliance/api-gateway test -- accounts.test.ts

# Lint and format
pnpm lint
pnpm format:check

# Type check
pnpm typecheck
```

## Branch Strategy

Follow [AGENTS.md](AGENTS.md) and the [AI engineering protocol](docs/governance/AI_ENGINEERING_PROTOCOL.md). During recovery (#183), no direct pushes to main or dev. Use an issue-linked branch from an explicitly approved base, preserve stacked dependencies, and open a draft PR after local verification. Maximum three active implementation PRs. Merge only after required checks pass on the current head and authorised review is complete.

## Commit Conventions

We use [Conventional Commits](https://www.conventionalcommits.org/) enforced by commitlint.

### Format

```
type(scope): description
```

### Types

| Type       | When to Use                            |
| ---------- | -------------------------------------- |
| `feat`     | New feature or functionality           |
| `fix`      | Bug fix                                |
| `docs`     | Documentation only changes             |
| `test`     | Adding or modifying tests              |
| `refactor` | Code refactoring (no behaviour change) |
| `perf`     | Performance improvement                |
| `ci`       | CI/CD changes                          |
| `build`    | Build system or dependency changes     |
| `chore`    | Maintenance tasks                      |
| `revert`   | Reverting a previous commit            |

### Scopes

`api`, `webapp`, `shared`, `plugins`, `db`, `docs`, `ci`, `deps`, `config`, `release`, `governance`

### Examples

```
feat(api): add period archival endpoint
fix(shared): correct help debt annualisation for fortnightly periods
docs(docs): update api reference with new endpoints
test(api): add tenant isolation integration tests
ci(ci): fix pnpm version in test workflow
```

### Rules

- Subject must be **lowercase** (no uppercase letters anywhere in the subject)
- No period at the end of the subject
- Use imperative mood ("add feature" not "added feature")
- Keep subject under 72 characters

## Pull Request Process

### Before Opening a PR

1. **Branch from the approved base:** record its SHA and inspect overlapping PRs first.
2. **Write tests:** All new functionality must have tests
3. **Run targeted tests and the applicable full suite:** `pnpm test`; record actual results and any blockers. All mandatory checks must pass before merge.
4. **Lint and format:** `pnpm lint && pnpm format:check`
5. **Type check:** `pnpm typecheck`

### PR Template

PRs use the template at `.github/pull_request_template.md`. Include:

- Description of changes
- Related issue (if applicable)
- Test plan
- Screenshots (for UI changes)

### Review Criteria

Reviewers check for:

- [ ] Tests pass (CI green)
- [ ] Code follows existing patterns and conventions
- [ ] Security implications considered (RBAC, tenant isolation, input validation)
- [ ] No secrets or credentials in code
- [ ] TypeScript strict typing (no untyped `any` in security paths)
- [ ] Zod schemas for any new API endpoints
- [ ] Audit logging for any new mutations

### Security-Critical Code

Changes to the following require review by Engineering Lead or Security Lead:

- Authentication or authorization (`middleware/auth.ts`, `packages/shared/src/rbac/`)
- Encryption or signing (`packages/shared/src/utils/encryption.ts`)
- Tenant isolation (`prisma.ts` middleware)
- Evidence pack generation
- Audit log service

## Testing Expectations

### Test Coverage

| Package            | Framework                | Focus                                                              |
| ------------------ | ------------------------ | ------------------------------------------------------------------ |
| `apps/api-gateway` | Vitest                   | Route integration tests, service unit tests                        |
| `packages/shared`  | Vitest                   | Tax calculator determinism, contract validation, utility functions |
| `packages/plugins` | Vitest                   | Plugin loading, SemVer compatibility                               |
| `apps/webapp`      | Vitest + Testing Library | Component rendering, context providers, user interactions          |
| `tests/e2e`        | Playwright               | Critical user flows, smoke tests                                   |

### Writing Tests

```typescript
// Route integration test pattern
describe('POST /v1/periods', () => {
  it('creates a period for the authenticated organisation', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/periods',
      headers: { 'x-organisation-id': orgId, 'x-user-id': userId },
      payload: {
        name: 'Q1 2026',
        type: 'QUARTERLY',
        startDate: '2026-01-01',
        endDate: '2026-03-31',
      },
    });
    expect(response.statusCode).toBe(201);
  });
});
```

### Test Naming

- Use descriptive names: `it('returns 404 when accessing another tenant's period')`
- Group by endpoint or function: `describe('GET /v1/accounts')`
- Include edge cases and error paths

## Code Style

### Enforced Automatically

- **ESLint:** TypeScript rules, no explicit `any` (warn), consistent type imports
- **Prettier:** Single quotes, trailing commas, 100 char line width, semicolons
- **Pre-commit hooks:** lint-staged runs ESLint --fix and Prettier on staged files

### Conventions

- Use `const` by default; `let` only when reassignment is needed
- Prefix unused parameters with `_` (e.g., `_req`)
- Use Zod schemas for all API request/response validation
- Use integer arithmetic (cents) for all financial calculations — never floating point
- Use `canonicalJson()` from shared utils for deterministic serialization

## Project Structure

```
ClearCompliance/
├── apps/
│   ├── api-gateway/          # Fastify REST API
│   │   ├── src/
│   │   │   ├── routes/       # Route handlers (one file per module)
│   │   │   ├── services/     # Business logic
│   │   │   ├── middleware/    # Auth, error handling, logging
│   │   │   └── server.ts     # App setup and route registration
│   │   └── vitest.config.ts
│   └── webapp/               # React + Vite frontend
│       ├── src/
│       │   ├── components/   # Reusable UI components
│       │   ├── pages/        # Route-level page components
│       │   ├── hooks/        # Custom React hooks
│       │   └── contexts/     # React context providers
│       └── vitest.config.ts
├── packages/
│   ├── shared/               # Shared TypeScript code
│   │   ├── src/
│   │   │   ├── contracts/    # Zod schemas for API validation
│   │   │   ├── calculators/  # Tax calculation engines
│   │   │   ├── rbac/         # Role-based access control
│   │   │   └── utils/        # Hashing, encryption, formatting
│   │   └── vitest.config.ts
│   ├── plugins/              # Tax jurisdiction plugins (au-2021 through au-2025)
│   └── connectors/           # External system connectors (17 connectors)
├── desktop-app/              # Electron desktop app
├── mobile-app/               # Capacitor mobile app (iOS + Android)
├── infra/
│   └── prisma/               # Database schema and migrations
├── fixtures/                 # Demo data fixtures
├── docs/                     # Documentation
├── scripts/                  # Operational scripts
└── tests/
    └── e2e/                  # Playwright E2E tests
```

## Questions?

- Check existing documentation in `docs/`
- Review architectural decisions in `docs/governance/DECISIONS.md`
- For security questions, see `SECURITY.md`
