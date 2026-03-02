// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Detail Modal
 *
 * Shows detailed information about a chart of accounts entry.
 *
 * @module @clearcompliance/webapp
 */

import { useRef } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

interface Account {
  id: string;
  code: string;
  name: string;
  accountType: string;
  isDesignatedTaxAccount: boolean;
  createdAt?: string;
}

interface AccountDetailModalProps {
  account: Account;
  onClose: () => void;
}

const typeVariant: Record<string, 'default' | 'success' | 'warning' | 'secondary'> = {
  REVENUE: 'success',
  EXPENSE: 'warning',
  ASSET: 'default',
  LIABILITY: 'secondary',
  TAX_PAYGW: 'default',
  TAX_GST: 'default',
};

const accountTypeLabels: Record<string, string> = {
  REVENUE: 'Revenue',
  EXPENSE: 'Expense',
  ASSET: 'Asset',
  LIABILITY: 'Liability',
  TAX_PAYGW: 'Tax - PAYGW Withholding',
  TAX_GST: 'Tax - GST',
};

const ATO_LINKS: Record<string, { url: string; title: string }> = {
  TAX_PAYGW: {
    url: 'https://www.ato.gov.au/businesses-and-organisations/hiring-and-paying-your-workers/payg-withholding',
    title: 'PAYG Withholding - ATO Guidance',
  },
  TAX_GST: {
    url: 'https://www.ato.gov.au/businesses-and-organisations/gst-excise-and-indirect-taxes/gst',
    title: 'GST - ATO Guidance',
  },
  REVENUE: {
    url: 'https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/assessable-income',
    title: 'Business Income - ATO Guidance',
  },
  EXPENSE: {
    url: 'https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/income-and-deductions-for-business/deductions',
    title: 'Business Deductions - ATO Guidance',
  },
};

export function AccountDetailModal({ account, onClose }: AccountDetailModalProps) {
  const atoLink = ATO_LINKS[account.accountType];
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true, onClose);

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-detail-modal-title"
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative z-10 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto thin-scrollbar">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div className="flex-1">
              <CardTitle id="account-detail-modal-title" className="flex items-center gap-2">
                <span className="font-mono text-lg">{account.code}</span>
                <Badge variant={typeVariant[account.accountType] || 'default'}>
                  {accountTypeLabels[account.accountType] || account.accountType}
                </Badge>
                {account.isDesignatedTaxAccount && (
                  <Badge variant="success">Tax Holding Account</Badge>
                )}
              </CardTitle>
              <p className="text-muted-foreground mt-1">{account.name}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-md hover:bg-accent transition-colors"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Account Information */}
            <div>
              <h3 className="font-semibold mb-3">Account Information</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Account Code</span>
                  <p className="font-mono">{account.code}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Account Type</span>
                  <p>{accountTypeLabels[account.accountType] || account.accountType}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Account Name</span>
                  <p>{account.name}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Tax Designation</span>
                  <p>
                    {account.isDesignatedTaxAccount ? 'Tax Holding Account' : 'Standard Account'}
                  </p>
                </div>
              </div>
            </div>

            {/* ATO Educational Link */}
            {atoLink && (
              <div className="rounded-md bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 p-4">
                <div className="flex items-start gap-3">
                  <ExternalLink className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-blue-900 dark:text-blue-100 mb-1">
                      ATO Guidance
                    </h4>
                    <p className="text-sm text-blue-800 dark:text-blue-200 mb-2">
                      Learn more about{' '}
                      {accountTypeLabels[account.accountType]?.toLowerCase() ||
                        account.accountType.toLowerCase()}{' '}
                      requirements and compliance obligations from the Australian Taxation Office.
                    </p>
                    <a
                      href={atoLink.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                    >
                      {atoLink.title}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Tax Account Warning */}
            {account.isDesignatedTaxAccount && (
              <div className="rounded-md bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 p-4">
                <h4 className="font-semibold text-amber-900 dark:text-amber-100 mb-1">
                  ⚠️ ATO Tax Holding Account
                </h4>
                <p className="text-sm text-amber-800 dark:text-amber-200">
                  This account holds funds designated for ATO tax obligations. Funds in tax holding
                  accounts must be remitted to the ATO by the due date. Failure to properly
                  segregate and remit tax funds may result in penalties and interest charges from
                  the ATO.
                </p>
                <a
                  href="https://www.ato.gov.au/businesses-and-organisations/starting-registering-or-closing-a-business/starting-your-own-business/business-structures-key-tax-obligations"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-amber-600 dark:text-amber-400 hover:underline inline-flex items-center gap-1 mt-2"
                >
                  View ATO payment obligations
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {/* Transaction History Placeholder */}
            <div>
              <h3 className="font-semibold mb-3">Transaction History</h3>
              <p className="text-sm text-muted-foreground">
                To view ledger entries for this account, navigate to the{' '}
                <a href="/periods" className="text-primary hover:underline">
                  Periods
                </a>{' '}
                page and select a specific period to see all transactions.
              </p>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
