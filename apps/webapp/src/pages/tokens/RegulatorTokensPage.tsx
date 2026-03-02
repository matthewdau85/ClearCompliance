// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Regulator Tokens Page
 *
 * Manage regulator access tokens — issue, view, and revoke.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef } from 'react';
import { Key, Copy, Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { HelpPanel, useToast } from '@/components/shared';
import {
  useRegulatorTokens,
  useIssueRegulatorToken,
  useRevokeRegulatorToken,
  useApiClient,
} from '@/api/hooks';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';
import { useFocusTrap } from '@/hooks/useFocusTrap';

export function RegulatorTokensPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { success: showSuccess, error: showError } = useToast();

  const [showIssue, setShowIssue] = useState(false);
  const [tokenName, setTokenName] = useState('');
  const [expiryDays, setExpiryDays] = useState(7);
  const [newTokenPlaintext, setNewTokenPlaintext] = useState('');
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null);

  const issueDialogRef = useRef<HTMLDivElement>(null);
  const revokeDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(issueDialogRef, !!showIssue, () => setShowIssue(false));
  useFocusTrap(revokeDialogRef, !!revokeTarget, () => setRevokeTarget(null));

  const { data, isLoading } = useRegulatorTokens(client);
  const issueMutation = useIssueRegulatorToken(client);
  const revokeMutation = useRevokeRegulatorToken(client);

  const tokens = data?.tokens || [];
  const activeTokens = tokens.filter((t) => t.isValid);
  const revokedTokens = tokens.filter((t) => !t.isValid);

  const handleIssue = async () => {
    if (!tokenName.trim()) return;
    try {
      const result = await issueMutation.mutateAsync({
        name: tokenName,
        expiryDays,
      });
      setNewTokenPlaintext(result.token.plaintext);
      showSuccess('Token Issued', 'Save the token now — it cannot be retrieved again.');
      setTokenName('');
    } catch (err) {
      showError('Issue Failed', err instanceof Error ? err.message : 'Failed to issue token');
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      await revokeMutation.mutateAsync(revokeTarget);
      showSuccess('Token Revoked', 'The regulator token has been revoked.');
      setRevokeTarget(null);
    } catch (err) {
      showError('Revoke Failed', err instanceof Error ? err.message : 'Failed to revoke token');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(newTokenPlaintext);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Regulator Tokens</h1>
          <p className="text-muted-foreground">
            Issue and manage read-only access tokens for regulatory oversight.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="regulator-tokens" />
          {!isReadOnly && (
            <Button
              onClick={() => {
                setShowIssue(true);
                setNewTokenPlaintext('');
              }}
            >
              <Key className="h-4 w-4 mr-2" aria-hidden="true" />
              Issue Token
            </Button>
          )}
        </div>
      </div>

      {/* New Token Display */}
      {newTokenPlaintext && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-700">
          <CardContent className="pt-6 space-y-3">
            <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
              Save this token now — it cannot be retrieved again.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded bg-white dark:bg-gray-900 border px-3 py-2 text-xs font-mono break-all">
                {newTokenPlaintext}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopy}
                aria-label={copied ? 'Token copied' : 'Copy token to clipboard'}
              >
                {copied ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={() => setNewTokenPlaintext('')}>
              Dismiss
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Active Tokens */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" aria-hidden="true" />
            Active Tokens
            {activeTokens.length > 0 && <Badge variant="success">{activeTokens.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading tokens...
            </p>
          ) : activeTokens.length === 0 ? (
            <p className="text-muted-foreground">
              No active tokens. Issue one to grant regulator access.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Active regulator tokens">
                <caption className="sr-only">
                  Active regulator tokens with issue date and expiration
                </caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Name</th>
                    <th className="py-3 text-left font-medium">Issued</th>
                    <th className="py-3 text-left font-medium">Expires</th>
                    <th className="py-3 text-left font-medium">Last Used</th>
                    <th className="py-3 text-right font-medium">Uses</th>
                    {!isReadOnly && <th className="py-3 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {activeTokens.map((token) => (
                    <tr key={token.id} className="border-b">
                      <td className="py-3 font-medium">{token.name}</td>
                      <td className="py-3 text-muted-foreground">{formatDate(token.issuedAt)}</td>
                      <td className="py-3 text-muted-foreground">{formatDate(token.expiresAt)}</td>
                      <td className="py-3 text-muted-foreground">
                        {token.lastUsedAt ? formatDate(token.lastUsedAt) : 'Never'}
                      </td>
                      <td className="py-3 text-right">{token.useCount}</td>
                      {!isReadOnly && (
                        <td className="py-3 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRevokeTarget(token.id)}
                          >
                            Revoke
                          </Button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Revoked Tokens */}
      {revokedTokens.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-muted-foreground">Revoked / Expired Tokens</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Revoked and expired tokens">
                <caption className="sr-only">Revoked and expired tokens with usage history</caption>
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Name</th>
                    <th className="py-3 text-left font-medium">Issued</th>
                    <th className="py-3 text-left font-medium">Revoked</th>
                    <th className="py-3 text-right font-medium">Uses</th>
                  </tr>
                </thead>
                <tbody>
                  {revokedTokens.map((token) => (
                    <tr key={token.id} className="border-b opacity-60">
                      <td className="py-3">{token.name}</td>
                      <td className="py-3 text-muted-foreground">{formatDate(token.issuedAt)}</td>
                      <td className="py-3 text-muted-foreground">
                        {token.revokedAt ? formatDate(token.revokedAt) : 'Expired'}
                      </td>
                      <td className="py-3 text-right">{token.useCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Issue Token Dialog */}
      {showIssue && (
        <div
          ref={issueDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Issue Regulator Token"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowIssue(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Issue Regulator Token</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="token-name" className="block text-sm font-medium mb-1">
                  Token Name
                </label>
                <input
                  id="token-name"
                  type="text"
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder="e.g. ATO Audit Q1 2026"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="token-expiry" className="block text-sm font-medium mb-1">
                  Expiry (days)
                </label>
                <select
                  id="token-expiry"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(Number(e.target.value))}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                >
                  <option value={1}>1 day</option>
                  <option value={3}>3 days</option>
                  <option value={7}>7 days</option>
                  <option value={14}>14 days</option>
                  <option value={30}>30 days</option>
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowIssue(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleIssue}
                  disabled={!tokenName.trim() || issueMutation.isPending}
                  loading={issueMutation.isPending}
                >
                  Issue Token
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Revoke Confirmation */}
      {revokeTarget && (
        <div
          ref={revokeDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Revoke Token"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setRevokeTarget(null)} />
          <Card className="relative z-10 max-w-sm w-full mx-4">
            <CardHeader>
              <CardTitle>Revoke Token?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This will immediately invalidate the token. The regulator will no longer be able to
                access data using this token.
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setRevokeTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleRevoke}
                  disabled={revokeMutation.isPending}
                  loading={revokeMutation.isPending}
                >
                  Revoke
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
