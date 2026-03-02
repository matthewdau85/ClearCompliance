// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Agent Clients Page
 *
 * Manage client organisations accessible by this agent firm.
 * Only shown for users with AGENT role.
 */

import { useState } from 'react';
import {
  useAgentClients,
  useGrantAgentAccess,
  useUpdateAgentAccess,
  useRevokeAgentAccess,
  useApiClient,
} from '@/api/hooks';
import { DetailPanel, DetailRow } from '@/components/shared';
import type { AgentClientAccess } from '@/api/client';

type AccessLevel = 'FULL' | 'READ_ONLY' | 'LIMITED';

export function AgentClientsPage() {
  const client = useApiClient();
  const [includeRevoked, setIncludeRevoked] = useState(false);
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [editingClient, setEditingClient] = useState<AgentClientAccess | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<AgentClientAccess | null>(null);
  const [selectedClient, setSelectedClient] = useState<AgentClientAccess | null>(null);

  const { data, isLoading, error } = useAgentClients(client, includeRevoked);
  const grantMutation = useGrantAgentAccess(client);
  const updateMutation = useUpdateAgentAccess(client);
  const revokeMutation = useRevokeAgentAccess(client);

  const clients = data?.clients ?? [];
  const activeClients = clients.filter((c) => !c.revokedAt && !c.isExpired);
  const readOnlyClients = clients.filter((c) => c.accessLevel === 'READ_ONLY' && !c.revokedAt);
  const expiredClients = clients.filter((c) => c.isExpired && !c.revokedAt);

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-destructive/10 text-destructive p-4 rounded-lg">
          Failed to load client organisations. Please try again.
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Client Management</h1>
          <p className="text-muted-foreground">
            Manage access to client organisations you service as a tax agent.
          </p>
        </div>
        <button
          onClick={() => setShowGrantModal(true)}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          Grant Access
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Clients" value={clients.length} />
        <StatCard label="Active" value={activeClients.length} />
        <StatCard label="Read-Only" value={readOnlyClients.length} />
        <StatCard label="Expired" value={expiredClients.length} />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={includeRevoked}
            onChange={(e) => setIncludeRevoked(e.target.checked)}
            className="rounded border-input"
          />
          Show revoked
        </label>
      </div>

      {/* Client list */}
      {clients.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          No client organisations yet. Click "Grant Access" to add one.
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full" aria-label="Client organisations">
            <caption className="sr-only">
              Client organisations with access level, grant date, and status
            </caption>
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left px-4 py-3 text-sm font-medium">Organisation</th>
                <th className="text-left px-4 py-3 text-sm font-medium">ABN</th>
                <th className="text-left px-4 py-3 text-sm font-medium">Access Level</th>
                <th className="text-left px-4 py-3 text-sm font-medium">Granted</th>
                <th className="text-left px-4 py-3 text-sm font-medium">Status</th>
                <th className="text-right px-4 py-3 text-sm font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {clients.map((c) => (
                <tr
                  key={c.id}
                  className="hover:bg-muted/30 cursor-pointer"
                  onClick={() => setSelectedClient(c)}
                >
                  <td className="px-4 py-3 text-sm font-medium">{c.clientOrganisation.name}</td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {c.clientOrganisation.abn ?? '-'}
                  </td>
                  <td className="px-4 py-3">
                    <AccessLevelBadge level={c.accessLevel} />
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground">
                    {new Date(c.grantedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge access={c} />
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {!c.revokedAt && !c.isExpired && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingClient(c);
                          }}
                          className="text-sm text-primary hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setRevokeTarget(c);
                          }}
                          className="text-sm text-destructive hover:underline"
                        >
                          Revoke
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Grant Modal */}
      {showGrantModal && (
        <GrantModal
          onClose={() => setShowGrantModal(false)}
          onSubmit={async (data) => {
            await grantMutation.mutateAsync(data);
            setShowGrantModal(false);
          }}
          isLoading={grantMutation.isPending}
        />
      )}

      {/* Edit Modal */}
      {editingClient && (
        <EditModal
          access={editingClient}
          onClose={() => setEditingClient(null)}
          onSubmit={async (data) => {
            await updateMutation.mutateAsync({
              clientOrgId: editingClient.clientOrganisationId,
              data,
            });
            setEditingClient(null);
          }}
          isLoading={updateMutation.isPending}
        />
      )}

      {/* Revoke Confirmation */}
      {revokeTarget && (
        <RevokeDialog
          access={revokeTarget}
          onClose={() => setRevokeTarget(null)}
          onConfirm={async (reason) => {
            await revokeMutation.mutateAsync({
              clientOrgId: revokeTarget.clientOrganisationId,
              reason,
            });
            setRevokeTarget(null);
          }}
          isLoading={revokeMutation.isPending}
        />
      )}

      {/* Client Detail Panel */}
      <DetailPanel
        open={!!selectedClient}
        onClose={() => setSelectedClient(null)}
        title="Client Detail"
      >
        {selectedClient && (
          <dl>
            <DetailRow label="Organisation" value={selectedClient.clientOrganisation.name} />
            <DetailRow
              label="Organisation Type"
              value={selectedClient.clientOrganisation.organisationType}
            />
            <DetailRow label="ABN" value={selectedClient.clientOrganisation.abn ?? '-'} mono />
            <DetailRow label="ACN" value={selectedClient.clientOrganisation.acn ?? '-'} mono />
            <DetailRow
              label="Access Level"
              value={<AccessLevelBadge level={selectedClient.accessLevel} />}
            />
            <DetailRow label="Status" value={<StatusBadge access={selectedClient} />} />
            <DetailRow
              label="Granted"
              value={new Date(selectedClient.grantedAt).toLocaleDateString()}
            />
            {selectedClient.expiresAt && (
              <DetailRow
                label="Expires"
                value={new Date(selectedClient.expiresAt).toLocaleDateString()}
              />
            )}
            {selectedClient.revokedAt && (
              <DetailRow
                label="Revoked"
                value={new Date(selectedClient.revokedAt).toLocaleDateString()}
              />
            )}
            {selectedClient.notes && <DetailRow label="Notes" value={selectedClient.notes} />}
            <DetailRow label="Client Org ID" value={selectedClient.clientOrganisationId} mono />
            <DetailRow label="Access ID" value={selectedClient.id} mono />
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function AccessLevelBadge({ level }: { level: string }) {
  const colors: Record<string, string> = {
    FULL: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    READ_ONLY: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
    LIMITED: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
  };

  return (
    <span
      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${colors[level] ?? 'bg-muted text-muted-foreground'}`}
    >
      {level.replace('_', ' ')}
    </span>
  );
}

function StatusBadge({ access }: { access: AgentClientAccess }) {
  if (access.revokedAt) {
    return (
      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
        Revoked
      </span>
    );
  }
  if (access.isExpired) {
    return (
      <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400">
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
      Active
    </span>
  );
}

function GrantModal({
  onClose,
  onSubmit,
  isLoading,
}: {
  onClose: () => void;
  onSubmit: (data: {
    clientOrganisationId: string;
    accessLevel?: AccessLevel;
    expiresAt?: string;
    notes?: string;
  }) => Promise<void>;
  isLoading: boolean;
}) {
  const [clientOrgId, setClientOrgId] = useState('');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('FULL');
  const [expiresAt, setExpiresAt] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      clientOrganisationId: clientOrgId,
      accessLevel,
      expiresAt: expiresAt || undefined,
      notes: notes || undefined,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card border rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Grant Client Access</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Client Organisation ID</label>
            <input
              type="text"
              value={clientOrgId}
              onChange={(e) => setClientOrgId(e.target.value)}
              required
              className="w-full px-3 py-2 border rounded-md bg-background"
              placeholder="clxxxxxxxxxxxxxxxx"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Access Level</label>
            <select
              value={accessLevel}
              onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            >
              <option value="FULL">Full Access</option>
              <option value="READ_ONLY">Read Only</option>
              <option value="LIMITED">Limited</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Expires At (optional)</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
              rows={2}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-md hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading || !clientOrgId}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50"
            >
              {isLoading ? 'Granting...' : 'Grant Access'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditModal({
  access,
  onClose,
  onSubmit,
  isLoading,
}: {
  access: AgentClientAccess;
  onClose: () => void;
  onSubmit: (data: {
    accessLevel?: AccessLevel;
    expiresAt?: string | null;
    notes?: string;
  }) => Promise<void>;
  isLoading: boolean;
}) {
  const [accessLevel, setAccessLevel] = useState<AccessLevel>(access.accessLevel as AccessLevel);
  const [expiresAt, setExpiresAt] = useState(
    access.expiresAt ? new Date(access.expiresAt).toISOString().slice(0, 16) : '',
  );
  const [notes, setNotes] = useState(access.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      accessLevel,
      expiresAt: expiresAt || null,
      notes: notes || undefined,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card border rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">
          Edit Access — {access.clientOrganisation.name}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Access Level</label>
            <select
              value={accessLevel}
              onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            >
              <option value="FULL">Full Access</option>
              <option value="READ_ONLY">Read Only</option>
              <option value="LIMITED">Limited</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Expires At</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
            />
            {expiresAt && (
              <button
                type="button"
                onClick={() => setExpiresAt('')}
                className="text-xs text-muted-foreground hover:text-foreground mt-1"
              >
                Clear expiry
              </button>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border rounded-md bg-background"
              rows={2}
              maxLength={1000}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded-md hover:bg-accent"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50"
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RevokeDialog({
  access,
  onClose,
  onConfirm,
  isLoading,
}: {
  access: AgentClientAccess;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void>;
  isLoading: boolean;
}) {
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card border rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-2">Revoke Access</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Are you sure you want to revoke access to{' '}
          <strong>{access.clientOrganisation.name}</strong>? This will immediately prevent org
          switching to this client.
        </p>
        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">Reason (optional)</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background"
            rows={2}
            maxLength={500}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border rounded-md hover:bg-accent"
          >
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason || undefined)}
            disabled={isLoading}
            className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md hover:bg-destructive/90 disabled:opacity-50"
          >
            {isLoading ? 'Revoking...' : 'Revoke Access'}
          </button>
        </div>
      </div>
    </div>
  );
}
