# Tax Specification Plugin Contents

Each tax spec plugin is a self-contained bundle of **regulatory knowledge** for one Australian financial year. All data is SHA-256 checksummed for tamper-proof integrity verification.

## Data Categories Present in All 5 Specs

| Category | Law / ATO Source | What It Contains |
|----------|-----------------|-----------------|
| **PAYGW Coefficients** | NAT 1004 Schedule 1 | Scale 1 (no TFT) + Scale 2 (TFT claimed) coefficient tables. Formula: `y = ax - b` for weekly withholding. 7–9 brackets per scale. |
| **STSL Rates** | ATO Schedule 8 | Study/Training Support Loan component rates (TFT + no-TFT variants). 18–19 brackets from 0% to 10%. |
| **HELP/SFSS Repayment** | ATO annual thresholds | 18 annual income brackets with repayment rates (1%–10%). Rate applies to entire income, not just excess. |
| **GST Config** | GST Act 1999 | Standard rate (10%), exemption categories (8: health, education, childcare, financial, residential rent, fresh food, water, exports), registration threshold ($75,000). |
| **Super Guarantee** | SG Admin Act 1992 | Guarantee rate, max quarterly contribution base, effective date. |
| **FBT** | FBTAA 1986 | 47% rate, Type 1 gross-up (2.0802), Type 2 gross-up (1.8868). |
| **Statutory Dates** | Tax Admin Act 1953 | BAS quarterly due dates, Super quarterly due dates, PAYGW annual summary due date. |

## Key Rates Across Years

| Spec | Period | Super Rate | Max SG Base/Qtr | PAYGW Brackets | Statutory Dates |
|------|--------|-----------|-----------------|----------------|-----------------|
| **au-2021** | 1 Jul 2021 – 30 Jun 2022 | **10%** | $58,920 | Pre-Stage 3 | 9 dates |
| **au-2022** | 1 Jul 2022 – 30 Jun 2023 | **10.5%** | $60,220 | Pre-Stage 3 | 9 dates |
| **au-2023** | 1 Jul 2023 – 30 Jun 2024 | **11%** | $62,270 | Pre-Stage 3 | 9 dates |
| **au-2024** | 1 Jul 2024 – 30 Jun 2025 | **11.5%** | $65,070 | Post-Stage 3 | 9 dates |
| **au-2025** | 1 Jul 2025 – 30 Jun 2026 | **12%** | $62,500 | Post-Stage 3 | 13 dates |

## Additional Modules in au-2025 Only

The 2025–26 spec is the most comprehensive — it adds 3 extra modules not present in earlier specs:

| Module | What It Contains |
|--------|-----------------|
| **Medicare Levy** | 2% standard rate, 1% half rate, low-income threshold ($27,222), shade-in threshold ($34,027), shade-in rate (10c/$1), 3 surcharge tiers (1%/1.25%/1.5% for $93k/$108k/$144k+) |
| **PAYG Instalments** | 4% GDP uplift factor, voluntary entry threshold ($4,000), exit threshold ($2,000) |
| **STSL Marginal Coefficients** | New `y = ax - b` marginal formula (replaced flat-rate from Sep 2025). 4 brackets per variant (TFT/no-TFT). Legacy flat rates also preserved for backward compatibility. |

## Stage 3 Tax Cuts Impact (au-2023 → au-2024)

The PAYGW coefficient tables changed significantly between au-2023 and au-2024. The Stage 3 tax cuts restructured the income tax brackets, so `au-2024` and `au-2025` use different Scale 1/Scale 2 coefficients than `au-2021` through `au-2023`.

## Constants Unchanged Across All Specs

- **GST**: 10% rate, $75,000 threshold, same 8 exemptions
- **FBT**: 47% rate, Type 1 gross-up 2.0802, Type 2 gross-up 1.8868
- **PAYGW formula**: `y = ax - b` (only the coefficient values change between years)

## Plugin Source Files

| Spec | File |
|------|------|
| au-2021 | `packages/plugins/src/au-2021/index.ts` |
| au-2022 | `packages/plugins/src/au-2022/index.ts` |
| au-2023 | `packages/plugins/src/au-2023/index.ts` |
| au-2024 | `packages/plugins/src/au-2024/index.ts` |
| au-2025 | `packages/plugins/src/au-2025/index.ts` |
| Types | `packages/plugins/src/types.ts` |
| Loader | `packages/plugins/src/loader.ts` |

## Integrity Verification

Every plugin includes a `manifest.checksums` object containing SHA-256 hashes of each data section. The `PluginLoader` verifies these checksums at load time — if any hash mismatches, the plugin is rejected. This ensures deterministic, tamper-proof calculations.
