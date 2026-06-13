// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI Cross-Border Data Consent Banner
 *
 * Gates AI features behind APP 8 cross-border disclosure consent.
 * Shown when organisation has not yet consented to AI data processing.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Globe, ShieldCheck, AlertTriangle } from 'lucide-react';

// MC-1 fix: the previous wording falsely described the data as "de-identified".
// State plainly that identified financial information is sent offshore.
const CROSS_BORDER_NOTICE =
  'This feature sends your business’s financial information — including account balances, ' +
  'BAS/period figures and ledger context, plus any text you type — to an AI service hosted ' +
  'outside Australia (Anthropic, USA). This is identified information, not de-identified. ' +
  'By using AI features, you consent to this cross-border disclosure in accordance with ' +
  'Australian Privacy Principle 8.';

interface AiConsentBannerProps {
  onConsent: () => Promise<void>;
  isSubmitting?: boolean;
}

export function AiConsentBanner({ onConsent, isSubmitting }: AiConsentBannerProps) {
  const [accepted, setAccepted] = useState(false);
  const [declined, setDeclined] = useState(false);

  if (declined) {
    return (
      <Card className="shadow-sm">
        <CardContent className="py-12 text-center space-y-4">
          <div className="inline-flex p-3 rounded-full bg-gray-100 dark:bg-gray-800">
            <ShieldCheck className="h-8 w-8 text-gray-500" />
          </div>
          <h3 className="text-lg font-medium">AI Features Disabled</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            AI features require consent to cross-border data processing under Australian Privacy
            Principle 8. You can enable them anytime by returning to this page.
          </p>
          <Button variant="outline" onClick={() => setDeclined(false)}>
            Review Consent
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-sm border-blue-200 dark:border-blue-800">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500">
            <Globe className="h-5 w-5 text-white" />
          </div>
          <CardTitle className="text-lg">AI Data Processing Consent Required</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 dark:border-amber-800 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-2">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-200">
                Cross-Border Disclosure Notice (APP 8)
              </p>
              <p className="text-sm text-amber-800 dark:text-amber-300">{CROSS_BORDER_NOTICE}</p>
            </div>
          </div>
        </div>

        <div className="space-y-3 text-sm text-muted-foreground">
          <p>
            <strong>What data is sent:</strong> Your identified business’s financial information —
            account balances, BAS/period figures, ledger context — and any text you type. This is
            not de-identified. The product does not include Tax File Numbers in what it sends, but
            anything you type yourself is transmitted, so do not enter TFNs or other sensitive
            identifiers.
          </p>
          <p>
            <strong>Processing location:</strong> Anthropic (Claude API), hosted in the United
            States. Data is encrypted in transit (TLS 1.3).
          </p>
          <p>
            <strong>Features requiring consent:</strong> Compliance Chatbot, AI-Powered Search, and
            Smart Categorization. Anomaly Detection and BAS Forecasting run locally and do not
            require consent.
          </p>
        </div>

        <div className="rounded-lg bg-muted/50 p-4">
          <div className="flex items-start gap-3">
            <input
              id="aiConsent"
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border"
              aria-describedby="aiConsentDesc"
            />
            <label htmlFor="aiConsent" className="text-sm" id="aiConsentDesc">
              I understand that AI features process data outside Australia via Anthropic (USA) and I
              consent to this cross-border disclosure under Australian Privacy Principle 8.
            </label>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            onClick={onConsent}
            disabled={!accepted || isSubmitting}
            loading={isSubmitting}
            className="min-w-[140px]"
          >
            <ShieldCheck className="h-4 w-4 mr-2" />
            Accept & Enable AI
          </Button>
          <Button variant="outline" onClick={() => setDeclined(true)}>
            Decline
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
