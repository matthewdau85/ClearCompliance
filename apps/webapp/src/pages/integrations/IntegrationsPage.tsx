// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Integrations Page
 *
 * Manage connector integrations for bank feeds, accounting software, and ATO.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge, IntegrationStatusBadge } from '@/components/ui/Badge';
import {
  useConnectors,
  useIntegrations,
  useCreateIntegration,
  useAuthorizeIntegration,
  useSyncIntegration,
  useDisconnectIntegration,
  useUpdateIntegration,
} from '@/api/hooks/useIntegrations';
import { useApiClient } from '@/api/context';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useToast, HelpPanel, DetailPanel, DetailRow } from '@/components/shared';
import type { ConnectorInfo, Integration } from '@/api/client';
import { formatDate } from '@/lib/utils';
import { AccountMappingModal } from './AccountMappingModal';
import { ConnectorConnectModal } from './ConnectorConnectModal';
import { useFocusTrap } from '@/hooks/useFocusTrap';

/**
 * Category labels for connector types
 */
const categoryLabels: Record<string, string> = {
  BANK_FEED: 'Bank Feeds',
  ACCOUNTING_SOFTWARE: 'Accounting Software',
  PAYROLL_SYSTEM: 'Payroll Systems',
  ATO_PORTAL: 'ATO Services',
  PAYMENT_GATEWAY: 'Payment Gateways',
  POS_SALES: 'Point of Sale',
};

/**
 * Category badge variant mapping
 */
const categoryVariants: Record<string, 'default' | 'secondary' | 'success' | 'warning'> = {
  BANK_FEED: 'default',
  ACCOUNTING_SOFTWARE: 'secondary',
  PAYROLL_SYSTEM: 'warning',
  ATO_PORTAL: 'success',
  PAYMENT_GATEWAY: 'default',
  POS_SALES: 'secondary',
};

export function IntegrationsPage() {
  const client = useApiClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { success: showSuccess, error: showError } = useToast();
  const [selectedConnector, setSelectedConnector] = useState<ConnectorInfo | null>(null);
  const [connectingConnector, setConnectingConnector] = useState<ConnectorInfo | null>(null);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [mappingIntegration, setMappingIntegration] = useState<Integration | null>(null);
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  // Edit mode state for detail panel
  const [isEditing, setIsEditing] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);

  const isReadOnly = useIsReadOnly();
  const {
    data: connectorsData,
    isLoading: loadingConnectors,
    isError: connectorsError,
    refetch: refetchConnectors,
  } = useConnectors(client);
  const {
    data: integrationsData,
    isLoading: loadingIntegrations,
    isError: integrationsError,
    refetch,
  } = useIntegrations(client);

  // Handle OAuth callback success/error from URL params
  useEffect(() => {
    const successParam = searchParams.get('success');
    const errorParam = searchParams.get('error');

    if (successParam === 'true') {
      showSuccess('Integration Connected', 'Your integration has been successfully connected.');
      // Clear the success param and refetch integrations
      setSearchParams({});
      refetch();
    } else if (errorParam) {
      showError('Connection Failed', decodeURIComponent(errorParam));
      // Clear the error param
      setSearchParams({});
    }
  }, [searchParams, setSearchParams, showSuccess, showError, refetch]);

  const createIntegration = useCreateIntegration(client);
  const authorizeIntegration = useAuthorizeIntegration(client);
  const syncIntegration = useSyncIntegration(client);
  const disconnectIntegration = useDisconnectIntegration(client);
  const updateIntegration = useUpdateIntegration(client);

  const connectors = connectorsData?.connectors || [];
  const integrations = integrationsData?.integrations || [];

  // Group connectors by display category (falls back to category)
  const connectorsByCategory = connectors.reduce(
    (acc, connector) => {
      const category = connector.displayCategory || connector.category;
      if (!acc[category]) {
        acc[category] = [];
      }
      acc[category].push(connector);
      return acc;
    },
    {} as Record<string, ConnectorInfo[]>,
  );

  // Find integration for a connector type
  const getIntegrationForConnector = (connectorType: string): Integration | undefined => {
    return integrations.find((i) => i.connectorType === connectorType);
  };

  // Open connect modal for a connector
  const handleConnectClick = (connector: ConnectorInfo) => {
    setConnectingConnector(connector);
  };

  // Handle connecting a new integration (with optional credentials from modal)
  const handleConnect = async (connector: ConnectorInfo, credentials?: Record<string, string>) => {
    try {
      // Create the integration with optional credentials
      const result = await createIntegration.mutateAsync({
        connectorType: connector.type,
        displayName: connector.name,
        settings: credentials,
      });

      // If OAuth, start authorization flow
      if (connector.authMethod === 'OAUTH2') {
        showSuccess('Redirecting', `Redirecting to ${connector.name} for authorisation...`);
        const authResult = await authorizeIntegration.mutateAsync({
          integrationId: result.integration.id,
          redirectUri: `${window.location.origin}/integrations/callback`,
        });

        if (authResult.authorizationUrl) {
          window.location.href = authResult.authorizationUrl;
          return;
        }
      }

      setConnectingConnector(null);
      setShowCustomModal(false);
      showSuccess(
        'Connection Successful',
        `${connector.name} has been connected and is ready to use.`,
      );
      refetch();
    } catch (error) {
      showError('Connect Failed', error instanceof Error ? error.message : 'Failed to connect');
    }
  };

  // Handle syncing an integration
  const handleSync = async (integration: Integration) => {
    setSyncingId(integration.id);
    try {
      await syncIntegration.mutateAsync({
        integrationId: integration.id,
      });
      showSuccess('Sync Complete', `${integration.displayName} has been synced successfully.`);
      refetch();
    } catch (error) {
      showError('Sync Failed', error instanceof Error ? error.message : 'Failed to sync');
    } finally {
      setSyncingId(null);
    }
  };

  // Handle disconnecting an integration
  const [showTransactions, setShowTransactions] = useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = useState<string | null>(null);

  const connectorDetailRef = useRef<HTMLDivElement>(null);
  const disconnectDialogRef = useRef<HTMLDivElement>(null);
  const transactionsDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(connectorDetailRef, !!selectedConnector, () => setSelectedConnector(null));
  useFocusTrap(disconnectDialogRef, !!disconnectTarget, () => setDisconnectTarget(null));
  useFocusTrap(transactionsDialogRef, !!showTransactions, () => setShowTransactions(null));

  const handleDisconnect = async (integration: Integration) => {
    setDisconnectTarget(integration.id);
  };

  const confirmDisconnect = async () => {
    if (!disconnectTarget) return;
    try {
      await disconnectIntegration.mutateAsync(disconnectTarget);
      setDisconnectTarget(null);
      showSuccess('Disconnected', 'Integration has been disconnected.');
      refetch();
    } catch (error) {
      showError(
        'Disconnect Failed',
        error instanceof Error ? error.message : 'Failed to disconnect',
      );
    }
  };

  // Tenant selection state for detail panel
  const [tenants, setTenants] = useState<
    Array<{ tenantId: string; tenantName: string; tenantType: string }>
  >([]);
  const [loadingTenants, setLoadingTenants] = useState(false);

  // Fetch tenants when viewing an integration detail
  useEffect(() => {
    if (
      selectedIntegration &&
      selectedIntegration.status === 'CONNECTED' &&
      selectedIntegration.connectorType.toLowerCase().includes('xero')
    ) {
      setLoadingTenants(true);
      client
        .getIntegrationTenants(selectedIntegration.id)
        .then((data) => setTenants(data.tenants))
        .catch(() => setTenants([]))
        .finally(() => setLoadingTenants(false));
    } else {
      setTenants([]);
    }
  }, [selectedIntegration, client]);

  const handleTenantChange = async (integrationId: string, tenantId: string) => {
    try {
      await client.selectIntegrationTenant(integrationId, tenantId);
      showSuccess('Tenant Updated', 'Organisation selection has been updated.');
      refetch();
    } catch {
      showError('Failed', 'Could not update tenant selection.');
    }
  };

  const handleEditClick = () => {
    if (selectedIntegration) {
      setEditDisplayName(selectedIntegration.displayName);
      setEditIsActive(selectedIntegration.isActive);
      setIsEditing(true);
    }
  };

  const handleEditCancel = () => {
    setIsEditing(false);
  };

  const handleEditSave = async () => {
    if (!selectedIntegration) return;
    try {
      const data: { displayName?: string; isActive?: boolean } = {};
      if (editDisplayName !== selectedIntegration.displayName) {
        data.displayName = editDisplayName;
      }
      if (editIsActive !== selectedIntegration.isActive) {
        data.isActive = editIsActive;
      }
      if (Object.keys(data).length === 0) {
        setIsEditing(false);
        return;
      }
      const result = await updateIntegration.mutateAsync({ id: selectedIntegration.id, data });
      setSelectedIntegration(result.integration);
      setIsEditing(false);
      showSuccess('Integration Updated', 'Integration settings have been saved.');
      refetch();
    } catch (error) {
      showError(
        'Update Failed',
        error instanceof Error ? error.message : 'Failed to update integration',
      );
    }
  };

  const isLoading = loadingConnectors || loadingIntegrations;
  const isError = connectorsError || integrationsError;

  const fromWorkflow = searchParams.get('from') === 'workflow';

  return (
    <div className="space-y-8">
      {fromWorkflow && (
        <Link
          to="/workflow"
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to BAS Workflow
        </Link>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Integrations</h1>
          <p className="text-muted-foreground">
            Connect your accounting software, bank feeds, and ATO services.
          </p>
        </div>
        <HelpPanel pageId="integrations" />
      </div>

      {/* Error State */}
      {isError && (
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center text-center">
              <AlertTriangle className="h-8 w-8 text-destructive mb-3" />
              <p className="text-destructive font-medium">Failed to load integrations</p>
              <p className="text-muted-foreground text-sm mt-1">
                Please check your connection and try again.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  if (connectorsError) refetchConnectors();
                  if (integrationsError) refetch();
                }}
              >
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Connected Integrations */}
      {!isError && integrations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Connected Integrations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {integrations.map((integration) => {
                const matchingConnector = connectors.find(
                  (c) => c.type === integration.connectorType,
                );
                return (
                  <div
                    key={integration.id}
                    className="rounded-lg border p-4 space-y-3 cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => setSelectedIntegration(integration)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3">
                        {matchingConnector?.logoUrl && (
                          <img
                            src={matchingConnector.logoUrl}
                            alt={`${integration.displayName} logo`}
                            className="h-10 w-10 rounded-md object-contain shrink-0"
                          />
                        )}
                        <div>
                          <h3 className="font-medium">{integration.displayName}</h3>
                          <p className="text-sm text-muted-foreground">
                            {integration.connectorType}
                          </p>
                        </div>
                      </div>
                      <span role="status">
                        <IntegrationStatusBadge status={integration.status} />
                      </span>
                    </div>

                    <div className="text-sm text-muted-foreground">
                      {integration.lastSyncAt ? (
                        <span>
                          Last synced: {new Date(integration.lastSyncAt).toLocaleDateString()}
                        </span>
                      ) : (
                        <span>Never synced</span>
                      )}
                      {integration.syncCount > 0 && (
                        <span className="ml-2">({integration.syncCount} syncs)</span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {integration.status === 'CONNECTED' && (
                        <>
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSync(integration);
                            }}
                            disabled={isReadOnly || syncingId === integration.id}
                          >
                            {syncingId === integration.id ? 'Syncing...' : 'Sync Now'}
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMappingIntegration(integration);
                            }}
                            disabled={isReadOnly}
                          >
                            Mappings
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowTransactions(integration.id);
                            }}
                          >
                            View Transactions
                          </Button>
                        </>
                      )}
                      {integration.status === 'PENDING_AUTHORIZATION' && (
                        <Button
                          size="sm"
                          disabled={isReadOnly}
                          onClick={(e) => {
                            e.stopPropagation();
                            const connector = connectors.find(
                              (c) => c.type === integration.connectorType,
                            );
                            if (connector) {
                              authorizeIntegration.mutate({
                                integrationId: integration.id,
                                redirectUri: `${window.location.origin}/integrations/callback`,
                              });
                            }
                          }}
                        >
                          Authorize
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDisconnect(integration);
                        }}
                        disabled={isReadOnly || disconnectIntegration.isPending}
                      >
                        Disconnect
                      </Button>
                    </div>

                    <p className="text-xs text-muted-foreground italic">
                      Click card to view settings
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Available Connectors */}
      {!isError && (
        <Card>
          <CardHeader>
            <CardTitle>Available Connectors</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground" role="status" aria-busy="true">
                Loading connectors...
              </p>
            ) : connectors.length === 0 ? (
              <p className="text-muted-foreground">No connectors available.</p>
            ) : (
              <div className="space-y-8">
                {Object.entries(connectorsByCategory).map(([category, categoryConnectors]) => (
                  <div key={category} className="space-y-4">
                    <h3 className="text-lg font-medium">{categoryLabels[category] || category}</h3>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {categoryConnectors.map((connector) => {
                        const existingIntegration = getIntegrationForConnector(connector.type);
                        const isConnected = existingIntegration?.status === 'CONNECTED';

                        return (
                          <div key={connector.type} className="rounded-lg border p-4 space-y-3">
                            <div className="flex items-start justify-between">
                              <div className="flex items-start gap-3">
                                {connector.logoUrl && (
                                  <img
                                    src={connector.logoUrl}
                                    alt={`${connector.name} logo`}
                                    className="h-10 w-10 rounded-md object-contain shrink-0"
                                  />
                                )}
                                <div>
                                  <h4 className="font-medium">{connector.name}</h4>
                                  <p className="text-sm text-muted-foreground">
                                    {connector.description}
                                  </p>
                                </div>
                              </div>
                              <Badge variant={categoryVariants[category] || 'default'}>
                                v{connector.version}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap gap-1">
                              {connector.capabilities.canFetchTransactions && (
                                <Badge variant="outline" className="text-xs">
                                  Transactions
                                </Badge>
                              )}
                              {connector.capabilities.canFetchAccounts && (
                                <Badge variant="outline" className="text-xs">
                                  Accounts
                                </Badge>
                              )}
                              {connector.capabilities.canPushEntries && (
                                <Badge variant="outline" className="text-xs">
                                  Push
                                </Badge>
                              )}
                              {connector.capabilities.supportsRealTimeSync && (
                                <Badge variant="outline" className="text-xs">
                                  Real-time
                                </Badge>
                              )}
                            </div>

                            <div className="flex gap-2">
                              {isConnected ? (
                                <Button size="sm" variant="secondary" disabled>
                                  Connected
                                </Button>
                              ) : existingIntegration ? (
                                <Button
                                  size="sm"
                                  onClick={() => handleConnectClick(connector)}
                                  disabled={isReadOnly || createIntegration.isPending}
                                >
                                  Resume Setup
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  onClick={() => handleConnectClick(connector)}
                                  disabled={isReadOnly || createIntegration.isPending}
                                >
                                  Connect
                                </Button>
                              )}
                              {connector.documentationUrl && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => window.open(connector.documentationUrl, '_blank')}
                                >
                                  Docs
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Custom Connector */}
      {!isError && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-medium">Custom Connector</h3>
                <p className="text-xs text-muted-foreground">
                  Connect to a system not listed above using a custom API integration.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowCustomModal(true)}
                disabled={isReadOnly}
              >
                Add Custom
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Connect Modal */}
      {(connectingConnector || showCustomModal) && (
        <ConnectorConnectModal
          connector={connectingConnector}
          isCustom={showCustomModal}
          onConnect={handleConnect}
          onClose={() => {
            setConnectingConnector(null);
            setShowCustomModal(false);
          }}
          isPending={createIntegration.isPending}
        />
      )}

      {/* Connector Details Modal */}
      {selectedConnector && (
        <div
          ref={connectorDetailRef}
          className="fixed inset-0 bg-black/50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedConnector.name} details`}
        >
          <Card className="max-w-lg w-full mx-4">
            <CardHeader>
              <CardTitle>{selectedConnector.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p>{selectedConnector.description}</p>
              <div className="flex gap-2">
                <Button onClick={() => setSelectedConnector(null)}>Close</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Account Mapping Modal */}
      {mappingIntegration && (
        <AccountMappingModal
          integration={mappingIntegration}
          onClose={() => setMappingIntegration(null)}
        />
      )}

      {/* Disconnect Confirmation */}
      {disconnectTarget && (
        <div
          ref={disconnectDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Disconnect Integration"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setDisconnectTarget(null)} />
          <Card className="relative z-10 max-w-sm w-full mx-4">
            <CardHeader>
              <CardTitle>Disconnect Integration?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will disconnect the integration. You can reconnect it later.
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setDisconnectTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={confirmDisconnect}
                  disabled={disconnectIntegration.isPending}
                  loading={disconnectIntegration.isPending}
                >
                  Disconnect
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Bank Feed Transactions Preview */}
      {showTransactions && (
        <div
          ref={transactionsDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Transaction Preview"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowTransactions(null)} />
          <Card className="relative z-10 max-w-2xl w-full mx-4 max-h-[80vh] overflow-auto">
            <CardHeader>
              <CardTitle>Sample Transactions (illustrative)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3 mb-4 text-sm text-amber-800">
                These are illustrative sample transactions to show the expected format — they are{' '}
                <strong>not</strong> data imported from this connector. Real transactions appear in
                your Transactions log once a bank feed has synced.
              </div>
              <div className="space-y-2">
                {[
                  {
                    date: '2026-02-14',
                    desc: 'Payroll - Acme Corp Weekly',
                    amount: -8540.0,
                    category: 'PAYROLL_GROSS',
                  },
                  {
                    date: '2026-02-13',
                    desc: 'Client Payment - Invoice #1042',
                    amount: 3300.0,
                    category: 'GST_COLLECTED',
                  },
                  {
                    date: '2026-02-12',
                    desc: 'Office Supplies - Officeworks',
                    amount: -165.0,
                    category: 'GST_PAID',
                  },
                  {
                    date: '2026-02-11',
                    desc: 'ATO - BAS Payment Q2 2025-26',
                    amount: -4200.0,
                    category: 'BAS_PAYMENT',
                  },
                  {
                    date: '2026-02-10',
                    desc: 'Client Payment - Invoice #1039',
                    amount: 5500.0,
                    category: 'GST_COLLECTED',
                  },
                ].map((tx, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{tx.desc}</p>
                      <p className="text-xs text-muted-foreground">{tx.date}</p>
                    </div>
                    <div className="flex items-center gap-3 ml-3">
                      <Badge variant="secondary" className="text-xs shrink-0">
                        {tx.category.replace(/_/g, ' ')}
                      </Badge>
                      <span
                        className={`text-sm font-mono font-medium ${tx.amount < 0 ? 'text-red-600' : 'text-green-600'}`}
                      >
                        {tx.amount < 0 ? '-' : '+'}${Math.abs(tx.amount).toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end mt-4">
                <Button variant="outline" onClick={() => setShowTransactions(null)}>
                  Close
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Detail Panel */}
      <DetailPanel
        open={!!selectedIntegration}
        onClose={() => {
          setSelectedIntegration(null);
          setIsEditing(false);
        }}
        title={selectedIntegration?.displayName || 'Integration Detail'}
      >
        {selectedIntegration && (
          <div>
            <dl>
              <DetailRow
                label="Name"
                value={
                  isEditing ? (
                    <input
                      type="text"
                      className="w-full text-sm border rounded px-2 py-1"
                      value={editDisplayName}
                      onChange={(e) => setEditDisplayName(e.target.value)}
                      maxLength={100}
                    />
                  ) : (
                    selectedIntegration.displayName
                  )
                }
              />
              <DetailRow
                label="Type"
                value={
                  categoryLabels[selectedIntegration.connectorType] ||
                  selectedIntegration.connectorType
                }
              />
              <DetailRow
                label="Status"
                value={<IntegrationStatusBadge status={selectedIntegration.status} />}
              />
              <DetailRow label="Connector" value={selectedIntegration.connectorType} />
              <DetailRow
                label="Last Sync"
                value={
                  selectedIntegration.lastSyncAt
                    ? formatDate(selectedIntegration.lastSyncAt)
                    : 'Never synced'
                }
              />
              {selectedIntegration.lastSyncStatus && (
                <DetailRow label="Last Sync Status" value={selectedIntegration.lastSyncStatus} />
              )}
              <DetailRow label="Sync Count" value={selectedIntegration.syncCount.toString()} />
              <DetailRow
                label="Active"
                value={
                  isEditing ? (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-gray-300"
                        checked={editIsActive}
                        onChange={(e) => setEditIsActive(e.target.checked)}
                      />
                      <span className="text-sm">{editIsActive ? 'Yes' : 'No'}</span>
                    </label>
                  ) : selectedIntegration.isActive ? (
                    <Badge variant="success">Yes</Badge>
                  ) : (
                    <Badge variant="secondary">No</Badge>
                  )
                }
              />
              <DetailRow label="Created" value={formatDate(selectedIntegration.createdAt)} />
              <DetailRow label="Updated" value={formatDate(selectedIntegration.updatedAt)} />
              {selectedIntegration.externalTenantId && (
                <DetailRow label="Tenant ID" value={selectedIntegration.externalTenantId} mono />
              )}
              {tenants.length > 1 && (
                <DetailRow
                  label="Organisation"
                  value={
                    <select
                      className="text-sm border rounded px-2 py-1"
                      value={selectedIntegration.externalTenantId || ''}
                      onChange={(e) => handleTenantChange(selectedIntegration.id, e.target.value)}
                    >
                      {tenants.map((t) => (
                        <option key={t.tenantId} value={t.tenantId}>
                          {t.tenantName}
                        </option>
                      ))}
                    </select>
                  }
                />
              )}
              {loadingTenants && <DetailRow label="Organisations" value="Loading..." />}
              <DetailRow label="Connector ID" value={selectedIntegration.id} mono />
            </dl>
            <div className="mt-4 flex gap-2 justify-end">
              {isEditing ? (
                <>
                  <Button variant="outline" size="sm" onClick={handleEditCancel}>
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleEditSave}
                    disabled={updateIntegration.isPending || !editDisplayName.trim()}
                    loading={updateIntegration.isPending}
                  >
                    Save
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="sm" onClick={handleEditClick} disabled={isReadOnly}>
                  Edit
                </Button>
              )}
            </div>
          </div>
        )}
      </DetailPanel>
    </div>
  );
}
