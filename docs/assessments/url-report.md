# URL Check Report

Input: `docs/assessments/LINK_INVENTORY.md`
Generated: `2026-02-18T08:04:03.279Z`

## Counts

- **ERROR**: 3
- **NOT_FOUND**: 21
- **CLIENT_ERROR**: 7
- **BLOCKED**: 7
- **BLOCKED_OK**: 1
- **OK**: 30

## Incorrect count

**38**

(Incorrect = NOT_FOUND + ERROR + SERVER_ERROR + CLIENT_ERROR + OTHER + BLOCKED (unexpected 401/403).)

## Top failures

- **ERROR**: `https://api.clearcompliance.com.au` — fetch failed
- **ERROR**: `https://demo.clearcompliance.au/oauth/authorize` — fetch failed
- **ERROR**: `https://sbr.ato.gov.au/sbr` — fetch failed
- **NOT_FOUND** (404): `https://api.reckon.com/r1`
- **NOT_FOUND** (404): `https://api.yourpayroll.com.au/api/v2`
- **NOT_FOUND** (404): `https://connect.squareup.com/oauth2/token`
- **NOT_FOUND** (404): `https://connect.squareup.com/v2`
- **NOT_FOUND** (404): `https://developer.squareup.com/docs`
- **NOT_FOUND** (404): `https://oauth.employmenthero.com/oauth2/token`
- **NOT_FOUND** (404): `https://softwaredevelopers.ato.gov.au/bas`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/gst`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/deductions`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/keeping-records`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/paying-and-getting-help/your-obligations`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/gst-reporting-and-paying/gst-reconciliation-tool`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/paying-the-ato`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/paying-the-ato/how-to-pay`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/penalties-and-interest`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/penalties-and-interest/failure-to-lodge-on-time-penalty`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/how-to-keep-your-records`
- **NOT_FOUND** (404): `https://www.ato.gov.au/businesses-and-organisations/super-for-employers/missed-and-late-super-guarantee-payments/super-guarantee-charge`
- **NOT_FOUND** (404): `https://www.ato.gov.au/payments/payment-plans`
- **NOT_FOUND** (404): `https://www.ato.gov.au/tax-rates-and-codes/schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld`
- **CLIENT_ERROR** (405): `https://api.anthropic.com/v1/messages`
- **CLIENT_ERROR** (405): `https://cloud.lightspeedapp.com/oauth/access_token.php`
- **CLIENT_ERROR** (400): `https://identity.xero.com/connect/token`
- **CLIENT_ERROR** (400): `https://oauth.employmenthero.com/oauth2/authorize`
- **CLIENT_ERROR** (405): `https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer`
- **CLIENT_ERROR** (400): `https://secure.myob.com/oauth2/account/authorize`
- **CLIENT_ERROR** (400): `https://secure.myob.com/oauth2/v1/authorize`
- **BLOCKED** (403): `https://api.employmenthero.com/api/v1`
- **BLOCKED** (401): `https://api.lightspeedapp.com/API/V3/Account`
- **BLOCKED** (401): `https://api.myob.com/accountright`
- **BLOCKED** (401): `https://api.xero.com/api.xro/2.0`
- **BLOCKED** (401): `https://api.xero.com/connections`
- **BLOCKED** (403): `https://au-api.basiq.io` — final: https://au-api.basiq.io/
- **BLOCKED** (401): `https://quickbooks.api.intuit.com/v3`

## Notes
- OAuth/token endpoints often return 401/403 to unauthenticated probes; those are classified as **BLOCKED_OK** when expected.
- Some sites disallow HEAD; script falls back to GET automatically.

