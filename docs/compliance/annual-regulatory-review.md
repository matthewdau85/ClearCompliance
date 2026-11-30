# Annual Regulatory Review Calendar

> **Last reviewed:** 30 November 2026 | **Status:** Draft calendar — each item and source requires current verification

**GitHub Issue:** #61
**Owner:** To be appointed
**Review Frequency:** Proposed annual cycle (subject to appointment of accountable owner and current-source validation)

---

## Review Calendar

| Month | Review Area | Key Changes to Check | Source |
|-------|-----------|---------------------|--------|
| **July** | PAYGW tax tables | NAT 1004 Schedule 1 coefficient updates | [ATO Tax Rates](https://www.ato.gov.au/tax-rates-and-codes/schedule-1-statement-of-formulas-for-calculating-amounts-to-be-withheld) |
| **July** | Super Guarantee rate | SG percentage changes (currently 12%) | [ATO SG Rate](https://www.ato.gov.au/tax-rates-and-codes/super-guarantee-percentage) |
| **July** | Medicare Levy | Rate and threshold changes | ATO Medicare Levy page |
| **July** | FBT rate | Benchmark interest rate, gross-up rates | ATO FBT page |
| **July** | PAYG Instalments | Rate changes, threshold updates | ATO PAYGI page |
| **October** | BAS lodgment dates | Quarterly deadline changes | [ATO BAS Dates](https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas/bas-lodgment-and-payment-dates) |
| **January** | STP reporting | Phase 2 requirements, new reporting codes | ATO STP page |
| **January** | DSP requirements | Software developer portal changes | [ATO DSP](https://softwaredevelopers.ato.gov.au/) |
| **March** | Privacy Act changes | APP amendments, data breach notification updates | OAIC website |
| **Ongoing** | GST registration threshold | Currently $75,000 (non-profit $150,000) | ATO GST registration page |

---

## Review Checklist

### Tax Rate Updates
- [ ] Download latest NAT 1004 coefficients
- [ ] Compare with current `au-20XX` plugin values
- [ ] Create new plugin version if rates changed
- [ ] Update golden fixture tests
- [ ] Run full test suite to verify calculations
- [ ] Update `docs/compliance/calculation-methodology.md`

### Superannuation Guarantee
- [ ] Check SG rate for new financial year
- [ ] Update `superCalculator.ts` if rate changed
- [ ] Verify maximum contribution base
- [ ] Update plugin configs for all affected years

### BAS & STP
- [ ] Review BAS form changes (new fields, removed fields)
- [ ] Check STP Phase 2 reporting requirements
- [ ] Verify due date calculations
- [ ] Update ATO Monitor Service URLs if pages moved

### Compliance Framework
- [ ] Review Privacy Act amendments
- [ ] Check ATO DSP certification requirements
- [ ] Review ASIC requirements for financial software
- [ ] Update compliance documentation

---

## Completion Record

| Year | Reviewer | Date Completed | Changes Made | Plugin Updated |
|------|----------|---------------|--------------|----------------|
| 2026 | _________ | ____/____/____ | _____________ | au-2026: [ ] |
