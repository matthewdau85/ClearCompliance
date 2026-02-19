# Link & URL Inventory

**System:** ClearCompliance APGMS
**Date:** 18 February 2026
**Version:** v1.33.0

---

## Summary

| Category | Count |
|----------|-------|
| ATO website links | 25 |
| ATO online services | 3 |
| ATO developer/SBR | 4 |
| Connector OAuth URLs | 14 |
| Connector API base URLs | 12 |
| Connector documentation | 12 |
| AI / external services | 1 |
| Environment-configured URLs | 4 |
| Internal webapp routes | 31 |
| Total external URLs | 75+ |

---

## 1. ATO Website Links (Public Information)

These link to ato.gov.au pages for user help and legal disclaimers.

| URL | Context | Used In |
|-----|---------|---------|
| `https://www.ato.gov.au` | Main ATO website reference | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/hiring-and-paying-your-workers/payg-withholding` | PAYGW help link | AccountDetailModal.tsx, LegalDisclaimer.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst` | GST account type help | AccountDetailModal.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/assessable-income` | Income account help | AccountDetailModal.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/deductions` | Expense account help | AccountDetailModal.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas` | BAS general info | LegalDisclaimer.tsx, demoClient.ts, BasPage.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/super-for-employers` | Super employer obligations | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/your-practice/digital-service-providers` | DSP reference | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/tax-rates-and-codes/tax-table-for-daily-and-casual-workers` | Tax coefficient reference | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program` | BAS agent lodgment program | LegalDisclaimer.tsx, dueDateCalculator.ts |
| `https://www.ato.gov.au/individuals-and-families/paying-the-ato` | Payment info | LegalDisclaimer.tsx, demoClient.ts |
| `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business` | Record keeping requirements | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/overview-of-record-keeping-rules-for-business` | Record keeping guide | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/calculators-and-tools/gst-bas-worksheet` | GST reconciliation worksheet | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/super-for-employers/paying-super-contributions/how-much-super-to-pay` | Super calculation | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst` | GST registration threshold | LegalDisclaimer.tsx, atoMonitorService.ts |
| `https://www.ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay` | Payment methods | LegalDisclaimer.tsx |
| `https://www.ato.gov.au/rates/general-interest-charge-(gic)-rates/` | GIC rates reference | demoClient.ts, ObligationsPage.tsx |
| `https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties/penalties/failure-to-lodge-on-time-penalty` | FTL penalty info | demoClient.ts |
| `https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties` | Penalties and interest general | demoClient.ts, PeriodsPage.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge` | SGC information | demoClient.ts |
| `https://www.ato.gov.au/individuals-and-families/paying-the-ato/help-with-paying/payment-plans` | Payment plans | demoClient.ts, ObligationsPage.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business` | Record keeping | PeriodsPage.tsx |
| `https://www.ato.gov.au/businesses-and-organisations/starting-registering-or-closing-a-business/starting-your-own-business/business-structures-key-tax-obligations` | Obligations overview | AccountDetailModal.tsx |
| `https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld` | PAYGW formula (NAT 1004) | atoMonitorService.ts |

---

## 2. ATO Online Services (User Login)

These link to the ATO Business Portal where users lodge BAS.

| URL | Context | Used In |
|-----|---------|---------|
| `https://onlineservices.ato.gov.au/business/Businesslogin.html` | ATO portal — BAS lodgement | BasPage.tsx (3 locations) |
| `https://onlineservices.ato.gov.au/business/Businesslogin.html/default.aspx#SuperStream/Messages` | SuperStream messages | BasPage.tsx |
| `https://my.gov.au` | myGov portal reference | BasPage.tsx |

---

## 3. ATO Developer / SBR

| URL | Context | Used In |
|-----|---------|---------|
| `https://softwaredevelopers.ato.gov.au/` | ATO software developer site | atoMonitorService.ts |
| `https://softwaredevelopers.ato.gov.au/stpphase2` | STP Phase 2 connector docs | demoData.ts, ato/index.ts |
| `https://softwaredevelopers.ato.gov.au/sbr` | BAS/SBR connector docs | demoData.ts, ato/index.ts |
| `https://softwaredevelopers.ato.gov.au/sbr` | Standard Business Reporting endpoint | ato/index.ts |

---

## 4. Connector OAuth URLs

These are used during OAuth2 authorization flows.

| Provider | URL | Purpose | Used In |
|----------|-----|---------|---------|
| **Xero** | `https://login.xero.com/identity/connect/authorize` | OAuth authorize | auth.ts, xero.ts |
| **Xero** | `https://identity.xero.com/connect/token` | Token exchange | auth.ts, xero.ts |
| **Xero** | `https://identity.xero.com/.well-known/openid-configuration` | OIDC discovery | auth.ts |
| **MYOB** | `https://secure.myob.com/oauth2/account/authorize` | OAuth authorize | myob.ts |
| **MYOB** | `https://secure.myob.com/oauth2/v1/authorize` | Token exchange | myob.ts |
| **QuickBooks** | `https://appcenter.intuit.com/connect/oauth2` | OAuth authorize | quickbooks.ts |
| **QuickBooks** | `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer` | Token exchange | quickbooks.ts |
| **Square** | `https://connect.squareup.com/oauth2/authorize` | OAuth authorize | square.ts |
| **Square** | `https://connect.squareup.com/oauth2/token` | Token exchange | square.ts |
| **Lightspeed** | `https://cloud.lightspeedapp.com/oauth/authorize.php` | OAuth authorize | lightspeed.ts |
| **Lightspeed** | `https://cloud.lightspeedapp.com/oauth/access_token.php` | Token exchange | lightspeed.ts |
| **Employment Hero** | `https://oauth.employmenthero.com/oauth2/authorize` | OAuth authorize | employment-hero.ts |
| **Employment Hero** | `https://oauth.employmenthero.com/oauth2/token` | Token exchange | employment-hero.ts |
| **Basiq** | `https://consent.basiq.io/home` | CDR consent flow | basiq.ts |

---

## 5. Connector API Base URLs

These are the production API endpoints for data fetching.

| Provider | URL | Purpose | Used In |
|----------|-----|---------|---------|
| **Xero** | `https://api.xero.com/api.xro/2.0` | Accounting API | xero.ts |
| **Xero** | `https://api.xero.com/connections` | Tenant connections | xero.ts |
| **MYOB** | `https://api.myob.com/accountright` | Accounting API | myob.ts |
| **QuickBooks** | `https://quickbooks.api.intuit.com/v3` | Accounting API | quickbooks.ts |
| **Reckon** | `https://api.reckon.com/r1` | Accounting API | reckon.ts |
| **Square** | `https://connect.squareup.com/v2` | POS API | square.ts |
| **Lightspeed** | `https://api.lightspeedapp.com/API/V3/Account` | POS API | lightspeed.ts |
| **Basiq** | `https://au-api.basiq.io` | Bank feed aggregation | basiq.ts, big4.ts |
| **KeyPay** | `https://api.yourpayroll.com.au/api/v2` | Payroll API | keypay.ts |
| **Employment Hero** | `https://api.employmenthero.com/api/v1` | Payroll API | employment-hero.ts |
| **Anthropic** | `https://api.anthropic.com/v1/messages` | Claude AI API | aiService.ts |
| **ATO SBR** | `https://softwaredevelopers.ato.gov.au/sbr` | Standard Business Reporting | ato/index.ts |

---

## 6. Connector Documentation Links

These appear on connector cards and in help text.

| Provider | URL | Used In |
|----------|-----|---------|
| **Xero** | `https://developer.xero.com/documentation/` | demoData.ts, xero.ts |
| **MYOB** | `https://developer.myob.com/api/` | demoData.ts, myob.ts |
| **QuickBooks** | `https://developer.intuit.com/app/developer/qbo/docs/get-started` | demoData.ts, quickbooks.ts |
| **Reckon** | `https://developer.reckon.com/` | demoData.ts, reckon.ts |
| **Square** | `https://developer.squareup.com/docs` | demoData.ts, square.ts |
| **Lightspeed** | `https://developers.lightspeedhq.com/` | demoData.ts, lightspeed.ts |
| **Basiq** | `https://api.basiq.io/docs` | demoData.ts, basiq.ts, big4.ts |
| **KeyPay** | `https://api.keypay.com.au/` | demoData.ts, keypay.ts |
| **Employment Hero** | `https://developer.employmenthero.com/` | demoData.ts, employment-hero.ts |
| **ATO STP** | `https://softwaredevelopers.ato.gov.au/stpphase2` | demoData.ts, ato/index.ts |
| **ATO BAS** | `https://softwaredevelopers.ato.gov.au/sbr` | demoData.ts, ato/index.ts |

---

## 7. Environment-Configured URLs

| Variable | Value | Context |
|----------|-------|---------|
| `VITE_API_URL` (dev) | `http://localhost:3000` | `apps/webapp/.env` |
| `VITE_API_URL` (mobile) | `https://api.clearcompliance.com.au` | `apps/webapp/.env.mobile` |
| `VITE_API_URL` (desktop) | `http://localhost:3210` | `desktop-app/scripts/build.js` |
| WebAuthn RP Origin | `http://localhost:5173` | `mfaService.ts` (needs WEBAUTHN_RP_ORIGIN for prod) |

---

## 8. OAuth Callback URLs (Dynamic)

These are constructed at runtime from `window.location.origin`.

| Pattern | Purpose | Used In |
|---------|---------|---------|
| `${origin}/integrations/callback` | Generic connector OAuth callback | IntegrationsPage.tsx |
| `${origin}/auth/xero/callback` | Xero SSO callback | auth.ts |
| `https://demo.clearcompliance.au/oauth/authorize` | Demo mode mock OAuth URL | demoClient.ts |

---

## 9. Internal Webapp Routes

| Route | Page | Protected |
|-------|------|-----------|
| `/login` | Login | No |
| `/signup` | Signup | No |
| `/mfa-verify` | MFA verification | No |
| `/auth/xero/callback` | Xero OAuth callback | No |
| `/wizard` | Startup wizard | Yes (no sidebar) |
| `/` | Dashboard | Yes |
| `/workflow` | BAS Workflow | Yes |
| `/periods` | Periods list | Yes |
| `/periods/:periodId` | Period detail | Yes |
| `/ledger` | General ledger | Yes |
| `/bas` | BAS preparation | Yes |
| `/tax` | Tax calculator | Yes |
| `/accounts` | Chart of accounts | Yes |
| `/allocations` | Tax allocations | Yes |
| `/reconciliation` | Bank reconciliation | Yes |
| `/payto` | PayTo management | Yes |
| `/trust` | Trust accounts | Yes |
| `/evidence` | Evidence packs | Yes |
| `/integrations` | Connector integrations | Yes |
| `/obligations` | Tax obligations | Yes |
| `/alerts` | Compliance alerts | Yes |
| `/incidents` | Incident management | Yes |
| `/ai` | AI insights & chatbot | Yes |
| `/learn` | ClearLearn education | Yes |
| `/audit` | Audit log | Yes |
| `/regulator` | Regulator portal | Yes |
| `/regulator/tokens` | Regulator API tokens | Yes |
| `/settings` | Organisation settings | Yes |
| `/profile` | User profile | Yes |
| `/clients` | Agent client management | Yes |
| `/billing` | Billing & subscription | Yes |
| `/team` | Team management | Yes |
| `/help` | Help page | Yes |

---

## 10. Security Reference

| URL | Context | Used In |
|-----|---------|---------|
| `https://owasp.org/www-project-secure-headers/` | Security headers specification | securityHeaders.ts |

---

## Checklist for Review

### ATO Links (Last checked: 18 Feb 2026)
- [x] All `ato.gov.au` URLs updated to current paths (restructured 2025-2026)
- [x] `onlineservices.ato.gov.au` login URL is current
- [x] `softwaredevelopers.ato.gov.au` paths are valid
- [x] SBR endpoint updated from `sbr.ato.gov.au` to `softwaredevelopers.ato.gov.au/sbr`
- [x] GIC rates URL verified
- [x] NAT 1004 Schedule 1 URL updated with `payg-withholding-` prefix

### Connector Provider Links (Check Registration Required)
- [ ] Xero developer portal URL works
- [ ] MYOB developer portal URL works
- [ ] QuickBooks/Intuit developer portal URL works
- [ ] Reckon developer portal URL works
- [ ] Square developer portal URL works
- [ ] Lightspeed developer portal URL works
- [ ] Basiq API docs URL works
- [ ] KeyPay API URL works
- [ ] Employment Hero developer portal URL works

### OAuth Endpoints (Check API Versions)
- [ ] Xero OAuth URLs match current API version
- [ ] MYOB OAuth URLs match current API version
- [ ] QuickBooks OAuth URLs match current API version
- [ ] Square OAuth URLs match current API version
- [ ] Lightspeed OAuth URLs match current API version
- [ ] Employment Hero OAuth URLs match current API version

### Production Environment
- [ ] `api.clearcompliance.com.au` DNS is configured (or update .env.mobile)
- [ ] WebAuthn RP origin is set for production domain
- [ ] OAuth callback URLs will match the production domain
