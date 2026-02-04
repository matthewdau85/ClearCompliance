# ClearCompliance User Guide

**Document Version:** 1.0
**Last Updated:** 2026-02-03

---

## Introduction

ClearCompliance APGMS (Automated Payroll & GST Management System) is a compliance-focused application for managing tax obligations, tracking allocations, and generating auditable evidence packs.

This guide covers the web application features and workflows.

---

## Getting Started

### Accessing the Application

1. Open your web browser
2. Navigate to the application URL (e.g., `https://app.clearcompliance.example.com`)
3. The Dashboard will load automatically

### Navigation

The main navigation bar provides access to all areas of the application:

| Menu Item | Description |
|-----------|-------------|
| **Dashboard** | Overview of periods, tax holdings, and alerts |
| **Periods** | Manage accounting periods |
| **Ledger** | View and filter ledger entries |
| **Evidence** | Generate compliance evidence packs |

---

## Dashboard

The Dashboard provides a high-level overview of your compliance status.

### Stats Cards

- **Open Periods**: Number of periods available for editing
- **Locked Periods**: Number of finalized periods
- **Tax Holdings**: Total amount in designated tax accounts
- **Alerts**: Any issues requiring attention

### Recent Periods

Shows the 5 most recent periods with their status. Click any period to view details.

### Quick Actions

- **View Periods**: Navigate to the full periods list
- **View Ledger**: Navigate to ledger entries
- **View Evidence**: Navigate to evidence generation

---

## Periods

Periods represent accounting time frames (typically quarterly) for tracking tax obligations.

### Period List

The Periods page displays all periods with:

| Column | Description |
|--------|-------------|
| Type | QUARTERLY or MONTHLY |
| Start Date | Period start date |
| End Date | Period end date |
| Status | OPEN or LOCKED |
| Version | Period version number |
| Actions | View details link |

### Period Status

| Status | Description |
|--------|-------------|
| **OPEN** | Period can be edited, entries added |
| **LOCKED** | Period is finalized, no changes allowed |

### Period Detail

Click any period to view its detail page, which includes:

#### Period Information
- Period type and date range
- Current status and version
- Lock/reopen actions

#### Reconciliation Status

Shows the comparison between expected tax obligations and actual allocations:

- **Expected**: Calculated tax obligations based on source entries
- **Actual**: Current amounts in tax holding accounts
- **Variance**: Difference between expected and actual

Status indicators:
- **BALANCED**: Allocations match expectations
- **UNBALANCED**: Variances exceed threshold

#### Variance Breakdown

Detailed table showing variances by tax type:

| Tax Type | Account | Expected | Actual | Variance | Status |
|----------|---------|----------|--------|----------|--------|
| PAYGW | TAX-PAYGW | $5,000.00 | $5,000.00 | $0.00 | MATCHED |
| GST | TAX-GST | $2,000.00 | $1,800.00 | -$200.00 | UNDER |

Variance status:
- **MATCHED**: Actual equals expected
- **OVER**: Actual exceeds expected (usually acceptable)
- **UNDER**: Actual is less than expected (may block locking)

#### Allocation Recommendations

When there's a gap between expected and actual allocations, the system provides recommendations:

| Tax Type | Target Account | Expected | Allocated | Recommended |
|----------|---------------|----------|-----------|-------------|
| GST | TAX-GST | $2,000.00 | $1,800.00 | $200.00 |

### Locking a Period

To lock a period:

1. Navigate to the period detail page
2. Review the reconciliation status
3. If BALANCED, click **Lock Period**
4. If UNBALANCED, either:
   - Make additional allocations to close the gap
   - Click **Force Lock** (not recommended)

**Important**: Locking a period is a significant action. Once locked:
- No new entries can be added
- The period becomes part of the audit trail
- Evidence packs can be generated

### Reopening a Period

To reopen a locked period:

1. Navigate to the period detail page
2. Click **Reopen Period**
3. Enter a reason for reopening (required)
4. Click **Confirm Reopen**

**Note**: Reopening increments the period version number for audit tracking.

---

## Ledger

The Ledger page displays all financial entries across your accounts.

### Selecting a Period

1. Click a period button at the top to filter entries
2. The page will show entries for that period only

### Summary Cards

When a period is selected, summary cards display:

- **Total Debits**: Sum of positive entries
- **Total Credits**: Sum of negative entries
- **Net**: Debits minus credits
- **Entry Count**: Number of entries shown

### Filtering by Entry Type

Click the entry type buttons to filter:

- **All Types**: Show all entries
- **PAYROLL_GROSS**: Gross payroll amounts
- **PAYGW_WITHHELD**: Tax withholding amounts
- **GST_COLLECTED**: GST from sales
- **BAS_PAYMENT**: Payments to ATO
- Others as applicable

### Sorting

Click column headers to sort entries:

| Column | Click to Sort By |
|--------|-----------------|
| Date | Entry date (newest/oldest) |
| Type | Entry type alphabetically |
| Account | Account code alphabetically |
| Amount | Entry amount (highest/lowest) |

Click the same column again to reverse sort direction.

### Entry Types

| Type | Description | Color |
|------|-------------|-------|
| FUNDING_ALLOCATED | Funds allocated to accounts | Gray |
| PAYROLL_GROSS | Gross payroll expense | Yellow |
| PAYGW_WITHHELD | PAYG withholding tax | Green |
| GST_COLLECTED | GST collected from sales | Green |
| GST_PAID | GST paid on purchases | Red |
| BAS_PAYMENT | Payment to ATO | Red |
| ADJUSTMENT | Manual adjustment | Gray |
| REVERSAL | Entry reversal | Red |

---

## Evidence

Generate cryptographically signed evidence packs for compliance and audit purposes.

### What is an Evidence Pack?

An evidence pack is a tamper-evident bundle containing:

- Period snapshot (hash of all entries)
- Ledger entries for the period
- Audit trail of all actions
- Cryptographic signatures

### Generating Evidence

1. Navigate to the Evidence page
2. Select a **locked period** (only locked periods can generate evidence)
3. Click **Generate Evidence Pack**
4. Wait for generation to complete

### Evidence Pack Details

After generation, the pack displays:

#### Manifest Summary
- **Period Type**: QUARTERLY or MONTHLY
- **Entry Count**: Number of entries in the period
- **Snapshot Hash**: SHA-256 hash of period data
- **Chain Hash**: Hash chain for integrity verification

#### Verification Status
- **Hash Chain Verified**: Chain integrity is intact
- **Snapshot Verified**: Period data matches recorded hash

### Downloading Evidence

Click **Download Evidence Pack** to save the pack as a JSON file.

The downloaded file contains:
- Complete manifest
- All entries
- Verification data
- Timestamps

**Keep evidence packs secure** - they are required for regulatory compliance and audits.

---

## Tax Calculations

The system automatically calculates tax obligations based on your entries.

### PAYGW (Pay As You Go Withholding)

Calculated from gross payroll entries using ATO tax tables:
- Based on employee pay period (weekly/fortnightly/monthly)
- Considers tax-free threshold claims
- Uses bracket-based calculation

### GST (Goods and Services Tax)

Calculated from sales and purchases:
- Standard rate: 10%
- Supports GST-inclusive and GST-exclusive amounts
- Handles exemptions

### Super (Superannuation Guarantee)

Calculated from ordinary time earnings:
- Current rate: 11.5% (2024-25)
- Applies maximum contribution base cap

---

## Best Practices

### Daily Operations

1. Review dashboard for any alerts
2. Verify recent entries are correctly categorized
3. Check tax account balances

### End of Period

1. Review all entries for the period
2. Check reconciliation status
3. Address any UNDER allocations
4. Lock the period
5. Generate evidence pack

### Record Keeping

1. Download and store evidence packs securely
2. Keep copies in multiple locations
3. Retain for minimum 7 years (ATO requirement)

---

## Troubleshooting

### Period Won't Lock

**Cause**: Under-allocated tax accounts

**Solution**:
1. Check the variance breakdown
2. Identify UNDER-allocated tax types
3. Create additional allocations
4. Retry locking

### Missing Entries

**Cause**: Entries in wrong period or not imported

**Solution**:
1. Check the correct period is selected
2. Verify entry dates match the period
3. Check entry type filter

### Evidence Generation Fails

**Cause**: Period not locked or system error

**Solution**:
1. Ensure period is LOCKED
2. Refresh the page
3. Try again
4. Contact support if issue persists

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `G` then `D` | Go to Dashboard |
| `G` then `P` | Go to Periods |
| `G` then `L` | Go to Ledger |
| `G` then `E` | Go to Evidence |

---

## Getting Help

### In-App Help

Look for the **?** icon in the navigation bar for contextual help.

### Support

For technical support:
- Email: support@clearcompliance.example.com
- Documentation: docs.clearcompliance.example.com

### Feedback

We welcome feedback to improve the application:
- Use the feedback form in the app
- Email: feedback@clearcompliance.example.com
