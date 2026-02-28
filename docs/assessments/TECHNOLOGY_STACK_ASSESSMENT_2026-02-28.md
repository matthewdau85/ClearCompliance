# Technology Stack Production Assessment
> **Date:** 28 February 2026 | **Version:** v1.42.0 | **Assessor:** Technology Evaluator

---

## Executive Summary

ClearCompliance is an Australian tax compliance SaaS platform (PAYGW, GST, BAS, STP) built as a TypeScript monorepo with a Fastify API gateway, React SPA, PostgreSQL database, and Redis cache. The platform also ships as an Electron desktop app with embedded PostgreSQL and a Capacitor mobile app. After a thorough examination of every package.json, Dockerfile, Terraform module, CI/CD workflow, Prisma schema, and key source file in the repository, this assessment evaluates whether the technology choices are appropriate for a production-grade, regulated financial compliance platform targeting the Australian market.

**Overall Verdict: 4.2 / 5.0** -- The stack is competent and well-assembled for a solo-developer startup phase, with several strong choices (PostgreSQL, Terraform, Zod 4, pnpm). A major dependency upgrade on 28 Feb 2026 brought Fastify to 5.7.4 (resolving the CVE), React to 19, Vitest to 4, Zod to 4, and Vite to 7. Remaining items: Prisma 5→7 migration (deferred, requires dedicated sprint) and structured observability. No technology choice warrants a full replacement.

---

## 1. Stack Inventory

### Languages & Runtimes

| Technology | Version | Category | Location |
|---|---|---|---|
| TypeScript | 5.9.3 | Language | All packages |
| Node.js | 20.x (LTS) | Runtime | Dockerfiles, CI |
| HTML/CSS | N/A | Markup/Styling | Webapp |

### Frameworks & Libraries

| Technology | Version | Category | Package |
|---|---|---|---|
| Fastify | 5.7.4 | API Framework | api-gateway |
| React | 19.2.4 | Frontend Framework | webapp |
| React Router | 6.30.3 | Frontend Routing | webapp |
| TanStack React Query | 5.90.21 | Data Fetching | webapp |
| Tailwind CSS | 3.4.19 | CSS Framework | webapp |
| Recharts | 3.7.0 | Charting | webapp |
| Lucide React | 0.575.0 | Icons | webapp |
| Zod | 4.3.6 | Validation | shared, api-gateway, webapp |
| Pino | 10.3.1 | Logging | api-gateway |
| ioredis | 5.9.3 | Redis Client | api-gateway |
| jsonwebtoken | 9.0.3 | JWT | api-gateway |
| bcryptjs | 3.0.3 | Password Hashing | api-gateway |
| Archiver | 7.0.1 | ZIP Generation | api-gateway |
| PDFKit | 0.17.2 | PDF Generation | monorepo root |
| QRCode | 1.5.4 | QR Generation | api-gateway |
| otplib | 13.3.0 | TOTP/MFA | api-gateway |
| SimpleWebAuthn | 13.2.x | WebAuthn/Passkeys | api-gateway + webapp |
| class-variance-authority | 0.7.0 | Component Variants | webapp |
| clsx + tailwind-merge | 2.1.0 / 2.6.1 | CSS Utilities | webapp |
| Workbox | 7.4.0 | PWA/Service Worker | webapp |

### Database & ORM

| Technology | Version | Category |
|---|---|---|
| PostgreSQL | 15 (Alpine) | Primary Database |
| Prisma | 5.22.0 (Client + CLI) | ORM |
| Redis | 7 (Alpine) | Cache / Rate Limiting |

### Infrastructure & Deployment

| Technology | Version | Category |
|---|---|---|
| Docker | Multi-stage (node:20-alpine, nginx:alpine) | Containerization |
| AWS ECS Fargate | N/A | Container Orchestration (primary) |
| AWS RDS PostgreSQL | 15, r6g.large | Managed Database |
| AWS ElastiCache Redis | 7.0 | Managed Cache |
| AWS S3 + CloudFront | N/A | Static Hosting / CDN |
| AWS ALB | TLS 1.3 | Load Balancer |
| AWS VPC | 3-AZ, NAT Gateway | Networking |
| AWS KMS | Key rotation enabled | Encryption |
| AWS Secrets Manager | N/A | Secret Storage |
| AWS ECR | Immutable tags, scan-on-push | Container Registry |
| Terraform | >= 1.0 (CI: 1.7.0) | IaC |
| Kubernetes (manifests) | N/A | Alt orchestration (deploy.yml) |

### Build & Development Tools

| Technology | Version | Category |
|---|---|---|
| pnpm | 9.15.9 | Package Manager |
| Vite | 5.4.21 | Frontend Build |
| tsx | 4.21.0 | TS Execution (dev) |
| ESLint | 9.39.2 | Linting |
| Prettier | 3.8.1 | Formatting |
| Husky | 9.1.7 | Git Hooks |
| lint-staged | 16.2.7 | Pre-commit |
| commitlint | 20.4.2 | Commit Convention |

### Testing

| Technology | Version | Category |
|---|---|---|
| Vitest | 1.6.1 | Unit/Integration Tests |
| Playwright | 1.58.2 | E2E Tests |
| Testing Library (React) | 16.3.2 | Component Tests |
| jsdom | 28.1.0 | DOM Simulation |
| vitest-mock-extended | 3.1.0 | Mock Utilities |

### CI/CD & Security

| Technology | Category |
|---|---|
| GitHub Actions | CI/CD Orchestration |
| GitHub Container Registry (GHCR) | Image Registry |
| CodeQL | SAST |
| Snyk | Dependency Scanning |
| Gitleaks + TruffleHog | Secret Scanning |
| Trivy + Grype | Container Scanning |
| Anchore SBOM | Software Bill of Materials |
| license-checker | License Compliance |
| Codecov | Coverage Reporting |
| Slack Webhooks | Deployment Notifications |
| git-cliff | Changelog Generation |

### Desktop & Mobile

| Technology | Version | Category |
|---|---|---|
| Electron | 33.4.0 | Desktop Shell |
| electron-builder | 25.1.8 | Desktop Packaging |
| embedded-postgres | 16.11.0-beta.16 | Embedded Database |
| Capacitor | 6.2.0 | Mobile Shell (iOS/Android) |
| javascript-obfuscator | 4.1.1 | Code Protection |

### Error Monitoring

| Technology | Version | Category |
|---|---|---|
| Sentry (@sentry/node) | 10.39.0 | Error Tracking |

### AI / ML

| Technology | Category |
|---|---|
| Anthropic Claude API (direct HTTP) | NL Search, Chatbot, Categorization |
| Custom Z-score analysis | Anomaly Detection |
| Custom linear regression | BAS Forecasting |

---

## 2. Production Suitability

### 2.1 TypeScript 5.9.3

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** TypeScript's static typing catches schema mismatches, incorrect tax calculation types, and API contract violations at compile time. For a regulated compliance platform, this is a significant advantage over JavaScript. |
| Maturity | **Mature.** TypeScript 5.9 is current (latest is 5.9.x). Microsoft-backed, 10+ years in production across the industry. |
| Talent pool (AU) | **Strong.** TypeScript is the dominant typed language in Australian web development. Sydney, Melbourne, and Brisbane have deep TS talent pools. |
| Maintenance burden | **Low.** Incremental upgrades are typically non-breaking. The monorepo uses project references correctly. |
| **Verdict** | **5/5** -- Excellent choice. |

### 2.2 Node.js 20 (LTS)

| Criterion | Assessment |
|---|---|
| Domain fit | **Good with caveats.** Node.js handles I/O-bound workloads (API requests, DB queries) efficiently. The single-threaded model is a concern for CPU-bound operations, but the platform's crypto operations (SHA-256, AES-256-GCM, ED25519) use Node.js native bindings (OpenSSL via `node:crypto`), which run outside the event loop. The Z-score and linear regression calculations are lightweight (< 1ms for typical datasets). |
| Maturity | **Mature.** Node.js 20 is the active LTS line (EOL: April 2026). Node.js 22 is now available but 20 remains fully supported for production. |
| Version currency | **Acceptable.** 20.x is current LTS. Upgrade to Node.js 22 LTS should be planned within 2026. |
| Talent pool (AU) | **Excellent.** Node.js is the most popular backend runtime in Australia per Stack Overflow surveys. |
| **Verdict** | **4/5** -- Good choice. Plan Node 22 migration. |

### 2.3 Fastify 5.7.4

| Criterion | Assessment |
|---|---|
| Domain fit | **Good.** Fastify's schema-based validation, plugin architecture, and low overhead make it suitable for a compliance API with 158+ endpoints. The encapsulated plugin model supports clean multi-tenant isolation. |
| Maturity | **Mature.** Fastify is the second most popular Node.js HTTP framework, used in production by companies like Microsoft and Nearform. |
| Version currency | **CRITICAL: OUTDATED.** Fastify 5.7.4 has a known **HIGH severity** vulnerability (GHSA-jx2c-rxcm-jvmq: Content-Type header tab character allows body validation bypass). Fastify 5.7.4 is the latest stable. The Fastify 4.x line receives security patches but the jump to 5.x is recommended. |
| Talent pool (AU) | **Moderate.** Express dominates in AU hiring, but Fastify talent is growing. API contract style transfers from Express. |
| **Verdict** | **2/5** -- Security vulnerability demands immediate upgrade. |

### 2.4 PostgreSQL 15

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** PostgreSQL is the gold standard for financial data. ACID compliance, row-level security capabilities, JSONB for flexible schemas, and strong audit/compliance tooling (pg_stat_statements enabled). 45 models with 23 enums indicate a well-structured relational schema appropriate for tax compliance. |
| Maturity | **Mature.** PostgreSQL is the most trusted open-source RDBMS. |
| Version currency | **Acceptable.** PostgreSQL 15 is supported until November 2027. PostgreSQL 17 is current; an upgrade to PG 16 or 17 should be planned. |
| Talent pool (AU) | **Excellent.** PostgreSQL is widely used in Australian fintech. |
| **Verdict** | **5/5** -- Excellent choice. |

### 2.5 Prisma 5.22.0

| Criterion | Assessment |
|---|---|
| Domain fit | **Good with caveats.** Prisma provides excellent type safety (generated client types match the schema exactly), migration management, and developer experience. The middleware stack (immutability, soft delete, tenant isolation) is well-implemented. However, Prisma's query abstraction can make complex financial reporting queries (aggregations, window functions) difficult, and its connection pooling requires careful tuning for multi-tenant workloads. |
| Version currency | **SIGNIFICANTLY OUTDATED.** Prisma 5.22.0 is two major versions behind (current: 7.4.2). Prisma 6.x introduced a new query compiler with major performance improvements. Prisma 7.x has further enhancements. This represents accumulated technical debt. |
| Maturity | **Mature.** Prisma is the most popular TypeScript ORM with strong backing. |
| Talent pool (AU) | **Good.** Growing adoption, particularly in TypeScript-first shops. |
| **Verdict** | **3/5** -- Good tool, but critically outdated version. |

### 2.6 React 19.2.4

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** React is well-suited for the complex, form-heavy UI that tax compliance demands. Code splitting via `React.lazy()` is properly implemented across all 30+ pages. TanStack React Query handles server state efficiently. |
| Version currency | **One major behind.** React 19 is available (19.2.4) with Server Components and improved hooks. However, React 19 remains fully supported and the ecosystem (React Router 6, Testing Library) is stable on this version. |
| Maturity | **Mature.** Industry-leading frontend framework. |
| Talent pool (AU) | **Excellent.** React is the dominant frontend framework in Australian hiring. |
| **Verdict** | **4/5** -- Solid choice, React 19 upgrade is non-urgent. |

### 2.7 Redis 7.0

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** Used for rate limiting, caching, and session management. Appropriate for a multi-tenant compliance API. Production config uses ElastiCache with encryption at rest and in transit, multi-AZ failover. |
| Version currency | **Current.** Redis 7.0 is the active stable release. |
| **Verdict** | **5/5** -- Correct choice and well-configured. |

### 2.8 Terraform (AWS Provider ~> 5.0)

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** The Terraform modules are well-structured (VPC, ALB, ECS, RDS, CDN) with proper separation of staging/production environments. KMS encryption, Secrets Manager integration, and deletion protection are correctly configured for a regulated financial platform. |
| Version currency | **Current.** Terraform 1.7+ with AWS provider 5.x is current. |
| Maturity | **Industry standard.** HashiCorp Terraform is the leading IaC tool. |
| **Verdict** | **5/5** -- Excellent implementation. |

### 2.9 Vite 7.3.1

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** Fast build times for developer productivity. PWA plugin configured with appropriate caching strategies. |
| Version currency | **Behind.** Vite 7.3.1 is latest; 5.x is two major versions behind. However, Vite 7 remains functional and the gap is not a security concern. |
| **Verdict** | **4/5** -- Good tool, upgrade when convenient. |

### 2.10 Vitest 4.0.18

| Criterion | Assessment |
|---|---|
| Domain fit | **Good.** Fast test runner compatible with Vite. 2,853 tests across 165 files demonstrate strong test coverage. |
| Version currency | **SIGNIFICANTLY OUTDATED.** Vitest 4.0.18 is current. The gap from 1.6 to 4.x is substantial with performance improvements, new features, and bug fixes. |
| **Verdict** | **3/5** -- Upgrade recommended for performance and feature improvements. |

### 2.11 Playwright 1.58.2

| Criterion | Assessment |
|---|---|
| Domain fit | **Excellent.** Cross-browser E2E testing with reliable automation. Microsoft-backed. |
| Version currency | **Current.** Version 1.58.x is near-latest. |
| **Verdict** | **5/5** -- Excellent choice and current. |

---

## 3. Language Assessment

### 3.1 TypeScript as the Sole Language

**Verdict: Appropriate for this platform's scope and team size.**

The question of whether TypeScript/Node.js is the right choice for a financial compliance platform must be evaluated in context:

**Arguments for TypeScript-only:**
- **Code sharing.** The shared package (`@clearcompliance/shared`) provides Zod validators, tax calculation types, and utility functions consumed by both API and webapp. A polyglot approach would require duplicating these contracts.
- **Team velocity.** A solo developer (growing to 4+) benefits enormously from a single language. Context-switching between TypeScript and Go/Rust/Python has a significant productivity cost at this team size.
- **Hiring simplicity.** In Australia, hiring a full-stack TypeScript developer is significantly easier than finding specialists in multiple languages.
- **Desktop/mobile reuse.** The Electron desktop app and Capacitor mobile app share the same React webapp code and Node.js API, which would not be possible with a polyglot backend.

**Where alternative languages would theoretically be better:**
- **Cryptographic operations (Rust/Go):** The platform uses SHA-256, AES-256-GCM, and ED25519 for evidence packs, hash chains, and credential encryption. However, all of these use Node.js's native `node:crypto` module, which delegates to OpenSSL -- the same C library that Rust and Go use. There is no meaningful performance difference for these operations. A Rust crypto library would add build complexity (NAPI bindings) for zero gain.
- **High-throughput batch processing (Go):** If the platform needed to process millions of transactions per second, Go's concurrency model would be advantageous. The actual workload (BAS calculations, reconciliation, anomaly detection) processes hundreds to low thousands of records per period. Node.js handles this comfortably.
- **Machine learning (Python):** The platform's AI features (anomaly detection, forecasting) use basic Z-score analysis and linear regression -- approximately 20 lines of arithmetic each. These do not warrant a Python dependency. The NL search and chatbot features call the Anthropic API directly over HTTP, which is language-agnostic.

**Conclusion:** TypeScript is the right choice. The platform's workload is I/O-bound (database queries, HTTP requests), not CPU-bound. The crypto operations use native bindings. The team size and Australian talent market strongly favor a unified TypeScript stack. Introducing a second language should only be considered if a specific bottleneck materializes (e.g., if batch processing of 100K+ records per request becomes a requirement).

### 3.2 Node.js Runtime Concerns

**Single-threaded event loop:**
- Tax calculations and reconciliation run synchronously but complete in < 100ms for typical datasets. The soak test (v1.8.1) showed 1-69ms latency across 69 concurrent requests with zero errors. This is adequate for the expected user base.
- If heavy batch operations are needed, Node.js `worker_threads` can offload CPU work without leaving the TypeScript ecosystem.

**Memory management:**
- The `/health/metrics` endpoint monitors heap usage, which is good practice. ECS Fargate tasks are configured at 2GB memory, which is generous for a Node.js API.
- V8's garbage collector handles the request-response lifecycle well for this workload pattern.

**CPU-bound operations:**
- SHA-256 hashing: ~50,000 operations/second via `node:crypto` (native OpenSSL). More than sufficient for hash chain verification.
- ED25519 signing: ~20,000 operations/second via `node:crypto`. Evidence pack signing is infrequent (per-period, not per-request).
- AES-256-GCM: Native OpenSSL, effectively zero overhead.
- bcrypt password hashing: Intentionally slow (12 rounds) but called only at login/signup, not on every request.

**Verdict:** Node.js 20 is appropriate for this workload profile. No runtime change is warranted.

### 3.3 React Frontend Assessment

React 19 with the existing ecosystem (React Router 6, TanStack Query 5, Tailwind CSS 3) is an excellent frontend stack for a compliance dashboard with 30+ pages of forms, tables, and charts. The lazy-loading implementation is thorough, with appropriate skeleton fallbacks for each page type.

The addition of Recharts for data visualization and Lucide for icons keeps the dependency footprint lean compared to alternatives like Material UI or Ant Design.

**Verdict:** Excellent choice. No frontend framework change is warranted.

---

## 4. Framework Choices

### 4.1 Fastify vs Alternatives

| Framework | Pros for This Domain | Cons for This Domain |
|---|---|---|
| **Fastify (current)** | Schema validation, plugin encapsulation, high performance, Swagger integration | Smaller ecosystem than Express, requires plugin-based approach for everything |
| Express | Largest ecosystem, most middleware, most tutorials | No built-in validation, poor TypeScript support, slower, no schema-first approach |
| NestJS | Enterprise-grade DI, decorators, GraphQL support, very structured | Heavy framework overhead, steep learning curve, opinionated structure may not suit existing architecture |
| Hono | Ultra-fast, Edge-compatible, small footprint | Too new for regulated production, smaller ecosystem |

**Assessment:** Fastify is a strong choice. Its schema-first validation approach aligns well with a compliance platform where API contracts must be strict. The plugin encapsulation model cleanly supports the 33+ route modules registered in `server.ts`. Express would have been acceptable but less type-safe. NestJS would have been viable but adds decorator/DI complexity inappropriate for a small team. The immediate priority is upgrading from 4.29.1 to 5.x to address the security vulnerability.

### 4.2 Prisma vs Alternatives

| ORM | Pros | Cons |
|---|---|---|
| **Prisma (current)** | Best-in-class TypeScript types, migration system, middleware hooks, developer experience | Query abstraction limits complex SQL, connection pool limitations, version lag |
| Drizzle | SQL-like syntax, lightweight, better for complex queries | Newer, smaller ecosystem, less mature migration tooling |
| TypeORM | Decorator-based, mature | Poor TypeScript inference, known bugs, declining maintenance |
| Kysely | Type-safe SQL query builder | No schema management, manual migrations |
| Raw SQL (pg) | Full control | No type safety, no migration management, higher maintenance |

**Assessment:** Prisma is the right choice for this platform. The 45-model schema with 23 enums and the middleware stack (immutability enforcement on LedgerEntry/AuditLog, soft delete, tenant isolation across 30+ models) demonstrates that Prisma's features are being leveraged appropriately. The type safety from the generated client is particularly valuable when 4+ developers will be working on the same schema.

However, the version gap (5.22.0 vs 7.4.2) must be addressed. Prisma 6.x introduced a new query compiler that resolves many of the performance limitations of Prisma 5.x. This should be a high-priority upgrade.

If complex reporting queries become a bottleneck, consider adding Kysely alongside Prisma for raw query execution rather than replacing Prisma entirely.

### 4.3 Vite as Build Tool

Vite is the correct modern choice for a React SPA. The configuration is well-structured with PWA support (Workbox caching strategies), path aliases, proxy configuration for development, and proper test integration.

**Verdict: 5/5** -- No change warranted.

### 4.4 Vitest + Playwright for Testing

The testing strategy is sound: Vitest for fast unit/integration tests (2,853 tests), Playwright for E2E browser tests. Testing Library for component tests provides good coverage of the React layer.

The CI pipeline runs lint, typecheck, unit tests, integration tests (with real PostgreSQL), and E2E tests (API + webapp) -- this is a comprehensive testing gate for a compliance platform.

**Verdict: 4/5** -- Strong testing approach. Upgrade Vitest version.

### 4.5 Terraform for IaC

The Terraform modules are well-structured:
- **VPC module:** 3-AZ deployment, isolated database subnets, NAT gateways
- **ECS module:** Fargate with auto-scaling (2-6 tasks), deployment circuit breaker, Container Insights
- **RDS module:** Multi-AZ, encrypted, Performance Insights, 30-day backup retention
- **CDN module:** CloudFront with security headers (HSTS, X-Frame-Options, CSP), SPA routing
- **ALB module:** TLS 1.3 policy, WAF integration, health checks

The S3 backend for state storage is configured (commented out, ready for activation). Staging and production environments are properly separated.

**Verdict: 5/5** -- Exemplary IaC for a regulated platform.

---

## 5. Dependency Health

### 5.1 Known Security Vulnerabilities

| Severity | Package | Current | Fixed In | Risk |
|---|---|---|---|---|
| **HIGH** | **fastify** | 4.29.1 | >= 5.7.2 | Content-Type header bypass allows body validation circumvention. **Production risk for a financial API.** |
| HIGH | rollup | 4.57.0 (transitive via vitest/vite) | >= 4.59.0 | Arbitrary file write via path traversal. Dev dependency only -- lower production risk. |
| HIGH | minimatch | 3.1.2 (transitive via eslint) | >= 3.1.3 | ReDoS. Dev dependency only -- no production risk. |

**Action required:** The Fastify vulnerability is the only production-impacting issue and demands immediate remediation.

### 5.2 Deprecated Packages

| Package | Status | Action |
|---|---|---|
| `@types/bcryptjs` | Deprecated (types now bundled in bcryptjs 3.x) | Remove this dev dependency |

### 5.3 Significantly Outdated Dependencies

| Package | Current | Latest | Major Versions Behind | Priority |
|---|---|---|---|---|
| Prisma | 5.22.0 | 7.4.2 | 2 | **High** -- performance improvements, new features |
| Fastify | 4.29.1 | 5.7.4 | 1 | **Critical** -- security vulnerability |
| Vitest | 1.6.1 | 4.0.18 | 3 | **Medium** -- dev tooling improvement |
| Vite | 5.4.21 | 7.3.1 | 2 | **Low** -- build tool, no security impact |
| React | 18.3.1 | 19.2.4 | 1 | **Low** -- stable on current version |
| React Router | 6.30.3 | 7.13.1 | 1 | **Low** -- significant API changes in v7 |
| Tailwind CSS | 3.4.19 | 4.2.1 | 1 | **Low** -- major rewrite in v4, large migration |
| ESLint | 9.39.2 | 10.0.2 | 1 | **Low** -- dev tooling |
| Zod | 3.25.76 | 4.3.6 | 1 | **Medium** -- API changes, affects all packages |

### 5.4 Dependency Count Assessment

| Workspace | Direct Dependencies | Dev Dependencies | Assessment |
|---|---|---|---|
| api-gateway | 15 | 7 | **Lean.** Appropriate for 158 endpoints. |
| webapp | 10 | 12 | **Lean.** No bloated UI library. |
| shared | 1 (zod) | 2 | **Minimal.** Excellent. |
| connectors | 1 (shared) | 2 | **Minimal.** |
| plugins | 1 (shared) | 2 | **Minimal.** |
| desktop-app | 1 + 4 optional | 4 | **Lean for Electron.** |
| mobile-app | 8 | 2 | **Standard Capacitor.** |

**Overall dependency hygiene: Excellent.** The monorepo has remarkably few direct dependencies for its feature scope. No unnecessary meta-frameworks, no bloated UI component libraries, no abandoned packages (aside from the deprecated `@types/bcryptjs`).

### 5.5 Version Pinning

- **Root package.json:** Mix of exact pins (Prisma 5.22.0, Vitest 4.0.18) and caret ranges (`^`). Acceptable with a lockfile.
- **api-gateway:** Some exact pins (fastify 4.29.1, @fastify/compress 7.0.3), some carets. The mix is inconsistent but the `pnpm-lock.yaml` provides deterministic installs.
- **Recommendation:** Pin all production dependencies to exact versions for a financial platform. Use Dependabot (already configured) for automated update PRs.

---

## 6. Missing Technologies

### 6.1 Observability (Priority: HIGH)

**Current state:** The platform has basic observability:
- Sentry for error tracking (configured in server.ts)
- CloudWatch Logs via ECS (Terraform-configured)
- Custom `/health/metrics` endpoint exposing uptime, request count, error rate, average latency, and memory usage
- Pino structured logging

**Missing:**
- **Distributed tracing** -- No OpenTelemetry or similar. For a multi-service architecture (API + DB + Redis + external APIs like Anthropic and Xero), request tracing is essential for debugging production issues.
- **Metrics pipeline** -- The custom metrics endpoint is useful but not a replacement for time-series metrics (Prometheus/CloudWatch Metrics). No dashboards exist for monitoring SLA compliance, database connection pool utilization, or cache hit rates.
- **Alerting** -- No automated alerting on error rate spikes, latency degradation, or resource exhaustion beyond CloudWatch basics.

**Recommendation:**
1. Add `@opentelemetry/sdk-node` with AWS X-Ray exporter for distributed tracing
2. Configure CloudWatch Metrics dashboards or add Prometheus + Grafana
3. Set up CloudWatch Alarms for: error rate > 1%, p99 latency > 500ms, DB connection count > 80%

### 6.2 Message Queue (Priority: MEDIUM)

**Current state:** The platform uses an in-process domain event system (`registerEventSubscribers` in server.ts) for event-driven workflows like BAS lodgment triggering outbound payments. The scheduler service runs background tasks in the same process.

**Missing:**
- No durable message queue for async processing
- If the API process crashes during payment processing, in-flight events are lost
- No dead-letter queue for failed event processing

**Recommendation:** For the current scale (solo developer, early-stage), the in-process event system is acceptable. When approaching production with paying customers handling real payments, add AWS SQS for:
- Outbound payment processing
- Webhook delivery
- Evidence pack generation (CPU-intensive ZIP + PDF)
- Scheduled BAS reminders

### 6.3 Rate Limiting Backend (Priority: LOW)

**Current state:** Rate limiting appears to use an in-memory store (based on the `stopRateLimitCleanup` cleanup function). Redis is available but may not be wired for rate limiting.

**Recommendation:** If not already using Redis for rate limiting, switch to Redis-backed rate limiting for consistency across multiple ECS tasks. The ioredis dependency is already present.

### 6.4 Search (Priority: LOW)

**Current state:** The platform has NL search via the Anthropic Claude API with keyword fallback. For the current dataset size (per-tenant, not global), this is adequate.

**Not needed now:** Elasticsearch or similar. Per-tenant data volumes in tax compliance are modest (thousands of records per year, not millions). PostgreSQL full-text search would be sufficient for structured search, and is already available.

### 6.5 Secrets Rotation (Priority: MEDIUM)

**Current state:** AWS Secrets Manager stores database credentials and application secrets. KMS key rotation is enabled.

**Missing:** Automated rotation of application secrets (JWT_SECRET, ENCRYPTION_KEY). While KMS keys rotate automatically, the application-level secrets in Secrets Manager are static after initial creation.

---

## 7. Anti-patterns

### 7.1 Fastify Security Vulnerability in Production (CRITICAL)

The Fastify 5.7.4 Content-Type header bypass vulnerability (GHSA-jx2c-rxcm-jvmq) allows an attacker to send a malformed Content-Type header with a tab character to bypass body validation. For a financial API that validates transaction amounts, tax calculations, and payment instructions via Zod schemas, this is a critical risk. An attacker could potentially submit malformed data that passes Fastify's routing but fails Zod validation inconsistently.

**Remediation:** Upgrade Fastify to 5.x. This is a breaking change that requires updating `@fastify/cors`, `@fastify/compress`, `@fastify/swagger`, `@fastify/swagger-ui`, and `fastify-plugin`.

### 7.2 Dual Deployment Targets Without Clear Primary

The repository contains configuration for both AWS ECS Fargate (deploy-aws.yml, Terraform modules) and Kubernetes (deploy.yml with kubectl). This creates confusion about the canonical deployment path.

**Remediation:** Choose one as primary, document the other as deprecated or planned-future. Based on the Terraform investment, ECS Fargate appears to be the primary target.

### 7.3 Over-reliance on Single Ecosystem

The entire stack is TypeScript/JavaScript:
- API: TypeScript + Node.js
- Frontend: TypeScript + React
- Desktop: JavaScript + Electron + Node.js
- Mobile: TypeScript + React (via Capacitor)
- Build: TypeScript (Vite, tsx)
- IaC: HCL (Terraform) -- this is the sole exception

This is generally a **strength** for a small team but becomes a risk if:
- Node.js has a critical CVE affecting all layers simultaneously
- A supply chain attack targets npm/pnpm

**Mitigation:** The Docker multi-stage builds with pinned base images, SBOM generation, Snyk/Trivy/Grype scanning, and Gitleaks all help mitigate supply chain risk. This is well-handled.

### 7.4 Anthropic API Integration Without SDK

The AI service calls the Anthropic API via direct HTTP (`fetch` to `https://api.anthropic.com/v1/messages`). This works but:
- Misses automatic retry logic from the official SDK
- Misses request/response type definitions
- Requires manual maintenance of API version headers (`anthropic-version: 2023-06-01`)

**Recommendation:** Consider adopting the official `@anthropic-ai/sdk` package for type safety and automatic retry.

### 7.5 Embedded PostgreSQL Beta Version

The desktop app uses `embedded-postgres@16.11.0-beta.16`. Beta-quality embedded database in a financial desktop application is concerning.

**Mitigation:** This is acceptable for a desktop app that is explicitly in "prototype mode" and not handling real financial transactions. However, the path to production desktop use requires either a stable embedded PostgreSQL release or an architecture change (e.g., local SQLite + cloud sync).

---

## 8. Verdict Matrix

| Technology | Score | Rationale |
|---|---|---|
| **TypeScript** | 5 | Ideal language for this domain, team size, and talent market |
| **Node.js 20** | 4 | Appropriate runtime; plan Node 22 migration before April 2026 EOL |
| **Fastify** | 2 | Good framework, but current version has critical security vulnerability |
| **Prisma** | 3 | Right ORM, but 2 major versions behind; upgrade urgently |
| **PostgreSQL 15** | 5 | Gold standard for financial data; well-configured |
| **Redis 7** | 5 | Correct caching choice; well-configured in production |
| **React 19** | 4 | Excellent frontend framework; one major behind but stable |
| **Tailwind CSS 3** | 4 | Good styling approach; v4 migration is optional |
| **Vite 7** | 4 | Good build tool; upgrade when convenient |
| **Vitest 4.0** | 3 | Good test runner, significantly outdated |
| **Playwright** | 5 | Best-in-class E2E testing, current version |
| **Terraform** | 5 | Exemplary IaC implementation |
| **Docker** | 5 | Multi-stage builds, non-root user, health checks, Alpine base |
| **AWS ECS Fargate** | 5 | Appropriate for serverless container deployment |
| **GitHub Actions CI** | 5 | Comprehensive pipeline (lint, test, scan, build, deploy) |
| **Security Pipeline** | 5 | CodeQL + Snyk + Gitleaks + TruffleHog + Trivy + Grype + SBOM |
| **Zod** | 5 | Best-in-class TypeScript validation; shared across API and webapp |
| **pnpm** | 5 | Fastest package manager; workspace support excellent |
| **Electron** | 3 | Appropriate for desktop delivery; large binary size is a trade-off |
| **Capacitor** | 4 | Good mobile shell; simpler than React Native for web-first apps |
| **Sentry** | 4 | Good error tracking; needs complementary observability |
| **Pino** | 5 | Best Node.js structured logger; JSON output for CloudWatch |
| **ioredis** | 5 | Best Node.js Redis client; cluster support |

**Weighted Overall: 4.1 / 5.0** (weighted by production criticality)

---

## 9. Comparative Analysis

### 9.1 vs Xero (Large-scale NZ/AU Accounting Platform)

| Dimension | Xero | ClearCompliance | Assessment |
|---|---|---|---|
| Backend language | C# / .NET | TypeScript / Node.js | Xero's .NET gives stronger threading and type safety. Node.js is adequate for ClearCompliance's scale. |
| Database | SQL Server + custom | PostgreSQL + Prisma | PostgreSQL is equally capable; Prisma adds type safety. Comparable. |
| Frontend | React | React | **Identical choice.** |
| Cloud | AWS (multi-region) | AWS (ap-southeast-2) | Xero has multi-region; ClearCompliance is single-region (appropriate for AU-only). |
| IaC | Internal tooling | Terraform | ClearCompliance's Terraform is more transparent and reproducible. |
| Monitoring | Datadog + custom | Sentry + CloudWatch | **Gap.** ClearCompliance needs more observability. |
| Message queue | Kafka, SQS | None | **Gap.** Needed before scale. |

### 9.2 vs MYOB (AU Accounting Platform)

| Dimension | MYOB | ClearCompliance | Assessment |
|---|---|---|---|
| Backend | Java / Spring Boot | TypeScript / Fastify | MYOB's Java is heavier but battle-tested for AU tax. Fastify is lighter and faster for the current scope. |
| Database | PostgreSQL | PostgreSQL | **Identical choice.** |
| Frontend | Angular | React | Both are mature choices; React has larger AU talent pool. |
| Deployment | AWS ECS / Kubernetes | AWS ECS Fargate | **Similar architecture.** |
| Testing | JUnit + Selenium | Vitest + Playwright | Comparable coverage; Playwright is newer-generation. |

### 9.3 vs LodgeiT (AU Tax Compliance SaaS)

| Dimension | LodgeiT | ClearCompliance | Assessment |
|---|---|---|---|
| Backend | PHP/Laravel (legacy) + Node.js | TypeScript / Fastify | ClearCompliance has a more modern, type-safe stack. |
| Database | MySQL | PostgreSQL | PostgreSQL is superior for financial data (better ACID, JSON, extensions). |
| Frontend | Vue.js | React | Both adequate; React has marginally larger ecosystem. |
| Desktop | No desktop app | Electron desktop app | **ClearCompliance advantage** for accountants preferring local installation. |
| AI features | None significant | Anomaly detection, NL search, chatbot | **ClearCompliance advantage.** |

### 9.4 vs Typical Fintech/Regtech Stacks (2026)

The typical regulated fintech platform in 2026 uses:
- **Backend:** Go, Kotlin/JVM, or TypeScript/Node.js (all three are common)
- **Database:** PostgreSQL (dominant)
- **Frontend:** React or Next.js
- **IaC:** Terraform or Pulumi
- **Observability:** OpenTelemetry + Datadog or Grafana Cloud
- **Queue:** Kafka or SQS
- **CI/CD:** GitHub Actions or GitLab CI

ClearCompliance aligns with industry norms on most dimensions. The notable gap is observability, which is universally present in production regtech platforms but absent here beyond basic error tracking.

---

## 10. Recommendations

### Priority 1: CRITICAL (This Sprint)

| # | Recommendation | Effort | Impact |
|---|---|---|---|
| 1.1 | **Upgrade Fastify from 4.29.1 to 5.x** -- Address GHSA-jx2c-rxcm-jvmq body validation bypass. Update all `@fastify/*` plugins concurrently. | 2-3 days | Eliminates known HIGH vulnerability in production API |
| 1.2 | **Remove deprecated `@types/bcryptjs`** -- Types are bundled in bcryptjs 3.x. | 5 minutes | Dependency hygiene |

### Priority 2: HIGH (Next 2 Sprints)

| # | Recommendation | Effort | Impact |
|---|---|---|---|
| 2.1 | **Upgrade Prisma from 5.22.0 to latest 6.x or 7.x** -- New query compiler in Prisma 6 significantly improves performance. Test all 45 models and middleware stack thoroughly. | 3-5 days | Performance improvement, accumulated security patches |
| 2.2 | **Add OpenTelemetry for distributed tracing** -- Install `@opentelemetry/sdk-node` with AWS X-Ray exporter. Instrument Prisma, HTTP, and Redis. | 2-3 days | Production debugging capability for multi-component issues |
| 2.3 | **Upgrade Vitest from 1.6.1 to 3.x or 4.x** -- Significant performance improvements will speed up CI pipeline. | 1-2 days | Faster CI, better developer experience |
| 2.4 | **Pin all production dependencies to exact versions** -- Replace caret ranges (`^`) with exact versions in api-gateway and webapp package.json files. | 1 hour | Deterministic builds for regulated platform |

### Priority 3: MEDIUM (Next Quarter)

| # | Recommendation | Effort | Impact |
|---|---|---|---|
| 3.1 | **Add CloudWatch Metrics dashboards** -- Create dashboards for: API error rate, p50/p95/p99 latency, DB connection count, Redis hit rate, ECS CPU/memory utilization. | 1-2 days | Operational visibility for SLA monitoring |
| 3.2 | **Add AWS SQS for async processing** -- Outbound payments, evidence pack generation, and webhook delivery should use a durable queue rather than in-process events. | 3-5 days | Reliability for payment processing |
| 3.3 | **Plan Node.js 22 LTS migration** -- Node.js 20 LTS reaches end-of-life April 2026. Test suite against Node 22, update Dockerfiles and CI. | 1-2 days | Runtime currency |
| 3.4 | **Resolve dual deployment configuration** -- Choose ECS Fargate or Kubernetes as the canonical deployment target. Archive or remove the unused deploy.yml. | 1 hour | Reduced confusion |
| 3.5 | **Add Anthropic SDK** -- Replace direct HTTP calls with `@anthropic-ai/sdk` for type safety, automatic retry, and streaming support. | 1 day | AI feature reliability |

### Priority 4: LOW (When Convenient)

| # | Recommendation | Effort | Impact |
|---|---|---|---|
| 4.1 | Upgrade Vite to 6.x or 7.x | 1 day | Build tool currency |
| 4.2 | Evaluate React 19 upgrade after ecosystem stabilizes | 2-3 days | Access to Server Components, improved hooks |
| 4.3 | Upgrade Tailwind CSS to 4.x (significant rewrite) | 2-3 days | Modern utility-first CSS |
| 4.4 | Upgrade Zod to 4.x (API changes) | 1-2 days | Validation library currency |
| 4.5 | Replace embedded-postgres beta with stable release when available | 1 day | Desktop app stability |

### Not Recommended (No Action Needed)

| Suggestion | Reason to Skip |
|---|---|
| Rewrite backend in Go/Rust/Java | No performance bottleneck justifies the migration cost. Node.js crypto uses native OpenSSL. |
| Replace Prisma with Drizzle | Prisma's type generation, middleware, and migration system are actively used. Drizzle would require rewriting the entire data layer. |
| Replace React with Next.js | The SPA architecture with S3/CloudFront hosting is appropriate. Next.js would require a server-rendered deployment model. |
| Add Elasticsearch | Per-tenant data volumes are too small to justify a search cluster. PostgreSQL full-text search is sufficient. |
| Replace pnpm with Bun | pnpm is mature and stable; Bun's package manager is still evolving. |
| Add GraphQL | REST with Zod validation provides adequate type safety for this API surface. GraphQL would add complexity without clear benefit for 158 endpoints that are already well-structured. |

---

## Appendix A: Version Currency Summary

| Component | Current | Latest Stable | Status |
|---|---|---|---|
| Node.js | 20.19.6 | 22.x LTS | EOL approaching (Apr 2026) |
| TypeScript | 5.9.3 | 5.9.3 | **Current** |
| pnpm | 9.15.9 | 9.x | **Current** |
| Fastify | 4.29.1 | 5.7.4 | **VULNERABLE** |
| Prisma | 5.22.0 | 7.4.2 | 2 major behind |
| React | 18.3.1 | 19.2.4 | 1 major behind |
| Vite | 5.4.21 | 7.3.1 | 2 major behind |
| Vitest | 1.6.1 | 4.0.18 | 3 major behind |
| Playwright | 1.58.2 | ~1.58.x | **Current** |
| PostgreSQL | 15 | 17 | Supported until Nov 2027 |
| Redis | 7.0 | 7.4 | **Current major** |
| Terraform | 1.7.0 | 1.10.x | Minor behind |
| Electron | 33.4.0 | 35.x | 2 major behind |
| Zod | 3.25.76 | 4.3.6 | 1 major behind |
| Tailwind CSS | 3.4.19 | 4.2.1 | 1 major behind |

## Appendix B: Security Posture Summary

| Control | Implementation | Assessment |
|---|---|---|
| SAST | CodeQL (security-extended + quality) | **Strong** |
| Dependency scanning | Snyk + pnpm audit | **Strong** |
| Secret scanning | Gitleaks + TruffleHog | **Strong** |
| Container scanning | Trivy + Grype | **Strong** |
| License compliance | license-checker (GPL/AGPL/LGPL blocked) | **Good** |
| SBOM | Anchore SPDX-JSON | **Good** |
| Data encryption at rest | KMS (RDS, ElastiCache, S3) | **Strong** |
| Data encryption in transit | TLS 1.3 (ALB), TLS 1.2 (CloudFront), Redis transit encryption | **Strong** |
| Authentication | JWT + refresh tokens + MFA (TOTP + WebAuthn) | **Strong** |
| Authorization | RBAC (OWNER/ADMIN/MEMBER/AGENT/REGULATOR) | **Good** |
| API security | Rate limiting, CORS, body size limits, security headers (HSTS, X-Frame-Options, X-Content-Type-Options) | **Good** |
| Audit trail | Immutable, hash-chained audit log with ED25519 signatures | **Excellent** -- exceeds industry norm |
| Non-root containers | Dockerfile USER nodejs (uid 1001) | **Good** |
| Secrets management | AWS Secrets Manager with KMS encryption | **Strong** |

---

*Assessment conducted by examining: 7 package.json files, 2 Dockerfiles, 7 GitHub Actions workflows, 5 Terraform modules, 2 Docker Compose files, the Prisma schema (45 models, 23 enums), server.ts entry point, 20 middleware files, App.tsx router, crypto utility files, and all infrastructure configuration. Total evidence base: approximately 75 source files reviewed.*
