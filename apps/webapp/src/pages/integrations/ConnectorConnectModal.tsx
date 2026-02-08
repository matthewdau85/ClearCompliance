/**
 * Connector Connect Modal
 *
 * Shows auth-method-appropriate input fields for each connector type.
 * Supports OAuth2, API Key, Machine Credential, and custom manual connectors.
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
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
  const [customApiUrl, setCustomApiUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [error, setError] = useState('');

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
      const customConnector: ConnectorInfo = {
        type: customType || `custom-${Date.now()}`,
        name: customName,
        description: `Custom connector: ${customName}`,
        version: '1.0.0',
        category: 'ACCOUNTING_SOFTWARE',
        authMethod: 'API_KEY',
        capabilities: {
          canFetchTransactions: true,
          canPushEntries: false,
          canReceiveWebhooks: false,
          canFetchAccounts: false,
          canFetchContacts: false,
          supportsRealTimeSync: false,
        },
      };
      onConnect(customConnector, {
        apiKey: customApiKey,
        apiUrl: customApiUrl,
      });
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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">
              {isCustom ? 'Add Custom Connector' : `Connect ${connector?.name}`}
            </CardTitle>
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
                  <label className="block text-sm font-medium mb-1">API Base URL</label>
                  <input
                    type="url"
                    value={customApiUrl}
                    onChange={(e) => setCustomApiUrl(e.target.value)}
                    placeholder="https://api.example.com/v1"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">API Key</label>
                  <input
                    type="password"
                    value={customApiKey}
                    onChange={(e) => setCustomApiKey(e.target.value)}
                    placeholder="Enter API key or token"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                  />
                </div>
              </>
            )}

            {/* OAuth2 fields */}
            {!isCustom && connector?.authMethod === 'OAUTH2' && (
              <>
                <p className="text-sm text-muted-foreground">
                  {connector.name} uses OAuth 2.0. You&apos;ll be redirected to authorise access.
                  Optionally provide your own app credentials, or use the defaults.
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
                  Enter your {connector.name} API key to connect. You can find this in your{' '}
                  {connector.name} account settings.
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
                  {connector.name} requires a machine credential (X.509 certificate). Upload your
                  ATO-issued certificate and private key.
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
                {!isCustom && connector?.authMethod === 'OAUTH2'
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
