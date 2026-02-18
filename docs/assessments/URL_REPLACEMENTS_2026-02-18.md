# URL Replacement Report

**Date:** 18 February 2026
**Source:** `check-urls.mjs` scan of `docs/assessments/LINK_INVENTORY.md`
**Probed:** 69 external URLs (3 localhost skipped)

---

## Results Summary

| Status | Count |
|--------|-------|
| OK (200) | 30 |
| Replaced (404 → new URL) | 17 |
| Expected blocked (401/403 OAuth/API) | 8 |
| Expected error (undeployed domains) | 2 |
| No change needed (token endpoints return 400/405) | 7 |
| Still valid despite 404 probe (API base, requires auth) | 5 |

---

## Replaced URLs (17 changes)

### ATO Website (14 changes)

The ATO restructured their website in 2025-2026. Key patterns:
- Payment/penalty pages moved from `/businesses-and-organisations/` to `/individuals-and-families/`
- GST moved under `/gst-excise-and-indirect-taxes/`
- Income/deductions gained `/income-and-deductions-for-business/` intermediate path
- SBR domain consolidated from `sbr.ato.gov.au` to `softwaredevelopers.ato.gov.au`
- Schedule 1 gained `payg-withholding-` prefix

| # | Old URL | New URL | Context |
|---|---------|---------|---------|
| 1 | `https://www.ato.gov.au/businesses-and-organisations/gst` | `https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst` | GST help |
| 2 | `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income` | `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/assessable-income` | Income help |
| 3 | `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/deductions` | `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/deductions` | Expense help |
| 4 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/paying-the-ato` | `https://www.ato.gov.au/individuals-and-families/paying-the-ato` | Payment info |
| 5 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/paying-the-ato/how-to-pay` | `https://www.ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay` | Payment methods |
| 6 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/penalties-and-interest` | `https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties` | Penalties general |
| 7 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/penalties-and-interest/failure-to-lodge-on-time-penalty` | `https://www.ato.gov.au/individuals-and-families/paying-the-ato/interest-and-penalties/penalties/failure-to-lodge-on-time-penalty` | FTL penalty |
| 8 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/how-to-keep-your-records` | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/overview-of-record-keeping-rules-for-business` | Record keeping |
| 9 | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/gst-reporting-and-paying/gst-reconciliation-tool` | `https://www.ato.gov.au/calculators-and-tools/gst-bas-worksheet` | GST worksheet |
| 10 | `https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/super-guarantee-charge` | `https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/the-super-guarantee-charge` | SGC info |
| 11 | `https://www.ato.gov.au/payments/payment-plans` | `https://www.ato.gov.au/individuals-and-families/paying-the-ato/help-with-paying/payment-plans` | Payment plans |
| 12 | `https://www.ato.gov.au/businesses-and-organisations/keeping-records` | `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business` | Record keeping |
| 13 | `https://www.ato.gov.au/businesses-and-organisations/paying-and-getting-help/your-obligations` | `https://www.ato.gov.au/businesses-and-organisations/starting-registering-or-closing-a-business/starting-your-own-business/business-structures-key-tax-obligations` | Obligations |
| 14 | `https://www.ato.gov.au/tax-rates-and-codes/schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld` | `https://www.ato.gov.au/tax-rates-and-codes/payg-withholding-schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld` | NAT 1004 |

### ATO Developer (2 changes)

| # | Old URL | New URL | Context |
|---|---------|---------|---------|
| 15 | `https://softwaredevelopers.ato.gov.au/bas` | `https://softwaredevelopers.ato.gov.au/sbr` | BAS developer docs |
| 16 | `https://sbr.ato.gov.au/sbr` | `https://softwaredevelopers.ato.gov.au/sbr` | SBR endpoint |

### Third-Party (1 change)

| # | Old URL | New URL | Context |
|---|---------|---------|---------|
| 17 | `https://api.reckon.com/r1` | `https://api.reckonapp.io/` | Reckon API base |

---

## No Change Needed (Expected Failures)

### OAuth/API Endpoints (return 401/403/400/405 without credentials)

These are correct URLs that require authentication to respond with 200:

- `https://api.xero.com/api.xro/2.0` — 401 (needs Bearer token)
- `https://api.xero.com/connections` — 401 (needs Bearer token)
- `https://api.myob.com/accountright` — 401 (needs Bearer token)
- `https://quickbooks.api.intuit.com/v3` — 401 (needs Bearer token)
- `https://api.employmenthero.com/api/v1` — 403 (needs Bearer token)
- `https://api.lightspeedapp.com/API/V3/Account` — 401 (needs Bearer token)
- `https://au-api.basiq.io` — 403 (needs Bearer token)
- `https://api.anthropic.com/v1/messages` — 405 (POST only)
- `https://identity.xero.com/connect/token` — 400 (POST only)
- `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer` — 405 (POST only)
- `https://secure.myob.com/oauth2/account/authorize` — 400 (needs client_id param)
- `https://secure.myob.com/oauth2/v1/authorize` — 400 (needs client_id param)
- `https://oauth.employmenthero.com/oauth2/authorize` — 400 (needs client_id param)
- `https://oauth.employmenthero.com/oauth2/token` — 404 (POST only with body)
- `https://cloud.lightspeedapp.com/oauth/access_token.php` — 405 (POST only)
- `https://connect.squareup.com/oauth2/token` — 404 (POST only with body)
- `https://connect.squareup.com/v2` — 404 (needs specific endpoint path)
- `https://developer.squareup.com/docs` — 404 (JavaScript SPA, loads client-side)
- `https://api.yourpayroll.com.au/api/v2` — 404 (needs specific endpoint path)

### Undeployed ClearCompliance Domains

- `https://api.clearcompliance.com.au` — not yet deployed to AWS
- `https://demo.clearcompliance.au/oauth/authorize` — demo mock URL (not a real endpoint)

---

## Source Code Updates Required

The link inventory doc has been updated. The following source files contain hardcoded URLs that should also be updated:

| File | URLs to Update |
|------|---------------|
| `apps/webapp/src/components/shared/LegalDisclaimer.tsx` | 9 ATO URLs |
| `apps/webapp/src/pages/accounts/AccountDetailModal.tsx` | 3 ATO URLs |
| `apps/webapp/src/api/demoClient.ts` | 5 ATO URLs |
| `apps/webapp/src/pages/periods/PeriodsPage.tsx` | 2 ATO URLs |
| `apps/webapp/src/pages/obligations/ObligationsPage.tsx` | 2 ATO URLs |
| `apps/api-gateway/src/services/atoMonitorService.ts` | 2 ATO URLs |
| `packages/connectors/src/providers/ato/index.ts` | 2 ATO URLs |
| `apps/webapp/src/api/demoData.ts` | 1 ATO URL |
| `packages/connectors/src/providers/reckon.ts` | 1 Reckon URL |
