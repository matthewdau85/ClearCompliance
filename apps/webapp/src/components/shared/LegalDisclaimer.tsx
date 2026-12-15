// ClearCompliance project source. Legal IP owner and operating entity require confirmation.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Legal Disclaimer Component
 *
 * Global disclaimer and page-specific legal notices.
 * Protects the operator by clearly stating this software is not a substitute
 * for professional tax advice and that the user is responsible for verifying
 * accuracy of all data, payments, and dates.
 *
 * @module @clearcompliance/webapp
 */

import { Link } from 'react-router-dom';
import { Scale, ExternalLink } from 'lucide-react';

interface LegalDisclaimerProps {
  /** Compact single-line variant for footers/sidebars */
  compact?: boolean;
  className?: string;
}

/**
 * Full legal disclaimer shown on tax-sensitive pages (BAS, Tax Calculator,
 * Obligations, Allocations, Evidence, Ledger).
 */
export function LegalDisclaimer({ compact = false, className = '' }: LegalDisclaimerProps) {
  if (compact) {
    return (
      <p className={`text-[11px] text-muted-foreground leading-tight ${className}`}>
        ClearCompliance is a software product, not a substitute for advice from a registered tax
        agent or BAS agent. The operator's legal identity and registration status must be verified
        before any regulated service is offered. You are
        solely responsible for verifying the accuracy of all information. Always consult the{' '}
        <a
          href="https://www.ato.gov.au"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-foreground"
        >
          ATO
        </a>{' '}
        or a registered tax agent for guidance.{' '}
        <Link to="/legal" className="underline hover:text-foreground">
          View full disclaimer
        </Link>
        .
      </p>
    );
  }

  return (
    <div
      className={`rounded-lg border border-muted bg-muted/30 p-4 ${className}`}
      role="contentinfo"
      aria-label="Legal disclaimer"
    >
      <div className="flex items-start gap-3">
        <Scale className="h-4 w-4 flex-shrink-0 mt-0.5 text-muted-foreground" />
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>Important:</strong> ClearCompliance is a compliance record-keeping and
            calculation tool only. It is <strong>not a substitute</strong> for advice from the
            Australian Taxation Office (ATO) or a registered tax agent. All tax rates, thresholds,
            and due dates are sourced from published ATO schedules but may change without notice.
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            <strong>Your responsibility:</strong> You are solely responsible for verifying that all
            amounts, payment receipts, lodgment dates, and tax calculations presented by this
            software are accurate and complete before relying on them for any purpose. You must
            independently verify all information using official ATO resources and confirm that
            payments have been received by the ATO.
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            This software does not lodge BAS or STP documents with the ATO. SBR submission, credential,
            callback, queue and preview routes are disabled in the current build. You must lodge
            separately through ATO Online services or a registered tax/BAS agent. The software does
            not transfer funds or pay the ATO.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              ATO BAS Guide <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://www.ato.gov.au/businesses-and-organisations/hiring-and-paying-your-workers/payg-withholding"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              ATO PAYGW Guide <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://www.ato.gov.au/businesses-and-organisations/super-for-employers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              ATO Super for Employers <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/your-practice/digital-service-providers"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              ATO DSP Information <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Page-specific ATO educational banners.
 * Each returns an ATOBanner + LegalDisclaimer appropriate for the page context.
 */
/**
 * Build page context with dynamic rates from TaxSpecContext.
 * Pass rates as percentages (e.g. 10, 12, 47).
 */
export function getAtoPageContext(rates?: { gst?: number; super?: number }) {
  const gst = rates?.gst ?? 10;
  const sg = rates?.super ?? 12;
  return ATO_PAGE_CONTEXT_STATIC(gst, sg);
}

function ATO_PAGE_CONTEXT_STATIC(gstRate: number, superRate: number) {
  return {
    taxCalculator: {
      title: 'ATO Tax Calculation Reference',
      message: `Tax calculations use rates from ATO published schedules (NAT 1004 for PAYGW, current GST rate of ${gstRate}%, Super Guarantee rate of ${superRate}%). These rates are updated annually. Always verify calculations against official ATO tools before lodging.`,
      atoLink: {
        url: 'https://www.ato.gov.au/tax-rates-and-codes/tax-table-for-daily-and-casual-workers',
        text: 'ATO Tax Tables',
      },
    },
    bas: {
      title: 'BAS Lodgment Responsibility',
      message:
        'BAS amounts shown are calculated from your ledger entries. You must verify all fields (W1-W5, 1A, 1B, Label 9) are correct before lodging with the ATO. Failure to lodge on time incurs a penalty of one penalty unit for each 28-day period or part thereof (up to 5 periods). Late payment attracts the General Interest Charge (GIC), which compounds daily. If in doubt, consult a registered BAS agent or tax agent.',
      atoLink: {
        url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/business-activity-statements-bas',
        text: 'ATO BAS Information',
      },
    },
    obligations: {
      title: 'Lodgment Due Dates & Penalty Consequences',
      message:
        'Due dates shown follow the standard ATO lodgment program. If you use a registered tax agent or BAS agent, extended due dates may apply. Late payment attracts the General Interest Charge (GIC), which compounds daily on the unpaid amount. Administrative penalties may also apply. Super obligations not met on time trigger the Super Guarantee Charge (SGC): the shortfall amount plus 10% nominal interest plus a $20 administration fee per employee per quarter — and the SGC is not tax deductible.',
      atoLink: {
        url: 'https://www.ato.gov.au/tax-and-super-professionals/for-tax-professionals/prepare-and-lodge/bas-agent-lodgment-program',
        text: 'ATO Lodgment Program',
      },
    },
    allocations: {
      title: 'Tax Account Allocations',
      message:
        'Allocation amounts are estimates based on your recorded transactions. Actual tax payable is determined when you prepare your BAS or activity statement. Set aside at least the recommended amount to avoid shortfalls at lodgment time. Under-allocated super triggers the Super Guarantee Charge (SGC): the SG shortfall + 10% nominal interest + $20 admin fee per employee per quarter. The SGC is not tax deductible.',
      atoLink: {
        url: 'https://www.ato.gov.au/individuals-and-families/paying-the-ato',
        text: 'ATO Payment Options',
      },
    },
    evidence: {
      title: 'Record-Keeping Requirements',
      message:
        'The ATO requires businesses to keep records for 5 years from when you prepared or obtained them, or completed the transactions (whichever is later). Evidence packs generated by this system assist with record-keeping but do not replace your obligation to retain source documents.',
      atoLink: {
        url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business',
        text: 'ATO Record Keeping Guide',
      },
    },
    ledger: {
      title: 'Financial Record Accuracy',
      message:
        'Ledger entries form the basis of your tax calculations and BAS preparation. Ensure all entries are accurate and supported by source documents. Entries cannot be modified once posted — corrections are made via reversal entries to maintain a complete audit trail.',
      atoLink: {
        url: 'https://www.ato.gov.au/businesses-and-organisations/preparing-lodging-and-paying/record-keeping-for-business/overview-of-record-keeping-rules-for-business',
        text: 'ATO How to Keep Records',
      },
    },
    reconciliation: {
      title: 'Reconciliation Before Lodgment',
      message:
        'Reconcile your accounts before locking a period and preparing your BAS. Unresolved variances may indicate missing transactions, duplicate entries, or data entry errors that could lead to incorrect lodgment.',
      atoLink: {
        url: 'https://www.ato.gov.au/calculators-and-tools/gst-bas-worksheet',
        text: 'ATO GST Reconciliation Tool',
      },
    },
    superannuation: {
      title: 'Super Guarantee Obligations',
      message: `Employers must pay super for eligible employees at the current rate (${superRate}%) on ordinary time earnings up to the maximum contribution base. Super must be paid at least quarterly by the 28th of the month after the quarter ends. Late payment attracts the Super Guarantee Charge (SGC).`,
      atoLink: {
        url: 'https://www.ato.gov.au/businesses-and-organisations/super-for-employers/paying-super-contributions/how-much-super-to-pay',
        text: 'ATO Super Guarantee Rate',
      },
    },
    gst: {
      title: 'GST Registration and Reporting',
      message:
        'You must register for GST if your business has a GST turnover of $75,000 or more ($150,000 for non-profits). Once registered, you must lodge BAS and report GST collected and paid. The current GST rate is 10%.',
      atoLink: {
        url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst/registering-for-gst',
        text: 'ATO GST Registration',
      },
    },
    payto: {
      title: 'Payment Verification',
      message:
        'Always verify that payments initiated through this system have been received by the ATO. Payment processing times vary. Check your ATO account via the ATO Business Portal or myGov to confirm receipt before the due date.',
      atoLink: {
        url: 'https://www.ato.gov.au/individuals-and-families/paying-the-ato/how-to-pay',
        text: 'ATO How to Pay',
      },
    },
    trust: {
      title: 'Tax Trust Account Funding',
      message:
        'Trust accounts hold funds earmarked for tax obligations. Ensuring adequate trust account balances before payment due dates avoids the General Interest Charge (GIC) on any shortfall. GIC compounds daily on unpaid tax debts. Regularly review trust account balances against upcoming obligations.',
      atoLink: {
        url: 'https://www.ato.gov.au/individuals-and-families/paying-the-ato',
        text: 'ATO Paying the ATO',
      },
    },
  };
}

/** Static fallback for non-context usage */
export const ATO_PAGE_CONTEXT = getAtoPageContext();
