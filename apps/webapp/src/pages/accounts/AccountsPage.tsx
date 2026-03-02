// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Accounts Page
 *
 * Chart of accounts management with tax account designation.
 *
 * @module @clearcompliance/webapp
 */

import React, { useState, useMemo, useRef } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Pagination, paginateArray } from '@/components/ui/Pagination';
import { useQueryClient } from '@tanstack/react-query';
import { HelpPanel, useToast } from '@/components/shared';
import { useAccounts, useApiClient } from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { useFocusTrap } from '@/hooks/useFocusTrap';

const ACCOUNT_TYPES = ['ALL', 'REVENUE', 'EXPENSE', 'ASSET', 'LIABILITY', 'TAX_PAYGW', 'TAX_GST'];

const typeVariant: Record<string, 'default' | 'success' | 'warning' | 'secondary'> = {
  REVENUE: 'success',
  EXPENSE: 'warning',
  ASSET: 'default',
  LIABILITY: 'secondary',
  TAX_PAYGW: 'default',
  TAX_GST: 'default',
};

export function AccountsPage() {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const pageSize = 25;
  const [showCreate, setShowCreate] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('REVENUE');
  const [newIsTax, setNewIsTax] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createFieldErrors, setCreateFieldErrors] = useState<Record<string, string>>({});
  const [expandedAccountId, setExpandedAccountId] = useState<string | null>(null);
  const [editingAccount, setEditingAccount] = useState<(typeof accounts)[0] | null>(null);
  const [editName, setEditName] = useState('');
  const [editIsTax, setEditIsTax] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState('');
  const [editFieldErrors, setEditFieldErrors] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<(typeof accounts)[0] | null>(null);
  const [deleting, setDeleting] = useState(false);

  const createDialogRef = useRef<HTMLDivElement>(null);
  const editDialogRef = useRef<HTMLDivElement>(null);
  const deleteDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(createDialogRef, !!showCreate, () => setShowCreate(false));
  useFocusTrap(editDialogRef, !!editingAccount, () => setEditingAccount(null));
  useFocusTrap(deleteDialogRef, !!deleteTarget, () => setDeleteTarget(null));

  const { data, isLoading } = useAccounts(client);
  const accounts = data?.accounts || [];

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return accounts;
    return accounts.filter((a) => a.accountType === typeFilter);
  }, [accounts, typeFilter]);

  const taxAccounts = accounts.filter((a) => a.isDesignatedTaxAccount);

  const handleCreate = async () => {
    const cfErrors: Record<string, string> = {};
    if (!newCode.trim()) {
      cfErrors.code = 'Please enter an account code (e.g. 4100).';
    }
    if (!newName.trim()) {
      cfErrors.name = 'Please enter an account name (e.g. Salary Expense).';
    }
    setCreateFieldErrors(cfErrors);
    if (Object.keys(cfErrors).length > 0) {
      setCreateError(Object.values(cfErrors)[0]);
      return;
    }
    setCreateError('');
    setCreating(true);
    try {
      await client.createAccount({
        code: newCode,
        name: newName,
        accountType: newType,
        isDesignatedTaxAccount: newIsTax,
      });
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      showSuccess('Account Created', `Account ${newCode} — ${newName} created.`);
      setShowCreate(false);
      setNewCode('');
      setNewName('');
      setNewType('REVENUE');
      setNewIsTax(false);
    } catch (err) {
      showError('Create Failed', err instanceof Error ? err.message : 'Failed to create account');
    } finally {
      setCreating(false);
    }
  };

  const handleEdit = async () => {
    if (!editingAccount) return;
    const efErrors: Record<string, string> = {};
    if (!editName.trim()) {
      efErrors.name = 'Please enter an account name.';
    }
    setEditFieldErrors(efErrors);
    if (Object.keys(efErrors).length > 0) {
      setEditError(Object.values(efErrors)[0]);
      return;
    }
    setEditError('');
    setSaving(true);
    try {
      await client.updateAccount(editingAccount.id, {
        name: editName,
        isDesignatedTaxAccount: editIsTax,
        version: (editingAccount as any).version,
      });
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      showSuccess('Account Updated', `Account ${editingAccount.code} updated.`);
      setEditingAccount(null);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update account');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await client.deleteAccount(deleteTarget.id);
      await queryClient.invalidateQueries({ queryKey: ['accounts'] });
      showSuccess(
        'Account Deleted',
        `Account ${deleteTarget.code} — ${deleteTarget.name} deleted.`,
      );
      setExpandedAccountId(null);
      setDeleteTarget(null);
    } catch (err) {
      showError('Delete Failed', err instanceof Error ? err.message : 'Failed to delete account');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Accounts</h1>
          <p className="text-muted-foreground">Chart of accounts and tax account designations.</p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="accounts" />
          {!isReadOnly && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-2" aria-hidden="true" />
              New Account
            </Button>
          )}
        </div>
      </div>

      {/* Tax Account Summary */}
      {taxAccounts.length > 0 && (
        <div className="grid gap-4 md:grid-cols-3">
          {taxAccounts.map((acc) => (
            <Card
              key={acc.id}
              className={`cursor-pointer transition-all hover:shadow-md ${expandedAccountId === acc.id ? 'ring-2 ring-primary' : ''}`}
              onClick={() => setExpandedAccountId(expandedAccountId === acc.id ? null : acc.id)}
            >
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{acc.code}</p>
                    <p className="font-semibold">{acc.name}</p>
                  </div>
                  <Badge variant="success">Tax Account</Badge>
                </div>
                {expandedAccountId === acc.id && (
                  <div className="mt-4 pt-3 border-t space-y-2">
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <span className="text-muted-foreground text-xs">Type</span>
                        <p>
                          <Badge variant={typeVariant[acc.accountType] || 'default'}>
                            {acc.accountType.replace(/_/g, ' ')}
                          </Badge>
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground text-xs">Account ID</span>
                        <p className="font-mono text-xs truncate">{acc.id}</p>
                      </div>
                    </div>
                    {!isReadOnly && (
                      <div className="flex gap-2 pt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditName(acc.name);
                            setEditIsTax(acc.isDesignatedTaxAccount);
                            setEditError('');
                            setEditingAccount(acc);
                          }}
                        >
                          <Pencil className="h-3 w-3 mr-1" aria-hidden="true" />
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(acc);
                          }}
                        >
                          <Trash2 className="h-3 w-3 mr-1" aria-hidden="true" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {ACCOUNT_TYPES.map((t) => (
          <Button
            key={t}
            variant={typeFilter === t ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              setTypeFilter(t);
              setPage(0);
            }}
          >
            {t === 'ALL' ? 'All Types' : t.replace(/_/g, ' ')}
          </Button>
        ))}
      </div>

      {/* Accounts Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Accounts
            {filtered.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {filtered.length}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading accounts...
            </p>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground">No accounts found.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm" aria-label="Accounts">
                  <caption className="sr-only">
                    List of chart of accounts with type and tax designation
                  </caption>
                  <thead>
                    <tr className="border-b">
                      <th className="py-3 text-left font-medium">Code</th>
                      <th className="py-3 text-left font-medium">Name</th>
                      <th className="py-3 text-left font-medium">Type</th>
                      <th className="py-3 text-left font-medium">Designation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginateArray(filtered, page, pageSize).map((acc) => {
                      const isExpanded = expandedAccountId === acc.id;
                      return (
                        <React.Fragment key={acc.id}>
                          <tr
                            className={`border-b hover:bg-accent cursor-pointer transition-colors ${isExpanded ? 'bg-muted/30' : ''}`}
                            onClick={() => setExpandedAccountId(isExpanded ? null : acc.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setExpandedAccountId(isExpanded ? null : acc.id);
                              }
                            }}
                          >
                            <td className="py-3 font-mono">{acc.code}</td>
                            <td className="py-3">{acc.name}</td>
                            <td className="py-3">
                              <Badge variant={typeVariant[acc.accountType] || 'default'}>
                                {acc.accountType}
                              </Badge>
                            </td>
                            <td className="py-3">
                              {acc.isDesignatedTaxAccount && (
                                <Badge variant="success">Tax Holding</Badge>
                              )}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="border-b bg-muted/20">
                              <td colSpan={4} className="px-4 py-3">
                                <div className="flex items-start justify-between">
                                  <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-2 text-sm">
                                    <div>
                                      <span className="text-muted-foreground text-xs">
                                        Tax Designation
                                      </span>
                                      <p className="font-medium">
                                        {acc.isDesignatedTaxAccount ? (
                                          <Badge variant="success">Tax Holding</Badge>
                                        ) : (
                                          'Standard Account'
                                        )}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground text-xs">
                                        Account Type
                                      </span>
                                      <p>
                                        <Badge variant={typeVariant[acc.accountType] || 'default'}>
                                          {acc.accountType.replace(/_/g, ' ')}
                                        </Badge>
                                      </p>
                                    </div>
                                    <div className="col-span-2 md:col-span-1">
                                      <span className="text-muted-foreground text-xs">
                                        Account ID
                                      </span>
                                      <p className="font-mono text-xs">{acc.id}</p>
                                    </div>
                                  </div>
                                  {!isReadOnly && (
                                    <div className="flex gap-2 ml-4">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditName(acc.name);
                                          setEditIsTax(acc.isDesignatedTaxAccount);
                                          setEditError('');
                                          setEditingAccount(acc);
                                        }}
                                      >
                                        <Pencil className="h-3 w-3 mr-1" aria-hidden="true" />
                                        Edit
                                      </Button>
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setDeleteTarget(acc);
                                        }}
                                      >
                                        <Trash2 className="h-3 w-3 mr-1" aria-hidden="true" />
                                        Delete
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                pageSize={pageSize}
                totalItems={filtered.length}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Account Dialog */}
      {showCreate && (
        <div
          ref={createDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="New Account"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowCreate(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>New Account</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {createError && (
                <div
                  className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                  role="alert"
                >
                  {createError}
                </div>
              )}
              <div>
                <label htmlFor="account-code" className="block text-sm font-medium mb-1">
                  Account Code <span className="text-destructive">*</span>
                </label>
                <input
                  id="account-code"
                  type="text"
                  value={newCode}
                  onChange={(e) => {
                    setNewCode(e.target.value);
                    if (createError) setCreateError('');
                    if (createFieldErrors.code)
                      setCreateFieldErrors((prev) => ({ ...prev, code: '' }));
                  }}
                  placeholder="e.g. 4100"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                  aria-invalid={!!createFieldErrors.code || undefined}
                  aria-describedby={createFieldErrors.code ? 'account-code-error' : undefined}
                />
                {createFieldErrors.code && (
                  <p id="account-code-error" role="alert" className="text-xs text-red-500 mt-1">
                    {createFieldErrors.code}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="account-name" className="block text-sm font-medium mb-1">
                  Account Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="account-name"
                  type="text"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (createError) setCreateError('');
                    if (createFieldErrors.name)
                      setCreateFieldErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="e.g. Salary Expense"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                  aria-invalid={!!createFieldErrors.name || undefined}
                  aria-describedby={createFieldErrors.name ? 'account-name-error' : undefined}
                />
                {createFieldErrors.name && (
                  <p id="account-name-error" role="alert" className="text-xs text-red-500 mt-1">
                    {createFieldErrors.name}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="account-type" className="block text-sm font-medium mb-1">
                  Account Type
                </label>
                <select
                  id="account-type"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                >
                  {['REVENUE', 'EXPENSE', 'ASSET', 'LIABILITY', 'TAX_PAYGW', 'TAX_GST'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={newIsTax}
                  onChange={(e) => setNewIsTax(e.target.checked)}
                  className="rounded border"
                />
                Designated tax holding account
              </label>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreate} disabled={creating} loading={creating}>
                  Create
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Edit Account Dialog */}
      {editingAccount && (
        <div
          ref={editDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Account"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setEditingAccount(null)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Edit Account — {editingAccount.code}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {editError && (
                <div
                  className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
                  role="alert"
                >
                  {editError}
                </div>
              )}
              <div>
                <label htmlFor="edit-account-name" className="block text-sm font-medium mb-1">
                  Account Name <span className="text-destructive">*</span>
                </label>
                <input
                  id="edit-account-name"
                  type="text"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                    if (editFieldErrors.name) setEditFieldErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="e.g. Salary Expense"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                  aria-invalid={!!editFieldErrors.name || undefined}
                  aria-describedby={editFieldErrors.name ? 'edit-account-name-error' : undefined}
                />
                {editFieldErrors.name && (
                  <p
                    id="edit-account-name-error"
                    role="alert"
                    className="text-xs text-red-500 mt-1"
                  >
                    {editFieldErrors.name}
                  </p>
                )}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editIsTax}
                  onChange={(e) => setEditIsTax(e.target.checked)}
                  className="rounded border"
                />
                Designated tax holding account
              </label>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditingAccount(null)}>
                  Cancel
                </Button>
                <Button onClick={handleEdit} disabled={saving} loading={saving}>
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          ref={deleteDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Delete Account"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setDeleteTarget(null)} />
          <Card className="relative z-10 max-w-sm w-full mx-4">
            <CardHeader>
              <CardTitle>Delete Account?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete account{' '}
                <strong>
                  {deleteTarget.code} — {deleteTarget.name}
                </strong>
                ? This action cannot be undone.
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleting}
                  loading={deleting}
                >
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
