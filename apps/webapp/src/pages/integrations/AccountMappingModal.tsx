// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Mapping Modal
 *
 * Modal for managing account mappings between external and internal accounts.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useExternalAccounts,
  useAccountMappings,
  useAddAccountMapping,
  useDeleteAccountMapping,
} from '@/api/hooks/useIntegrations';
import { useAccounts } from '@/api/hooks/useLedger';
import { useApiClient } from '@/api/context';
import { useToast } from '@/components/shared';
import type { Integration } from '@/api/client';

interface AccountMappingModalProps {
  integration: Integration;
  onClose: () => void;
}

export function AccountMappingModal({ integration, onClose }: AccountMappingModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true, onClose);
  const client = useApiClient();
  const { error: showError } = useToast();
  const [selectedExternal, setSelectedExternal] = useState<string>('');
  const [selectedInternal, setSelectedInternal] = useState<string>('');

  const { data: externalData, isLoading: loadingExternal } = useExternalAccounts(
    client,
    integration.id,
  );
  const { data: mappingsData, isLoading: loadingMappings } = useAccountMappings(
    client,
    integration.id,
  );
  const { data: accountsData, isLoading: loadingAccounts } = useAccounts(client);

  const addMapping = useAddAccountMapping(client);
  const deleteMapping = useDeleteAccountMapping(client);

  const externalAccounts = externalData?.externalAccounts || [];
  const mappings = mappingsData?.mappings || [];
  const accounts = accountsData?.accounts || [];

  // Get mapped external account IDs
  const mappedExternalIds = new Set(mappings.map((m) => m.externalAccountId));

  // Filter unmapped external accounts
  const unmappedExternalAccounts = externalAccounts.filter(
    (a) => !mappedExternalIds.has(a.externalAccountId),
  );

  const handleAddMapping = async () => {
    if (!selectedExternal || !selectedInternal) return;

    const externalAccount = externalAccounts.find((a) => a.externalAccountId === selectedExternal);

    try {
      await addMapping.mutateAsync({
        integrationId: integration.id,
        internalAccountId: selectedInternal,
        externalAccountId: selectedExternal,
        externalAccountName: externalAccount?.externalAccountName,
      });

      // Reset selection
      setSelectedExternal('');
      setSelectedInternal('');
    } catch (error) {
      showError('Mapping Error', error instanceof Error ? error.message : 'Failed to add mapping');
    }
  };

  const handleDeleteMapping = async (mappingId: string) => {
    if (!confirm('Are you sure you want to remove this mapping?')) return;

    try {
      await deleteMapping.mutateAsync({
        integrationId: integration.id,
        mappingId,
      });
    } catch (error) {
      showError(
        'Mapping Error',
        error instanceof Error ? error.message : 'Failed to delete mapping',
      );
    }
  };

  const isLoading = loadingExternal || loadingMappings || loadingAccounts;

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-mapping-modal-title"
    >
      <Card className="max-w-2xl w-full mx-4 max-h-[90vh] flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle id="account-mapping-modal-title">Account Mappings</CardTitle>
            <p className="text-sm text-muted-foreground">
              Map external accounts from {integration.displayName} to your chart of accounts
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </CardHeader>

        <CardContent className="overflow-y-auto space-y-6">
          {isLoading ? (
            <p className="text-muted-foreground">Loading accounts...</p>
          ) : (
            <>
              {/* Existing Mappings */}
              {mappings.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium">Current Mappings</h3>
                  <div className="space-y-2">
                    {mappings.map((mapping) => (
                      <div
                        key={mapping.id}
                        className="flex items-center justify-between rounded-lg border p-3"
                      >
                        <div className="flex-1 grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-xs text-muted-foreground">External Account</p>
                            <p className="text-sm font-medium">
                              {mapping.externalAccountName || mapping.externalAccountId}
                            </p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Internal Account</p>
                            <p className="text-sm font-medium">
                              {mapping.account
                                ? `${mapping.account.code} - ${mapping.account.name}`
                                : mapping.internalAccountId}
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMapping(mapping.id)}
                          disabled={deleteMapping.isPending}
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Add New Mapping */}
              {unmappedExternalAccounts.length > 0 && accounts.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-medium">Add New Mapping</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground">External Account</label>
                      <select
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={selectedExternal}
                        onChange={(e) => setSelectedExternal(e.target.value)}
                      >
                        <option value="">Select external account...</option>
                        {unmappedExternalAccounts.map((account) => (
                          <option key={account.externalAccountId} value={account.externalAccountId}>
                            {account.externalAccountName || account.externalAccountId}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-muted-foreground">Internal Account</label>
                      <select
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={selectedInternal}
                        onChange={(e) => setSelectedInternal(e.target.value)}
                      >
                        <option value="">Select internal account...</option>
                        {accounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.code} - {account.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <Button
                    onClick={handleAddMapping}
                    disabled={!selectedExternal || !selectedInternal || addMapping.isPending}
                  >
                    {addMapping.isPending ? 'Adding...' : 'Add Mapping'}
                  </Button>
                </div>
              )}

              {/* No external accounts available */}
              {externalAccounts.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No external accounts found.</p>
                  <p className="text-sm mt-1">
                    Make sure the integration is connected and has access to account data.
                  </p>
                </div>
              )}

              {/* All accounts mapped */}
              {externalAccounts.length > 0 && unmappedExternalAccounts.length === 0 && (
                <div className="text-center py-4">
                  <Badge variant="success">All external accounts are mapped</Badge>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
