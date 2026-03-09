# PRODUCTION READINESS CERTIFICATION — APGMS

**System:** APGMS — ClearCompliance v1.43.0
**Assessment Date:** 2 March 2026
**Reviewer:** Principal Systems Architect
**Objective:** Determine production-deployability at enterprise and regulatory scale

---

## EVALUATION DIMENSIONS

### 1. Architecture Maturity

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Monolithic API gateway becomes bottleneck under load; no service decomposition |
| **Severity** | MEDIUM |
| **Mitigation Required** | Define service boundaries for future decomposition. Current monolith is acceptable for initial scale. |
| **Acceptable Threshold** | Single API instance handles <1000 concurrent users |

The architecture is a well-structured monolith (Fastify API + React SPA + PostgreSQL). The plugin system, Prisma middleware stack (immutability -> soft delete -> tenant isolation), and shared package demonstrate sound separation of concerns. However, evidence pack generation, BAS calculation, and connector sync all run synchronously in the request path — no async job processing.

### 2. Operational Reliability

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Database connection exhaustion under concurrent evidence pack generation |
| **Severity** | HIGH |
| **Mitigation Required** | Connection pooling configuration, async job queue for evidence generation |
| **Acceptable Threshold** | 99.9% uptime for API, <5s p99 for standard endpoints |

No production deployment exists. Docker Compose and Kubernetes manifests exist but are untested at scale. No load testing results beyond `tests/load/baseline.js` config file. Fastify's connection pool and Prisma's connection handling are configured with defaults.

### 3. Observability

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Silent calculation error in tax engine not detected for weeks |
| **Severity** | CRITICAL |
| **Mitigation Required** | Structured logging, APM integration, calculation result auditing, Sentry error tracking (already configured but unverified) |
| **Acceptable Threshold** | All calculation inputs/outputs logged; all errors captured; p95/p99 latency tracked |

The system has a `requestLogger` middleware and Sentry integration (`beforeSend` scrubs auth headers). However, there is no metrics pipeline (Prometheus/Datadog), no distributed tracing, no calculation-specific auditing, and no alerting infrastructure.

### 4. Failure Recovery

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Database corruption during evidence pack generation; half-written records |
| **Severity** | CRITICAL |
| **Mitigation Required** | Database transactions for multi-step operations, automated backup verification, point-in-time recovery testing |
| **Acceptable Threshold** | RPO <1 hour, RTO <4 hours |

`docs/operations/failure-recovery.md` exists but is procedural, not automated. No automated backup verification. No tested restore procedure. S3 Object Lock for evidence immutability documented in `docs/architecture/BACKUP_IMMUTABILITY_ARCHITECTURE.md` but not implemented.

### 5. Data Integrity

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Hash chain broken by concurrent ledger entry writes |
| **Severity** | HIGH |
| **Mitigation Required** | Serialise hash chain writes per account (row-level locking or queue) |
| **Acceptable Threshold** | Zero hash chain breaks per month |

Strong design: immutability middleware blocks updates/deletes on `LedgerEntry` and `AuditLog`. Hash-chained entries with SHA-256. Integer-cent arithmetic. However, concurrent writes to the same account could produce race conditions on `previousHash` — no explicit serialisation mechanism visible.

### 6. Version Control

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Plugin deployed with wrong checksum; calculation silently incorrect |
| **Severity** | CRITICAL |
| **Mitigation Required** | CI/CD pipeline validates checksums, runs conformance tests, verifies no plugin gaps |
| **Acceptable Threshold** | Every deployment verified against ATO reference data |

Plugin versioning with SHA-256 checksums is well-designed (`loader.ts`). But checksums are self-referential (co-located with data). CI pipeline (`test.yml`) runs tests but doesn't verify coefficients against external references.

### 7. Scalability

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Large organisation with 10,000+ ledger entries per period causes timeout on evidence generation |
| **Severity** | MEDIUM |
| **Mitigation Required** | Pagination for large datasets, async evidence generation, connection pool tuning |
| **Acceptable Threshold** | Evidence generation <30s for 10,000 entries |

HPA configured in `k8s/base/hpa.yaml`. Terraform modules for ECS and RDS exist. No read replicas. No Redis cache for session data (Redis used only for rate limiting, optional). Evidence generation and BAS calculation are synchronous.

### 8. Latency Tolerance

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Claude API timeout (30s+) blocks AI endpoint response |
| **Severity** | LOW |
| **Mitigation Required** | Timeout configuration for external API calls; async AI processing |
| **Acceptable Threshold** | API p99 <2s for non-AI endpoints; AI endpoints <30s with timeout |

AI endpoints depend on Anthropic API latency. No explicit timeout configured on `fetch()` calls in `callClaudeAPI()` at `aiService.ts:726-756`. If Claude API hangs, the request hangs indefinitely.

### 9. Cost Predictability

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Claude API costs spike from chatbot abuse (4000 char messages, full org context per request) |
| **Severity** | MEDIUM |
| **Mitigation Required** | Per-org AI usage caps, cost tracking, Claude API cost monitoring |
| **Acceptable Threshold** | AI costs <$0.10 per user per month |

No AI usage metering. Each chatbot request sends full org context (~2K tokens system prompt) + conversation history (up to 20 messages) + user message (up to 4000 chars). No per-org rate limiting on AI endpoints beyond global rate limits.

### 10. Maintenance Complexity

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Single developer unavailable; no one else understands coefficient update process |
| **Severity** | CRITICAL |
| **Mitigation Required** | Runbook for coefficient updates, cross-training, automated update pipeline |
| **Acceptable Threshold** | Rate update achievable by any trained team member within 48 hours |

Single-author codebase. 45 Prisma models, 244 API endpoints, 38 route files, 2,853 tests. The coefficient update process is manual and undocumented (no runbook). The `atoMonitorService` exists but has no automated PR generation.

### 11. Audit Logging Completeness

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | LOW |
| **Failure Scenario** | Audit log gap during system restart; hash chain breaks |
| **Severity** | HIGH |
| **Mitigation Required** | Graceful shutdown ensuring all pending audit writes complete |
| **Acceptable Threshold** | Zero audit log gaps; chain integrity 100% |

Strong design: hash-chained `AuditLog` with immutability middleware. Tamper-evident chain. All mutations logged with actor, action, target. However, audit entries are synchronous in the request path — could fail silently on database errors.

### 12. Deployment Safety

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Plugin with wrong coefficients deployed to production; incorrect withholding calculated for all users |
| **Severity** | CRITICAL |
| **Mitigation Required** | Blue/green deployment, canary releases, automated conformance tests in CI/CD |
| **Acceptable Threshold** | Zero incorrect-coefficient deployments |

Docker Compose and K8s manifests exist. No blue/green or canary deployment strategy documented. No smoke tests that verify calculation correctness post-deployment. No feature flags for gradual rollout.

### 13. Rollback Capability

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Schema migration cannot be reversed; data written under new schema incompatible with old code |
| **Severity** | HIGH |
| **Mitigation Required** | Forward-compatible migrations only; rollback scripts for each migration |
| **Acceptable Threshold** | Any deployment reversible within 15 minutes |

Prisma migrations in `infra/prisma/migrations/` are forward-only. No down migrations. No rollback scripts. Docker image versioning enables code rollback but schema changes may not be reversible.

### 14. Schema Migration Safety

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | MODERATE |
| **Failure Scenario** | Large table migration locks database; API requests timeout during deployment |
| **Severity** | HIGH |
| **Mitigation Required** | Online schema migration strategy (pt-online-schema-change or equivalent); migration testing against production-sized datasets |
| **Acceptable Threshold** | Zero downtime during migrations |

45 Prisma models. Migrations run via `docker-compose --profile migrate`. No evidence of online migration tooling or lock-aware migration strategy for large tables.

### 15. Model Drift Monitoring

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | Claude API model version changes; categorisation accuracy degrades silently |
| **Severity** | MEDIUM |
| **Mitigation Required** | Pin model version, monitor categorisation accuracy, A/B test model upgrades |
| **Acceptable Threshold** | Categorisation accuracy >90% measured weekly |

The system calls `claude-sonnet-4-5-20250929` (pinned model ID at `aiService.ts:733`). Good — model version is pinned. However, there is no categorisation accuracy monitoring, no feedback loop from user corrections, and no A/B testing infrastructure.

### 16. Retrieval Quality Monitoring

| Attribute | Assessment |
|-----------|-----------|
| **Current Risk Level** | HIGH |
| **Failure Scenario** | NL search returns irrelevant results; user acts on wrong data |
| **Severity** | MEDIUM |
| **Mitigation Required** | Search result relevance scoring, user feedback collection, accuracy benchmarks |
| **Acceptable Threshold** | NL search precision >80% for common queries |

No retrieval quality monitoring exists. NL search results are returned directly to the user. No relevance scoring, no user feedback mechanism, no accuracy benchmarks. The fallback search (`fallbackSearch` at line 402) does basic keyword matching with no ranking.

---

## GO-LIVE BLOCKERS

| # | Blocker | Severity | Remediation |
|---|---------|----------|-------------|
| 1 | **No production environment exists** | CRITICAL | Deploy to AWS (Terraform modules exist but untested) |
| 2 | **No external security assessment** | CRITICAL | Commission penetration test (RFP prepared) |
| 3 | **No backup/restore verification** | CRITICAL | Test full database restore from backup |
| 4 | **No Claude API timeout** | HIGH | Add timeout to `fetch()` in `callClaudeAPI()` |
| 5 | **No async job processing** | HIGH | Add queue for evidence generation, connector sync |
| 6 | **No deployment rollback strategy** | HIGH | Implement blue/green with automated rollback |
| 7 | **Hash chain race condition** | HIGH | Serialise hash chain writes per account |
| 8 | **No monitoring/alerting** | HIGH | Deploy Prometheus + Grafana or equivalent |
| 9 | **Single point of knowledge** | HIGH | Cross-train second engineer; write runbooks |
| 10 | **TRUST_AUTH_HEADERS vulnerability** | HIGH | Remove or restrict to NODE_ENV=test |

---

## POST-LAUNCH RISKS

| Risk | Probability | Impact | Monitoring |
|------|-------------|--------|------------|
| Claude API outage | MEDIUM | LOW (graceful degradation) | Anthropic status page + error rate |
| Database connection exhaustion | MEDIUM | HIGH | Connection pool metrics |
| Plugin expiry (rates stale) | HIGH | CRITICAL | Expiry warning alerts |
| Coefficient transcription error | LOW | CRITICAL | ATO conformance regression tests |
| User acts on AI hallucination | MEDIUM | HIGH | Chatbot response auditing |
| Cross-tenant data leak (bug) | LOW | CRITICAL | Tenant isolation integration tests |
| JWT_SECRET compromise | LOW | CRITICAL | Secret rotation + monitoring |

---

## REQUIRED MONITORING DASHBOARD METRICS

**Infrastructure:**
- API request rate, error rate (4xx, 5xx), p50/p95/p99 latency
- Database connection pool utilisation, query latency
- Memory/CPU per container
- Disk usage (database, evidence packs)

**Business:**
- BAS returns prepared/lodged per day
- Evidence packs generated per day
- Active organisations, active users
- Plugin expiry countdown

**AI:**
- Claude API call rate, latency, error rate, token usage
- Categorisation confidence distribution
- Chatbot sessions per day, messages per session
- Fallback activation rate (API key missing or Claude error)

**Security:**
- Failed authentication attempts per minute
- Rate limit activations
- Tenant isolation violation attempts (should always be 0)
- Privilege-sensitive action audit events

**Integrity:**
- Hash chain break count (should always be 0)
- Evidence pack verification failure rate
- Audit log gap count (should always be 0)

---

## MINIMUM SLO REQUIREMENTS

| Service | SLO | Measurement |
|---------|-----|-------------|
| API Availability | 99.9% | Uptime over rolling 30 days |
| API Latency (non-AI) | p99 < 2s | Request duration |
| API Latency (AI) | p99 < 30s | Request duration |
| BAS Calculation | 100% accuracy | Conformance test pass rate |
| Evidence Generation | p99 < 60s | Generation duration |
| Data Integrity | 0 hash chain breaks | Chain verification count |
| Tenant Isolation | 0 violations | Violation error count |
| Backup RPO | < 1 hour | Time since last backup |
| Backup RTO | < 4 hours | Tested restore duration |
| Plugin Currency | < 48 hours lag | Time from ATO publication to deployment |

---

## DISASTER SCENARIOS

### Disaster 1: Database Total Loss

**Scenario:** RDS instance terminates with corrupt EBS volume.
**Current state:** No verified backup restore. No tested point-in-time recovery.
**Impact:** Total data loss for all tenants. Evidence packs, ledger entries, audit logs — gone.
**Required:** Automated daily backup verification. Cross-region replica. Tested restore within 4 hours.

### Disaster 2: JWT_SECRET Compromise

**Scenario:** Secret leaked via log, environment dump, or insider.
**Current state:** Single HMAC shared secret. `jwtSecretPrevious` doubles exposure.
**Impact:** Attacker can forge JWTs for any user/org. Full platform compromise.
**Required:** Immediate rotation procedure. Move to asymmetric signing. Secret stored in KMS.

### Disaster 3: Coefficient Transcription Error in Production

**Scenario:** Wrong coefficient published. All users calculate incorrect withholding for 3 months before detection.
**Current state:** No external verification. No automated comparison to ATO data.
**Impact:** Thousands of employees receive incorrect pay. Employers face ATO penalties. Platform faces class action.
**Required:** Automated ATO conformance testing on every deployment. Independent verification before release.

### Disaster 4: Claude API Permanent Shutdown

**Scenario:** Anthropic discontinues API or revokes access.
**Current state:** AI features degrade gracefully to rule-based fallback.
**Impact:** LOW for core functions. AI features (chatbot, NL search, smart categorisation) fall back to basic alternatives. Anomaly detection and forecasting are statistical (no Claude dependency).
**Assessment:** This is well-handled by the existing architecture.

### Disaster 5: Multi-Tenant Data Breach

**Scenario:** Bug in tenant isolation middleware allows cross-tenant read.
**Current state:** 36 tenant-scoped models enforced via Prisma middleware. Default-deny. Cross-tenant mismatch explicitly rejected.
**Impact:** Exposure of one organisation's financial data to another. Regulatory notification required under Privacy Act 1988.
**Required:** Continuous tenant isolation testing. Canary accounts with monitored data. Security audit of all raw SQL paths (auth flows bypass tenant isolation by design).

---

## FINAL CERTIFICATION DECISION

# NOT READY FOR PRODUCTION

**Justification:**

The APGMS system demonstrates strong architectural foundations — the Prisma middleware stack, plugin versioning, hash-chained audit logs, and Ed25519-signed evidence packs show serious engineering thought. However, the system fails production readiness on multiple critical dimensions:

**Critical blockers:**
1. **No production environment has ever been deployed or tested.** All infrastructure code (Terraform, K8s, Docker) is theoretical. Zero operational experience.
2. **No backup/restore verification.** A database loss scenario has no tested recovery path.
3. **No external security assessment.** The attack surface analysis identifies trivially exploitable LLM injection vectors and authentication bypasses.
4. **No async processing.** Evidence generation, BAS calculation, and connector sync in the synchronous request path will create reliability issues at scale.
5. **No monitoring infrastructure.** Silent failures (calculation errors, hash chain breaks, tenant violations) would go undetected.
6. **Single point of knowledge.** One person understands the entire system. Bus factor = 1.

**What would change this to LIMITED RELEASE:**
- Deploy to a real AWS environment and operate for 30+ days
- Commission and pass an external penetration test
- Implement monitoring (error rates, latency, business metrics)
- Add async job processing for evidence generation
- Verify backup/restore procedure
- Cross-train at least one additional engineer
- Fix TRUST_AUTH_HEADERS and algorithm:NONE vulnerabilities

**What would change this to ENTERPRISE READY:**
- All of the above, plus:
- SOC 2 Type I certification
- ATO conformance test validation
- Blue/green deployment with automated rollback
- 99.9% uptime demonstrated over 6 months
- External code review of tax calculation modules

**What would change this to REGULATOR READY:**
- All of the above, plus:
- SOC 2 Type II certification
- External legal opinion on TASA/TPB classification
- ATO DSP registration
- Independent BAS agent verification of calculations
- Automated ATO rate ingestion pipeline with measured SLAs

---

**Signed:** Principal Systems Architect
**Date:** 2 March 2026
**Assessment ID:** PRC-APGMS-2026-001
**Certification:** NOT READY FOR PRODUCTION
