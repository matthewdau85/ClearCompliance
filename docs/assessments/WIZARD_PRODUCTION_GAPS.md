# Production Readiness Gap Analysis — Wizard & Onboarding

Assessment of gaps between the current prototype (v1.36.0) and production-ready onboarding.

## Scope

This assessment covers only the signup/onboarding/wizard flow and closely related features (trust accounts, PayTo consent, RBAC enforcement). For infrastructure and connector readiness, see `PRODUCTION-READINESS.md`.

## Gap Summary

| # | Area | Gap | Priority | Status | Effort |
|---|------|-----|----------|--------|--------|
| 1 | Signup | No user name field | P0 | Planned | S |
| 2 | Signup | No terms acceptance checkbox | P0 | Planned | S |
| 3 | Wizard | No ABN/ACN collection | P0 | Planned | M |
| 4 | Wizard | No terms & consent step | P0 | Planned | M |
| 5 | Wizard | Connect step is read-only | P1 | Planned | M |
| 6 | Wizard | PayTo: payToProvider not saved | P0 | Planned | S |
| 7 | Wizard | PayTo: no consent checkbox | P0 | Planned | S |
| 8 | Wizard | PayTo: no trustAccountName | P1 | Planned | S |
| 9 | Wizard | PayTo: no paymentTimingStrategy | P1 | Planned | S |
| 10 | Wizard | Skip bypasses all validation | P0 | Planned | S |
| 11 | Wizard | Ready step: single CTA only | P1 | Planned | S |
| 12 | Wizard | No MFA prompt after completion | P1 | Planned | M |
| 13 | Accounts | No trust account auto-seeding | P1 | Planned | M |
| 14 | Trust UI | No trust account creation form | P1 | Planned | M |
| 15 | RBAC | PayTo page: no UI enforcement | P1 | Planned | S |
| 16 | RBAC | Trust page: no UI enforcement | P1 | Planned | S |
| 17 | Schema | Missing termsAcceptedAt field | P0 | Planned | S |
| 18 | Schema | Missing termsVersion field | P0 | Planned | S |
| 19 | Schema | Missing payToConsentAt field | P0 | Planned | S |

**Legend:** S = Small (< 30 min), M = Medium (1-2 hours)

## Priority Definitions

- **P0**: Must fix before any user-facing deployment. Legal, compliance, or data integrity risk.
- **P1**: Should fix before production. Usability, completeness, or security improvement.
- **P2**: Nice to have. Can ship without, address in next iteration.

## Detailed Gap Descriptions

### P0 Gaps

**1-2. Signup missing name + terms**
The signup form collects only orgName, email, and password. No user display name and no terms acceptance checkbox. Without terms acceptance, there is no legal basis for the service agreement.

**3. No ABN collection**
ABN is required for all ATO interactions. The Organisation model has an `abn` field but it is never populated during onboarding. Users must manually find and update this in settings.

**4. No terms & consent step**
The wizard has no step where users explicitly agree to Terms of Service and Privacy Policy. This is a legal requirement for production deployment.

**6. PayTo provider not saved**
The wizard collects `payToProvider` in component state but the `handleComplete()` function does not include it in the PATCH payload. The value is silently dropped.

**7. No PayTo consent**
Debiting a user's account requires explicit authorisation. The wizard enables PayTo without capturing consent. No `payToConsentAt` field exists in the schema.

**10. Skip bypasses validation**
The "Skip Setup" button calls `handleSkip()` which only sets `wizardCompletedAt`. A user can skip without entering ABN or accepting terms, leaving the org in an incomplete state.

**17-19. Missing schema fields**
`termsAcceptedAt`, `termsVersion`, and `payToConsentAt` do not exist on the Organisation model. These are required for audit trail and legal compliance.

### P1 Gaps

**5. Connect step read-only**
Step 1 shows a list of available connectors but provides no way to actually connect them. Users must exit the wizard and navigate to Integrations to connect.

**8-9. PayTo missing fields**
`trustAccountName` is required for PayTo agreement creation but not collected. `paymentTimingStrategy` defaults to IMMEDIATE without user input.

**11. Single Ready CTA**
The final wizard step only offers "Go to Dashboard". Users who want to immediately connect an integration, set up PayTo, or enable MFA must navigate manually.

**12. No MFA prompt**
After completing the wizard, users are not prompted to set up MFA. For a financial compliance platform, MFA should be strongly encouraged.

**13. No trust account auto-seeding**
When a new org is created, no tax holding accounts exist. The allocation engine cannot function until accounts with codes 2310 (PAYGW), 2320 (GST), and 2330 (Super) are manually created.

**14. No trust account creation UI**
The Trust Accounts page shows existing accounts and a fund form, but has no way to create new trust accounts.

**15-16. RBAC not enforced in UI**
The PayTo and Trust Account pages show create/fund forms to all roles including MEMBER and REGULATOR. The API enforces RBAC but the UI does not hide admin-only actions.

## Out of Scope (Not Addressed Here)

These are production requirements handled elsewhere:

| Area | Reference |
|------|-----------|
| Real payment provider integration | PRODUCTION-READINESS.md |
| AWS infrastructure (ECS, RDS, etc.) | AWS_TRANSITION_GUIDE.md |
| Real connector OAuth flows (Xero, MYOB) | INTEGRATION_CONNECTIVITY_ASSESSMENT.md |
| SSL/TLS certificates | Infrastructure team |
| Penetration testing | SECURITY_PRIVACY_LEGAL_ASSESSMENT.md |
| Load testing at scale | QA_TEST_PLAN_AND_ASSESSMENT.md |
| Email verification | Future iteration |
| Password reset flow | Future iteration |
