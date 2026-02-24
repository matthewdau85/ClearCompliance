# Startup Wizard Assessment

## Current State (v1.37.0)

The Startup Wizard has 6 steps with the following field inventory:

| Step | Name | Fields Collected | Issues |
|------|------|-----------------|--------|
| 0 | Welcome | None (info only) | None |
| 1 | Connect | Connector list (read-only) | No connect button, purely informational |
| 2 | Auto-Ingest | autoIngestEnabled, sweepFrequency, enabledTaxTypes | Functional |
| 3 | PayTo Setup | payToEnabled, payToProvider, trustAccountBSB, trustAccountNumber | payToProvider collected but never saved (bug); no consent checkbox; no trustAccountName; no paymentTimingStrategy |
| 4 | Education | learnModuleEnabled | Functional |
| 5 | Ready | Summary + "Go to Dashboard" button | Single CTA only |

## Gap Analysis

### P0 (Must Fix)

| Gap | Impact | Resolution |
|-----|--------|------------|
| No ABN collection | Cannot verify business identity; ABN required for all ATO interactions | Add Business Identity step with ATO checksum validation |
| No terms acceptance | No legal basis for service agreement or data processing | Add Terms & Legal Consent step with required checkboxes |
| No PayTo consent | Cannot legally debit accounts without explicit authorisation | Add consent checkbox + payToConsentAt timestamp |
| payToProvider dropped | Value collected in state but not included in handleComplete() payload | Include payToProvider in PATCH /org/settings payload |
| Skip bypasses everything | User can skip wizard without ABN or terms | Gate skip: require ABN + terms before allowing |

### P1 (Should Fix)

| Gap | Impact | Resolution |
|-----|--------|------------|
| Connect step read-only | Users must leave wizard to connect integrations | Add ConnectorConnectModal to wizard step |
| No trust account seeding | Tax holding accounts not created until manual setup | Auto-create PAYGW/GST/Super trust accounts on signup |
| No MFA prompt | Financial data unprotected by second factor | Show MFA prompt modal after wizard completion |
| No trustAccountName field | Required for PayTo agreement creation | Add text input to PayTo step |
| No paymentTimingStrategy | Defaults to IMMEDIATE without user choice | Add dropdown: IMMEDIATE / DUE_DATE / MANUAL |
| Single Ready CTA | Users only see "Go to Dashboard" | Add CTAs: Integrations, PayTo, MFA |

### P2 (Nice to Have)

| Gap | Impact | Resolution |
|-----|--------|------------|
| No business type selection | Cannot tailor tax types to business structure | Future: add business type selector |
| No employee count | Cannot estimate PAYGW/Super obligations | Future: add workforce size input |
| No industry selector | Cannot pre-configure relevant connectors | Future: add industry classification |

## Trust Account Setup Flow

### Current Flow
1. User signs up (org + user created, no accounts)
2. Wizard PayTo step: user enters BSB + account number (saved on Organisation)
3. Trust accounts must be manually created on Trust Accounts page
4. No designated tax accounts exist until manual creation

### Target Flow (Post-Enhancement)
1. User signs up
2. Server auto-seeds 3 trust accounts: PAYGW (2310), GST (2320), Super (2330)
3. Wizard PayTo step: user enters trustAccountName + BSB + account number + paymentTimingStrategy
4. User checks PayTo consent checkbox (required if payToEnabled)
5. On completion: org gets payToConsentAt timestamp + all payment config saved
6. Trust Accounts page shows pre-seeded accounts (user can create additional ones)

## PayTo Consent Requirements

### What Users Agree To
- "I authorise ClearCompliance to debit my nominated account for tax payments as they become due."
- Consent is timestamped (payToConsentAt) and versioned for audit trail
- Consent is only required when payToEnabled is true
- Users can revoke by disabling PayTo in org settings

### Data Stored
- `payToEnabled: boolean` - master toggle
- `payToConsentAt: DateTime?` - when consent was given
- `trustAccountBSB: String?` - BSB of trust account
- `trustAccountNumber: String?` - account number
- `trustAccountName: String?` - account holder name
- `paymentTimingStrategy: String` - IMMEDIATE / DUE_DATE / MANUAL

## Wizard Step Inventory (Post-Enhancement)

| Step | Name | Fields | Required | Validation |
|------|------|--------|----------|------------|
| 0 | Welcome | None | - | - |
| 1 | Business Identity | ABN, ACN | ABN required | ATO checksum (11 digits, weight algorithm) |
| 2 | Connect | Connector list + connect buttons | None | - |
| 3 | Auto-Ingest | autoIngestEnabled, sweepFrequency, enabledTaxTypes | None | - |
| 4 | PayTo Setup | payToEnabled, payToProvider, trustAccountName, trustAccountBSB, trustAccountNumber, paymentTimingStrategy, consent | Consent if PayTo enabled | BSB 6 digits, account 6-12 digits |
| 5 | Terms & Consent | termsAccepted, privacyAccepted | Both required | Both checkboxes must be checked |
| 6 | Education | learnModuleEnabled | None | - |
| 7 | Ready | Summary + 4 CTAs | - | - |

## Schema Changes Required

```prisma
model Organisation {
  // Existing fields...

  // New fields
  termsAcceptedAt    DateTime?    @db.Timestamptz
  termsVersion       String?
  payToConsentAt     DateTime?    @db.Timestamptz
}
```

## Files Modified

- `infra/prisma/schema.prisma` - 3 new fields
- `apps/webapp/src/pages/wizard/StartupWizard.tsx` - 8-step wizard rewrite
- `apps/webapp/src/pages/auth/SignupPage.tsx` - name + terms fields
- `apps/webapp/src/lib/abnValidation.ts` - new ABN validator
- `apps/webapp/src/api/client.ts` - updated OrgSettings type
- `apps/webapp/src/api/demoClient.ts` - updated demo signup
- `apps/api-gateway/src/routes/auth.ts` - updated signup schema
- `apps/api-gateway/src/routes/orgSettings.ts` - accept new fields
- `apps/api-gateway/src/services/authService.ts` - save terms, seed accounts
- `apps/webapp/src/pages/trust/TrustAccountsPage.tsx` - creation form
- `apps/webapp/src/pages/payto/PayToPage.tsx` - RBAC enforcement
