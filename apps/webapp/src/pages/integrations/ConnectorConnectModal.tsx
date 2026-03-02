// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Connector Connect Modal
 *
 * Shows auth-method-appropriate input fields for each connector type.
 * Supports OAuth2, API Key, Machine Credential, and custom manual connectors.
 */

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import type { ConnectorInfo } from '@/api/client';

interface ConnectorConnectModalProps {
  connector: ConnectorInfo | null;
  isCustom?: boolean;
  onConnect: (connector: ConnectorInfo, credentials?: Record<string, string>) => void;
  onClose: () => void;
  isPending: boolean;
}

/**
 * Returns provider-specific setup guidance for the connect modal.
 */
function getConnectorHelpText(connector: ConnectorInfo): string {
  switch (connector.type) {
    // Accounting — OAuth2
    case 'xero':
      return 'You\u2019ll be redirected to Xero to authorise read/write access. If you have your own Xero app, enter its credentials below \u2014 otherwise the platform defaults will be used.';
    case 'myob':
      return 'You\u2019ll be redirected to MYOB to authorise access. Requires an MYOB AccountRight Live or Essentials subscription with API access enabled.';
    case 'quickbooks':
      return 'You\u2019ll be redirected to QuickBooks Online to authorise access. Ensure your QBO company file has the Chart of Accounts feature enabled.';
    case 'square':
      return 'You\u2019ll be redirected to Square to authorise POS sales data access. Sales transactions will be imported for GST reconciliation.';
    case 'lightspeed':
      return 'You\u2019ll be redirected to Lightspeed to authorise POS sales data access. Requires a Lightspeed Retail or Restaurant subscription with API access.';

    // Accounting — API Key
    case 'reckon':
      return 'Generate an API key from your Reckon Developer Portal (developer.reckon.com). The key provides access to your Reckon One or Hosted ledger data.';

    // Banks — API Key (via Basiq)
    case 'bank-anz':
    case 'bank-cba':
    case 'bank-westpac':
    case 'bank-nab':
      return 'Connects via Basiq Open Banking. Enter your Basiq API key \u2014 bank account consent is handled through the Basiq hosted consent UI. Generate a key at dashboard.basiq.io.';
    case 'basiq':
      return 'Basiq is an Open Banking data aggregator covering 170+ Australian financial institutions. Generate an API key at dashboard.basiq.io to enable bank feed ingestion.';

    // Payroll — OAuth2
    case 'employment-hero':
      return 'You\u2019ll be redirected to Employment Hero to authorise access. Payroll and leave data will be imported for withholding and super tracking.';

    // Payroll — API Key
    case 'keypay':
      return 'Find your API key under My Account \u2192 API Keys in your KeyPay dashboard (keypay.com.au). Pay run data will be imported for PAYGW and superannuation reconciliation.';

    // ATO — Machine Credential
    case 'ato-stp':
      return 'Requires an ATO-issued machine credential (M2M certificate) from the ATO Software Developer Centre. Upload the X.509 certificate and private key issued for your registered DSP.';
    case 'ato-bas':
      return 'Requires an ATO-issued machine credential for BAS lodgment. Contact the ATO Developer Portal (softwaredevelopers.ato.gov.au) for certificate provisioning.';

    // Payments — API Key
    case 'PAYTO':
    case 'payto':
      return 'Enter your payment aggregator API key (Monoova, Zepto, or Assembly Payments). In test mode, payments settle immediately without real NPP processing.';

    default:
      return '';
  }
}

export function ConnectorConnectModal({
  connector,
  isCustom,
  onConnect,
  onClose,
  isPending,
}: ConnectorConnectModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [certificate, setCertificate] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState('');
  const [customCategory, setCustomCategory] =
    useState<ConnectorInfo['category']>('ACCOUNTING_SOFTWARE');
  const [customAuthMethod, setCustomAuthMethod] = useState<ConnectorInfo['authMethod']>('API_KEY');
  const [customApiUrl, setCustomApiUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customWebhookUrl, setCustomWebhookUrl] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, !!(connector || isCustom), onClose);

  if (!connector && !isCustom) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isCustom) {
      if (!customName.trim()) {
        setError('Please enter a name for this connector.');
        return;
      }
      if (customApiUrl && !/^https?:\/\/.+/.test(customApiUrl)) {
        setError('API Base URL must be a valid URL starting with http:// or https://.');
        return;
      }
      if (customWebhookUrl && !/^https?:\/\/.+/.test(customWebhookUrl)) {
        setError('Webhook URL must be a valid URL starting with http:// or https://.');
        return;
      }
      const customConnector: ConnectorInfo = {
        type: customType || `custom-${Date.now()}`,
        name: customName,
        description: `Custom connector: ${customName}`,
        version: '1.0.0',
        category: customCategory,
        authMethod: customAuthMethod,
        capabilities: {
          canFetchTransactions: true,
          canPushEntries: false,
          canReceiveWebhooks: !!customWebhookUrl,
          canFetchAccounts: false,
          canFetchContacts: false,
          supportsRealTimeSync: false,
        },
      };
      const credentials: Record<string, string> = { apiUrl: customApiUrl };
      if (customAuthMethod === 'API_KEY') {
        credentials.apiKey = customApiKey;
      } else if (customAuthMethod === 'OAUTH2') {
        credentials.clientId = clientId;
        credentials.clientSecret = clientSecret;
      } else if (customAuthMethod === 'MACHINE_CREDENTIAL') {
        credentials.certificate = certificate;
        credentials.privateKey = privateKey;
      }
      if (customWebhookUrl) credentials.webhookUrl = customWebhookUrl;
      onConnect(customConnector, credentials);
      return;
    }

    if (!connector) return;

    if (connector.authMethod === 'API_KEY' && !apiKey.trim()) {
      setError(
        `Please enter your ${connector.name} API key. You can find it in your ${connector.name} account settings.`,
      );
      return;
    }
    if (connector.authMethod === 'MACHINE_CREDENTIAL') {
      if (!certificate.trim()) {
        setError('Please provide the X.509 certificate in PEM format.');
        return;
      }
      if (!privateKey.trim()) {
        setError('Please provide the private key in PEM format.');
        return;
      }
    }

    if (connector.authMethod === 'OAUTH2') {
      onConnect(connector, { clientId, clientSecret });
    } else if (connector.authMethod === 'API_KEY') {
      onConnect(connector, { apiKey });
    } else if (connector.authMethod === 'MACHINE_CREDENTIAL') {
      onConnect(connector, { certificate, privateKey });
    }
  };

  const authMethodLabel =
    connector?.authMethod === 'OAUTH2'
      ? 'OAuth 2.0'
      : connector?.authMethod === 'API_KEY'
        ? 'API Key'
        : connector?.authMethod === 'MACHINE_CREDENTIAL'
          ? 'Machine Credential'
          : 'Custom';

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connector-connect-modal-title"
    >
      <Card className="max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {connector?.logoUrl && (
                <img
                  src={connector.logoUrl}
                  alt={`${connector.name} logo`}
                  className="h-10 w-10 rounded-md object-contain shrink-0"
                />
              )}
              <CardTitle id="connector-connect-modal-title" className="text-lg">
                {isCustom ? 'Add Custom Connector' : `Connect ${connector?.name}`}
              </CardTitle>
            </div>
            <button
              onClick={onClose}
              className="text-muted-foreground hover:text-foreground text-xl leading-none"
              aria-label="Close"
            >
              &times;
            </button>
          </div>
          {connector && (
            <div className="flex gap-2 mt-2">
              <Badge variant="outline">{authMethodLabel}</Badge>
              <Badge variant="secondary">{connector.version}</Badge>
            </div>
          )}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                role="alert"
              >
                {error}
              </div>
            )}
            {/* Custom connector fields */}
            {isCustom && (
              <>
                <p className="text-sm text-muted-foreground">
                  Add a connector not in the standard list. Provide the connection details below.
                </p>
                <div>
                  <label className="block text-sm font-medium mb-1">Connector Name</label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="My Custom System"
                    required
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">System Type</label>
                  <input
                    type="text"
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    placeholder="e.g. erp, crm, custom-accounting"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Category</label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ConnectorInfo['category'])}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="ACCOUNTING_SOFTWARE">Accounting Software</option>
                    <option value="BANK_FEED">Bank Feed</option>
                    <option value="PAYROLL_SYSTEM">Payroll System</option>
                    <option value="ATO_PORTAL">ATO Service</option>
                    <option value="PAYMENT_GATEWAY">Payment Gateway</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Authentication Method</label>
                  <select
                    value={customAuthMethod}
                    onChange={(e) =>
                      setCustomAuthMethod(e.target.value as ConnectorInfo['authMethod'])
                    }
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    <option value="API_KEY">API Key</option>
                    <option value="OAUTH2">OAuth 2.0</option>
                    <option value="MACHINE_CREDENTIAL">Machine Credential (X.509)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">API Base URL</label>
                  <input
                    type="url"
                    value={customApiUrl}
                    onChange={(e) => setCustomApiUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                </div>

                {/* Auth-specific credential fields */}
                {customAuthMethod === 'API_KEY' && (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      API Key{' '}
                      <span className="text-muted-foreground font-normal">
                        (can be added later)
                      </span>
                    </label>
                    <input
                      type="password"
                      value={customApiKey}
                      onChange={(e) => setCustomApiKey(e.target.value)}
                      placeholder="Enter API key or token"
                      className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                    />
                  </div>
                )}
                {customAuthMethod === 'OAUTH2' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-1">Client ID</label>
                      <input
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        placeholder="OAuth client ID"
                        className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">Client Secret</label>
                      <input
                        type="password"
                        value={clientSecret}
                        onChange={(e) => setClientSecret(e.target.value)}
                        placeholder="OAuth client secret"
                        className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                      />
                    </div>
                  </>
                )}
                {customAuthMethod === 'MACHINE_CREDENTIAL' && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Certificate (PEM){' '}
                        <span className="text-muted-foreground font-normal">
                          (can be added later)
                        </span>
                      </label>
                      <textarea
                        value={certificate}
                        onChange={(e) => setCertificate(e.target.value)}
                        placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                        rows={4}
                        className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Private Key (PEM){' '}
                        <span className="text-muted-foreground font-normal">
                          (can be added later)
                        </span>
                      </label>
                      <textarea
                        value={privateKey}
                        onChange={(e) => setPrivateKey(e.target.value)}
                        placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                        rows={4}
                        className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Webhook URL{' '}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="url"
                    value={customWebhookUrl}
                    onChange={(e) => setCustomWebhookUrl(e.target.value)}
                    placeholder="https://your-domain.com/webhooks/connector"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    If the external system can push events, provide the webhook endpoint.
                  </p>
                </div>
              </>
            )}

            {/* OAuth2 fields */}
            {!isCustom && connector?.authMethod === 'OAUTH2' && (
              <>
                <p className="text-sm text-muted-foreground">
                  {getConnectorHelpText(connector) ||
                    `${connector.name} uses OAuth 2.0. You\u2019ll be redirected to authorise access. Optionally provide your own app credentials, or use the defaults.`}
                </p>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Client ID <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="Your OAuth client ID"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Client Secret{' '}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <input
                    type="password"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder="Your OAuth client secret"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
              </>
            )}

            {/* API Key fields */}
            {!isCustom && connector?.authMethod === 'API_KEY' && (
              <>
                <p className="text-sm text-muted-foreground">
                  {getConnectorHelpText(connector) ||
                    `Enter your ${connector.name} API key to connect. You can find this in your ${connector.name} account settings.`}
                </p>
                <div>
                  <label className="block text-sm font-medium mb-1">API Key</label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={`Enter your ${connector.name} API key`}
                    required
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
              </>
            )}

            {/* Machine Credential fields */}
            {!isCustom && connector?.authMethod === 'MACHINE_CREDENTIAL' && (
              <>
                <p className="text-sm text-muted-foreground">
                  {getConnectorHelpText(connector) ||
                    `${connector.name} requires a machine credential (X.509 certificate). Upload your ATO-issued certificate and private key.`}
                </p>
                <div>
                  <label className="block text-sm font-medium mb-1">Certificate (PEM)</label>
                  <textarea
                    value={certificate}
                    onChange={(e) => setCertificate(e.target.value)}
                    placeholder="-----BEGIN CERTIFICATE-----&#10;...&#10;-----END CERTIFICATE-----"
                    required
                    rows={4}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">Private Key (PEM)</label>
                  <textarea
                    value={privateKey}
                    onChange={(e) => setPrivateKey(e.target.value)}
                    placeholder="-----BEGIN PRIVATE KEY-----&#10;...&#10;-----END PRIVATE KEY-----"
                    required
                    rows={4}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} loading={isPending}>
                {(!isCustom && connector?.authMethod === 'OAUTH2') ||
                (isCustom && customAuthMethod === 'OAUTH2')
                  ? 'Connect & Authorise'
                  : 'Connect'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
