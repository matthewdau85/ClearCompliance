# Attack Surface Analysis — What Would a Hacker Get?

**Date:** 2026-02-21
**Version:** 1.33.0
**Context:** Deployed on AWS ECS Fargate with PostgreSQL RDS

> **Note:** ClearCompliance is currently a functional prototype. This analysis assumes a production deployment on AWS with the designed architecture. It is intended for internal security planning, not as a public document.

---

## Executive Summary

If deployed as designed on AWS, the system presents a **moderate attack surface** typical of a modern SaaS application. The three-layer tenant isolation, JWT authentication, and immutable ledger design mean an attacker who breaches the outer perimeter still faces significant barriers to accessing or modifying financial data. The most realistic attack vectors target the application layer (credentials, API), not the infrastructure layer.

**What they'd get:** At most, read access to one organisation's tax compliance data (ABN, employee wage summaries, BAS figures, GST amounts). Not passwords (bcrypt-hashed), not bank account numbers (not stored), not credit cards (not stored). The data is sensitive but not immediately monetizable.

---

## Attack Vector Analysis

### 1. Credential Theft (Probability: HIGH)

**How:** Phishing the user's email/password, credential stuffing from breached databases, social engineering.

**What they get:**
- Access to ONE organisation's data as that user's role (likely MEMBER or ADMIN)
- Read access to: tax calculations, BAS returns, ledger entries, obligation dates
- Write access (if ADMIN): create ledger entries, prepare BAS, lock periods
- Cannot: delete ledger entries (immutable), modify locked periods, access other tenants

**Why this is the #1 risk:**
- Targets humans, not code
- MFA step-up enforcement active on all 20 privilege-sensitive actions (15-min window)
- Password reuse is the most common breach vector for any SaaS

**Mitigation already in place:**
- Bcrypt password hashing (cost factor 12)
- JWT tokens expire in 15 minutes
- Refresh token rotation (one-time use)
- MFA support (TOTP + WebAuthn) — needs to be made mandatory

**Mitigation needed:**
- Mandatory MFA for all users (especially OWNER/ADMIN roles)
- Login anomaly detection (new IP, new device, impossible travel)
- Rate limiting on login endpoint (brute force protection)

### 2. JWT Token Theft (Probability: MEDIUM)

**How:** XSS attack, browser extension malware, network interception on non-HTTPS, stolen laptop with open browser.

**What they get:**
- Same as credential theft, but time-limited to 15 minutes (access token TTL)
- If they also steal the refresh token: 7-day access window
- Tokens stored in localStorage (accessible to JavaScript)

**Why this matters:**
- localStorage is vulnerable to XSS — any injected script can read tokens
- The API client stores tokens as `cc_access_token` and `cc_refresh_token`

**Mitigation already in place:**
- TLS enforced (HTTPS only)
- HSTS, CSP, X-Frame-Options security headers designed
- 15-minute access token TTL limits exposure window
- Refresh token rotation (token invalidated after single use)

**Mitigation needed:**
- Move tokens to httpOnly cookies (immune to XSS)
- Add token binding or device fingerprinting
- Implement token revocation on suspicious activity

### 3. SQL Injection / Prisma Injection (Probability: LOW)

**How:** Malformed input in API parameters that bypasses validation and reaches the database.

**What they'd get if successful:** Full database access — all tenants' data.

**Why this is unlikely:**
- Prisma ORM uses parameterized queries by default
- No `$queryRaw` with user-supplied input (only used for aggregate count in signup)
- Zod schema validation on all API inputs (contract validation)
- No string concatenation in SQL

**Mitigation already in place:**
- Prisma parameterized queries throughout
- Zod validation on every endpoint
- No raw SQL with user input
- Input sanitization at API boundary

### 4. Cross-Tenant Data Access (Probability: LOW)

**How:** Manipulate API requests to include a different organisation's ID, hoping the server serves the wrong data.

**What they'd get if successful:** Another tenant's tax data.

**Why this is unlikely:**
- Tenant isolation middleware auto-injects `organisationId` from AsyncLocalStorage
- Cross-tenant reads/writes explicitly detected and rejected with error
- Auth middleware verifies `user.organisationId === jwt.org` before setting context
- Even if a request somehow had the wrong org ID, the middleware would override it

**Defence in depth assessment:**
- Layer 1 (Auth): JWT org claim verified against user record
- Layer 2 (AsyncLocalStorage): Request-scoped, concurrent-safe
- Layer 3 (Prisma middleware): Auto-injects org filter on all 29 tenant-scoped models
- Layer 4 (future): PostgreSQL RLS would add database-level enforcement

**An attacker would need to compromise ALL THREE layers simultaneously.** This is extremely difficult.

### 5. API Abuse / Denial of Service (Probability: MEDIUM)

**How:** Flood the API with requests, attempt resource exhaustion, abuse expensive endpoints (tax calculation, evidence generation).

**What they'd get:** Service disruption for all tenants.

**Mitigation already in place:**
- Rate limiting designed (configurable per-endpoint)
- ECS Fargate auto-scaling designed
- Evidence generation is computationally bounded (single period scope)

**Mitigation needed:**
- Deploy rate limiting (designed but not yet active)
- WAF (AWS WAF) in front of ALB
- CloudFront for DDoS protection

### 6. Infrastructure Breach (Probability: LOW)

**How:** Compromise AWS credentials, exploit misconfigured security groups, attack the database directly.

**What they'd get if successful:** Full database access — all tenants, all data, all history.

**Why this is the worst case but unlikely:**
- AWS ECS Fargate has no SSH access (no server to log into)
- RDS in private subnet (not internet-accessible)
- IAM roles with least-privilege access
- VPC security groups restrict traffic to ALB → Fargate → RDS path only

**Mitigation needed:**
- AWS Config rules for drift detection
- GuardDuty for anomaly detection
- CloudTrail for all API calls
- Secrets Manager for JWT secrets and database credentials (no .env files)

### 7. Supply Chain Attack (Probability: LOW-MEDIUM)

**How:** Compromised npm package in the dependency tree injects malicious code.

**What they'd get:** Whatever the compromised package's code can access — potentially JWT secrets, database credentials, all tenant data.

**Mitigation already in place:**
- Dependabot active for npm, Docker, GitHub Actions
- Package-lock.json (pnpm-lock.yaml) pins exact versions
- CI runs on every commit

**Mitigation needed:**
- npm audit in CI pipeline
- Pin major versions, review all minor updates
- Consider running Snyk or Socket.dev for dependency analysis

### 8. Insider Threat / Developer Compromise (Probability: LOW but CATASTROPHIC)

**How:** Solo developer's laptop is compromised, or a future team member acts maliciously.

**What they'd get:** Everything — source code, deployment credentials, database access.

**Why this is the highest-impact vector:**
- Solo developer = single point of compromise
- All secrets, credentials, and access in one person's control
- No code review process (solo development)

**Mitigation needed:**
- Hardware security key for GitHub and AWS
- Separate deployment credentials (not developer's personal credentials)
- Code signing for releases
- Audit log for all infrastructure changes
- Eventually: team of 2+ with mandatory code review

---

## What Data Is Actually at Risk?

### Stored in the database

| Data Type | Sensitivity | Monetizable? | Notes |
|-----------|------------|-------------|-------|
| Organisation name, ABN, ACN | Medium | No | Public information (ABR searchable) |
| User emails | Medium | Low (spam lists) | No phone numbers or addresses stored |
| Password hashes (bcrypt) | Low | No | Computationally infeasible to reverse |
| Employee wage summaries (aggregate) | High | No | PAYGW withholding amounts, not individual employee records |
| GST amounts | Medium | No | Business turnover indicator |
| BAS return figures | High | No | Tax obligation amounts, withheld tax |
| Ledger entries | High | No | Financial transactions (aggregate, not individual invoices) |
| Connector credentials (AES-256-GCM encrypted) | Critical | Yes (Xero access) | Encrypted at rest; key compromise = real risk |
| Obligation due dates | Low | No | ATO lodgment deadlines |

### NOT stored in the database

- Bank account numbers (stored in bank feeds, not locally)
- Credit card numbers (no payment processing)
- Individual employee details (only aggregate payroll amounts)
- Tax file numbers (TFNs)
- Individual transaction details (only categorized aggregates)
- ABN lookup results (fetched on demand, not cached)

---

## Realistic Attack Scenario

### Most likely attack: Credential stuffing → single tenant breach

1. Attacker obtains email/password from a breached database (e.g., LinkedIn, Adobe)
2. User reuses the same password for ClearCompliance
3. Attacker logs in, receives JWT token
4. Attacker can view:
   - Organisation's BAS returns and tax figures
   - Ledger entries (financial summaries)
   - Compliance alerts and obligation dates
   - Connected integration names (but not credentials — encrypted)
5. Attacker CANNOT:
   - Access other tenants (3-layer isolation)
   - Delete or modify ledger entries (immutable)
   - Modify locked periods (state machine enforced)
   - Access connector credentials (AES-256-GCM encrypted at rest)
   - Escalate to OWNER role (RBAC enforced)
6. **Blast radius:** One organisation's tax compliance data
7. **Monetization potential:** Near zero. Tax data is not directly valuable on dark markets

### What the attacker would realistically do:
- Probably nothing — tax compliance data has no resale value
- Possibly: competitive intelligence (knowing a competitor's revenue via GST)
- Possibly: social engineering leverage ("I know your BAS figures")
- Most likely: move on to a target with payment data or PII

---

## Security Scorecard

| Category | Score | Justification |
|----------|------:|---------------|
| Authentication | 8/10 | JWT + refresh tokens, bcrypt. MFA step-up enforced on privilege-sensitive actions (15-min window). Tokens in localStorage (XSS risk). |
| Authorization | 9/10 | 6 roles, 49 actions, privilege logging. Hierarchy-restricted team management. |
| Tenant isolation | 9/10 | 3-layer with default-deny. Cross-tenant detection. No database-level RLS yet. |
| Data encryption | 8/10 | Connector credentials + financial field encryption (AES-256-GCM). Passwords hashed. TLS in transit. |
| Infrastructure | 6/10 | Designed for AWS best practices but not yet deployed or hardened. |
| Supply chain | 6/10 | Dependabot active, lockfile pins versions. No automated vulnerability scanning in CI. |
| Monitoring | 7/10 | Hash-chained audit logs, external log shipping (S3 WORM/CloudWatch), break-glass superuser monitoring, RLS context verification. |
| Incident response | 4/10 | Plan documented but never tested. No automated alerting pipeline. |
| **Overall** | **6.6/10** | Strong application-layer security. Weak operational security (expected for a pre-deployment prototype). |

---

## Top 5 Actions Before Production

1. **Mandatory MFA** for all users (especially OWNER/ADMIN) — 2-4 hours
2. **Move tokens to httpOnly cookies** — 4-8 hours (prevents XSS token theft)
3. **Deploy rate limiting** — 2-4 hours (already designed)
4. **AWS WAF + GuardDuty** — 2-4 hours (terraform configuration)
5. **Automated npm audit in CI** — 1 hour (supply chain protection)

---

*Analysis conducted against codebase v1.43.0 and designed AWS architecture. Infrastructure has not yet been deployed.*
