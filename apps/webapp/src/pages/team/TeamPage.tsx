/**
 * Team Management Page
 *
 * List, invite, update roles, and remove team members.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Users, UserPlus, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/shared';
import {
  useTeamMembers,
  useInviteTeamMember,
  useUpdateTeamMemberRole,
  useRemoveTeamMember,
  useApiClient,
} from '@/api/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  MEMBER: 'Member',
  AGENT: 'Agent',
  REGULATOR_READONLY: 'Regulator',
  SYSTEM: 'System',
};

const ROLE_VARIANTS: Record<string, 'default' | 'success' | 'warning' | 'destructive'> = {
  OWNER: 'destructive',
  ADMIN: 'warning',
  MEMBER: 'default',
  AGENT: 'success',
};

export function TeamPage() {
  const client = useApiClient();
  const { user } = useAuth();
  const { success: showSuccess, error: showError } = useToast();
  const isOwner = user.role === 'OWNER';

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'OWNER' | 'ADMIN' | 'MEMBER'>('MEMBER');
  const [removeTarget, setRemoveTarget] = useState<{ id: string; email: string } | null>(null);

  const { data, isLoading } = useTeamMembers(client);
  const inviteMutation = useInviteTeamMember(client);
  const updateRoleMutation = useUpdateTeamMemberRole(client);
  const removeMutation = useRemoveTeamMember(client);

  const members = data?.members || [];

  const handleInvite = async () => {
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    try {
      await inviteMutation.mutateAsync({
        email: inviteEmail,
        name: inviteName,
        role: inviteRole,
      });
      showSuccess(
        'Member Invited',
        `${inviteName} has been invited as ${ROLE_LABELS[inviteRole]}.`,
      );
      setInviteEmail('');
      setInviteName('');
      setInviteRole('MEMBER');
      setShowInvite(false);
    } catch (err) {
      showError('Invite Failed', err instanceof Error ? err.message : 'Failed to invite member');
    }
  };

  const handleRoleChange = async (userId: string, newRole: 'OWNER' | 'ADMIN' | 'MEMBER') => {
    try {
      await updateRoleMutation.mutateAsync({ userId, role: newRole });
      showSuccess('Role Updated', `Member role has been changed to ${ROLE_LABELS[newRole]}.`);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    try {
      await removeMutation.mutateAsync(removeTarget.id);
      showSuccess('Member Removed', `${removeTarget.email} has been removed from the team.`);
      setRemoveTarget(null);
    } catch (err) {
      showError('Remove Failed', err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Team</h1>
          <p className="text-muted-foreground">
            Manage team members and their roles within your organisation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(isOwner || user.role === 'ADMIN') && (
            <Button onClick={() => setShowInvite(true)}>
              <UserPlus className="h-4 w-4 mr-2" aria-hidden="true" />
              Invite Member
            </Button>
          )}
        </div>
      </div>

      {/* Team Members Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" aria-hidden="true" />
            Team Members
            {members.length > 0 && <Badge variant="default">{members.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading team members...
            </p>
          ) : members.length === 0 ? (
            <p className="text-muted-foreground">No team members found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" aria-label="Team members">
                <thead>
                  <tr className="border-b">
                    <th className="py-3 text-left font-medium">Name / Email</th>
                    <th className="py-3 text-left font-medium">Role</th>
                    <th className="py-3 text-left font-medium">Joined</th>
                    {isOwner && <th className="py-3 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {members.map((member) => {
                    const isSelf = member.id === user.id;
                    return (
                      <tr key={member.id} className="border-b">
                        <td className="py-3">
                          <div>
                            <span className="font-medium">
                              {member.name || member.email.split('@')[0]}
                            </span>
                            {isSelf && (
                              <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">{member.email}</span>
                        </td>
                        <td className="py-3">
                          {isOwner && !isSelf ? (
                            <select
                              value={member.role}
                              onChange={(e) =>
                                handleRoleChange(
                                  member.id,
                                  e.target.value as 'OWNER' | 'ADMIN' | 'MEMBER',
                                )
                              }
                              className="rounded-md border px-2 py-1 text-sm bg-background"
                              aria-label={`Change role for ${member.email}`}
                              disabled={updateRoleMutation.isPending}
                            >
                              <option value="OWNER">Owner</option>
                              <option value="ADMIN">Admin</option>
                              <option value="MEMBER">Member</option>
                            </select>
                          ) : (
                            <Badge variant={ROLE_VARIANTS[member.role] || 'default'}>
                              {ROLE_LABELS[member.role] || member.role}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {formatDate(member.createdAt)}
                        </td>
                        {isOwner && (
                          <td className="py-3 text-right">
                            {!isSelf && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                  setRemoveTarget({ id: member.id, email: member.email })
                                }
                                aria-label={`Remove ${member.email}`}
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Invite Modal */}
      {showInvite && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Invite Team Member"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setShowInvite(false)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle>Invite Team Member</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="invite-name" className="block text-sm font-medium mb-1">
                  Full Name
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Jane Smith"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="invite-email" className="block text-sm font-medium mb-1">
                  Email Address
                </label>
                <input
                  id="invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g. jane@company.com"
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  aria-required="true"
                />
              </div>
              <div>
                <label htmlFor="invite-role" className="block text-sm font-medium mb-1">
                  Role
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as 'OWNER' | 'ADMIN' | 'MEMBER')}
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                >
                  <option value="MEMBER">Member</option>
                  <option value="ADMIN">Admin</option>
                  <option value="OWNER">Owner</option>
                </select>
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowInvite(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleInvite}
                  disabled={!inviteEmail.trim() || !inviteName.trim() || inviteMutation.isPending}
                  loading={inviteMutation.isPending}
                >
                  Send Invite
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Remove Confirmation Dialog */}
      {removeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Remove Team Member"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setRemoveTarget(null)} />
          <Card className="relative z-10 max-w-sm w-full mx-4">
            <CardHeader>
              <CardTitle>Remove Team Member?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to remove <strong>{removeTarget.email}</strong> from the
                organisation? This action cannot be undone.
              </p>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setRemoveTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleRemove}
                  disabled={removeMutation.isPending}
                  loading={removeMutation.isPending}
                >
                  Remove
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
