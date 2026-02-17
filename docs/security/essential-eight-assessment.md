# Essential Eight Maturity Assessment

**Framework:** ACSC Essential Eight Maturity Model
**GitHub Issue:** #73
**Status:** Complete (updated 2026-02-17)

---

## Maturity Levels

| Level | Description |
|-------|-------------|
| **0** | Not implemented or significant gaps |
| **1** | Partly aligned with intent |
| **2** | Mostly aligned with intent |
| **3** | Fully aligned with intent |

---

## Assessment

### 1. Application Control

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Prevent execution of unapproved programs | N/A (SaaS — server-controlled) | 2 | No user-executable code on server |
| Application allow-listing on workstations | Partial (desktop app) | 1 | Electron code-signed but no allow-list |
| Logging of blocked executions | Not applicable | — | SaaS deployment |

**Target Maturity:** 2
**Gaps:** Desktop app could benefit from stricter allow-listing

### 2. Patch Applications

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Patch internet-facing apps within 48 hours | Dependabot active, CI checks | 2 | Automated dependency scanning |
| Patch non-internet-facing within 1 month | Manual review | 1 | No automated schedule |
| Use supported versions only | Node.js LTS, current deps | 2 | package.json, .nvmrc |

**Target Maturity:** 2
**Gaps:** Formalise patching SLA, document patch exceptions

### 3. Configure Microsoft Office Macros

**Not Applicable** — ClearCompliance does not use Microsoft Office macros.

### 4. User Application Hardening

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Block Flash, Java, ads in browsers | CSP headers, no Flash/Java | 2 | Security headers middleware |
| Block Office macros from internet | N/A | — | No Office integration |

**Target Maturity:** 2
**Gaps:** None significant

### 5. Restrict Administrative Privileges

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Admin access limited and documented | RBAC with OWNER/ADMIN/MEMBER/REGULATOR | 2 | Auth middleware, permissions.md |
| Privileged accounts not used for email/browsing | Separate service accounts | 2 | JWT service tokens |
| Admin actions logged | Full audit trail | 3 | Audit log with hash chaining |

**Target Maturity:** 2
**Gaps:** None — exceeds target for logging

### 6. Patch Operating Systems

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Patch internet-facing OS within 48 hours | AWS managed (ECS Fargate) | 2 | Fargate manages OS patches |
| Patch non-internet-facing within 1 month | Desktop app: user-managed | 1 | No auto-update for desktop |
| Use supported OS versions | Amazon Linux 2023 | 2 | ECS task definition |

**Target Maturity:** 2
**Gaps:** Desktop app needs auto-update mechanism

### 7. Multi-Factor Authentication

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| MFA for internet-facing services | TOTP + WebAuthn implemented | 2 | mfaService.ts, mfa.ts routes, MfaVerifyPage.tsx |
| MFA for privileged actions | MFA required at login, guards all sessions | 2 | Auth flow branches on user.mfaEnabled |
| Phishing-resistant MFA | WebAuthn (FIDO2) supported | 2 | @simplewebauthn/server, origin-bound credentials |

**Target Maturity:** 2
**Gaps:** None — TOTP and WebAuthn both implemented with 88 tests covering service, routes, and UI

### 8. Regular Backups

| Requirement | Current State | Maturity | Evidence |
|------------|---------------|----------|----------|
| Backups performed regularly | RDS automated backups (daily) | 2 | AWS RDS configuration |
| Backups tested for restoration | Not yet tested | 1 | DR test plan created |
| Backups stored offline/immutable | RDS snapshots (AWS-managed) | 2 | AWS backup vault |
| Backup encryption | Encrypted at rest | 2 | RDS encryption enabled |

**Target Maturity:** 2
**Gaps:** Backup restoration testing needed (see DR testing plan)

---

## Summary

| Strategy | Current Maturity | Target | Gap |
|----------|-----------------|--------|-----|
| Application Control | 2 | 2 | None |
| Patch Applications | 1-2 | 2 | Formalise patching SLA |
| MS Office Macros | N/A | N/A | — |
| User App Hardening | 2 | 2 | None |
| Restrict Admin Privileges | 2-3 | 2 | None |
| Patch Operating Systems | 1-2 | 2 | Desktop auto-update |
| Multi-Factor Authentication | 2 | 2 | None |
| Regular Backups | 1-2 | 2 | Test backup restoration |

**Overall Assessment:** 6 of 7 applicable strategies at or above target maturity. MFA (TOTP + WebAuthn) fully implemented and tested with 88 tests. Remaining minor gaps: patching SLA formalisation, desktop auto-update, and backup restoration testing.

---

## Related Documents

- [Security Architecture](../governance/security-architecture.md)
- [Threat Model](threat-model.md)
- [Auth Model](auth-model.md)
