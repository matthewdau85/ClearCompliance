// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Team Management Page
 *
 * List, invite, update, and remove team members.
 * Each member row is clickable, opening an edit modal.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef } from 'react';
import {
  Users,
  UserPlus,
  Trash2,
  AlertTriangle,
  Pencil,
  Shield,
  Mail,
  Calendar,
  Power,
  Lock,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/shared';
import {
  useTeamMembers,
  useInviteTeamMember,
  useUpdateTeamMember,
  useRemoveTeamMember,
  useApiClient,
} from '@/api/hooks';
import { useAuth } from '@/contexts/AuthContext';
import { formatDate } from '@/lib/utils';
import type { TeamMember } from '@/api/client';
import { useFocusTrap } from '@/hooks/useFocusTrap';

/** Roles each caller can invite (mirrors shared RBAC constants).
 * OWNER is locked (set at signup only) and cannot be invited. */
const INVITABLE_ROLES: Record<string, readonly string[]> = {
  OWNER: ['ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
  ADMIN: ['ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
};

/** Roles each caller can assign/change/remove (mirrors shared RBAC constants).
 * OWNER is locked and cannot be assigned through the platform. */
const ASSIGNABLE_ROLES: Record<string, readonly string[]> = {
  OWNER: ['ADMIN', 'MEMBER', 'AGENT', 'REGULATOR_READONLY'],
  ADMIN: ['MEMBER', 'AGENT', 'REGULATOR_READONLY'],
};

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
  REGULATOR_READONLY: 'default',
  SYSTEM: 'default',
};

const ROLE_DESCRIPTIONS: Record<string, string> = {
  OWNER: 'Full access. Can manage team, billing, and all settings.',
  ADMIN: 'Can manage most features but cannot change billing or ownership.',
  MEMBER: 'Standard access to compliance features and reports.',
  AGENT: 'Tax agent access with client switching capabilities.',
  REGULATOR_READONLY: 'Read-only access for regulatory oversight and audits.',
};

export function TeamPage() {
  const client = useApiClient();
  const { user } = useAuth();
  const { success: showSuccess, error: showError } = useToast();
  const isOwner = user.role === 'OWNER';
  const isAdmin = user.role === 'ADMIN';
  const canManage = isOwner || isAdmin;

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  type TeamRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
  const [inviteRole, setInviteRole] = useState<TeamRole>('MEMBER');
  const [removeTarget, setRemoveTarget] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);
  const [editTarget, setEditTarget] = useState<TeamMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<TeamRole>('MEMBER');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editMfaRequired, setEditMfaRequired] = useState(false);

  const editDialogRef = useRef<HTMLDivElement>(null);
  const inviteDialogRef = useRef<HTMLDivElement>(null);
  const removeDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(editDialogRef, !!editTarget, () => setEditTarget(null));
  useFocusTrap(inviteDialogRef, !!showInvite, () => setShowInvite(false));
  useFocusTrap(removeDialogRef, !!removeTarget, () => setRemoveTarget(null));

  const { data, isLoading, isError, refetch } = useTeamMembers(client);
  const inviteMutation = useInviteTeamMember(client);
  const updateMutation = useUpdateTeamMember(client);
  const removeMutation = useRemoveTeamMember(client);

  const members = data?.members || [];

  const [inviteError, setInviteError] = useState('');

  const openEditModal = (member: TeamMember) => {
    setEditTarget(member);
    setEditName(member.name || '');
    setEditRole(member.role as TeamRole);
    setEditIsActive(member.isActive ?? true);
    setEditMfaRequired(member.mfaRequired ?? false);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    if (!inviteName.trim()) return;
    if (!inviteEmail.trim()) {
      setInviteError('Email is required');
      return;
    }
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
      setInviteError('');
      setShowInvite(false);
    } catch (err) {
      showError('Invite Failed', err instanceof Error ? err.message : 'Failed to invite member');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    const isSelf = editTarget.id === user.id;
    const updates: { name?: string; role?: TeamRole; isActive?: boolean; mfaRequired?: boolean } =
      {};

    if (editName.trim() !== (editTarget.name || '')) {
      updates.name = editName.trim();
    }
    const assignable = ASSIGNABLE_ROLES[user.role] ?? [];
    if (!isSelf && editRole !== editTarget.role && assignable.includes(editRole)) {
      updates.role = editRole;
    }
    if (!isSelf && canManage && editIsActive !== (editTarget.isActive ?? true)) {
      updates.isActive = editIsActive;
    }
    if (!isSelf && canManage && editMfaRequired !== (editTarget.mfaRequired ?? false)) {
      updates.mfaRequired = editMfaRequired;
    }

    if (Object.keys(updates).length === 0) {
      setEditTarget(null);
      return;
    }

    try {
      await updateMutation.mutateAsync({
        userId: editTarget.id,
        data: updates,
      });
      showSuccess('Member Updated', `${editName || editTarget.email} has been updated.`);
      setEditTarget(null);
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update member');
    }
  };

  const handleRemove = async () => {
    if (!removeTarget) return;
    try {
      await removeMutation.mutateAsync(removeTarget.id);
      showSuccess(
        'Member Removed',
        `${removeTarget.name || removeTarget.email} has been removed from the team.`,
      );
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
          {canManage && (
            <Button onClick={() => setShowInvite(true)}>
              <UserPlus className="h-4 w-4 mr-2" aria-hidden="true" />
              Invite Member
            </Button>
          )}
        </div>
      </div>

      {/* Error State */}
      {isError && (
        <Card>
          <CardContent className="py-12">
            <div className="flex flex-col items-center justify-center text-center">
              <AlertTriangle className="h-8 w-8 text-destructive mb-3" />
              <p className="text-destructive font-medium">Failed to load team members</p>
              <p className="text-muted-foreground text-sm mt-1">
                Please check your connection and try again.
              </p>
              <Button variant="outline" size="sm" className="mt-4" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Team Members */}
      {!isError && (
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
              <div className="grid gap-3">
                {members.map((member) => {
                  const isSelf = member.id === user.id;
                  const displayName = member.name || member.email.split('@')[0];

                  return (
                    <div
                      key={member.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openEditModal(member)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openEditModal(member);
                        }
                      }}
                      className="flex items-center justify-between rounded-lg border p-4 hover:bg-muted/50 cursor-pointer transition-colors group"
                      aria-label={`Edit ${displayName}`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        {/* Avatar */}
                        <div className="flex-shrink-0 h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                          {displayName.charAt(0).toUpperCase()}
                          {displayName.includes(' ')
                            ? displayName.split(' ').pop()?.charAt(0).toUpperCase()
                            : ''}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">{displayName}</span>
                            {isSelf && (
                              <Badge variant="default" className="text-xs">
                                you
                              </Badge>
                            )}
                          </div>
                          <span className="text-sm text-muted-foreground truncate block">
                            {member.email}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={ROLE_VARIANTS[member.role] || 'default'}>
                          {ROLE_LABELS[member.role] || member.role}
                        </Badge>
                        {member.isActive === false && (
                          <Badge variant="destructive" className="text-xs">
                            Disabled
                          </Badge>
                        )}
                        {member.mfaEnabled && (
                          <Badge variant="success" className="text-xs">
                            MFA
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground hidden sm:inline">
                          Joined {formatDate(member.createdAt)}
                        </span>
                        <Pencil
                          className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Edit Member Modal */}
      {editTarget && (
        <div
          ref={editDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Team Member"
        >
          <div className="absolute inset-0 bg-black/50" onClick={() => setEditTarget(null)} />
          <Card className="relative z-10 max-w-md w-full mx-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Pencil className="h-5 w-5" aria-hidden="true" />
                Edit Member
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpdate} className="space-y-5">
                {/* Name */}
                <div>
                  <label htmlFor="edit-name" className="block text-sm font-medium mb-1">
                    Display Name
                  </label>
                  <input
                    id="edit-name"
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="e.g. Jane Smith"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    disabled={!canManage && editTarget.id !== user.id}
                  />
                </div>

                {/* Email (read-only) */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    <Mail className="h-3.5 w-3.5 inline mr-1" aria-hidden="true" />
                    Email
                  </label>
                  <p className="text-sm text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                    {editTarget.email}
                  </p>
                </div>

                {/* Role */}
                <div>
                  <label htmlFor="edit-role" className="block text-sm font-medium mb-1">
                    <Shield className="h-3.5 w-3.5 inline mr-1" aria-hidden="true" />
                    Role
                  </label>
                  {(() => {
                    const assignable = ASSIGNABLE_ROLES[user.role] ?? [];
                    const canChangeRole =
                      editTarget.id !== user.id &&
                      assignable.length > 0 &&
                      assignable.includes(editTarget.role);
                    if (canChangeRole) {
                      return (
                        <>
                          <select
                            id="edit-role"
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value as TeamRole)}
                            className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                          >
                            {assignable.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABELS[r] || r}
                              </option>
                            ))}
                          </select>
                          <p className="text-xs text-muted-foreground mt-1.5">
                            {ROLE_DESCRIPTIONS[editRole]}
                          </p>
                        </>
                      );
                    }
                    return (
                      <p className="text-sm bg-muted/50 rounded-md px-3 py-2 flex items-center gap-2">
                        <Badge variant={ROLE_VARIANTS[editTarget.role] || 'default'}>
                          {ROLE_LABELS[editTarget.role] || editTarget.role}
                        </Badge>
                        {editTarget.id === user.id && (
                          <span className="text-xs text-muted-foreground">
                            Cannot change own role
                          </span>
                        )}
                      </p>
                    );
                  })()}
                </div>

                {/* Account Active toggle */}
                {canManage && editTarget.id !== user.id && (
                  <div className="flex items-center justify-between rounded-md border px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Power className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <div>
                        <span className="text-sm font-medium">Account Active</span>
                        <p className="text-xs text-muted-foreground">
                          Disabled accounts cannot log in.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editIsActive}
                      onClick={() => setEditIsActive(!editIsActive)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${editIsActive ? 'bg-primary' : 'bg-muted'}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${editIsActive ? 'translate-x-6' : 'translate-x-1'}`}
                      />
                    </button>
                  </div>
                )}

                {/* MFA Required toggle */}
                {canManage && editTarget.id !== user.id && (
                  <div className="flex items-center justify-between rounded-md border px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                      <div>
                        <span className="text-sm font-medium">Require MFA</span>
                        <p className="text-xs text-muted-foreground">
                          {editTarget.mfaEnabled
                            ? 'MFA is currently enabled.'
                            : 'Force this user to set up MFA on next login.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={editMfaRequired}
                      onClick={() => setEditMfaRequired(!editMfaRequired)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${editMfaRequired ? 'bg-primary' : 'bg-muted'}`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${editMfaRequired ? 'translate-x-6' : 'translate-x-1'}`}
                      />
                    </button>
                  </div>
                )}

                {/* Joined date */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    <Calendar className="h-3.5 w-3.5 inline mr-1" aria-hidden="true" />
                    Joined
                  </label>
                  <p className="text-sm text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                    {formatDate(editTarget.createdAt)}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-2">
                  <div>
                    {(() => {
                      const removable = ASSIGNABLE_ROLES[user.role] ?? [];
                      const canRemove =
                        editTarget.id !== user.id && removable.includes(editTarget.role);
                      if (!canRemove) return null;
                      return (
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setEditTarget(null);
                            setRemoveTarget({
                              id: editTarget.id,
                              name: editTarget.name || editTarget.email.split('@')[0],
                              email: editTarget.email,
                            });
                          }}
                        >
                          <Trash2 className="h-4 w-4 mr-1" aria-hidden="true" />
                          Remove
                        </Button>
                      );
                    })()}
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={updateMutation.isPending}
                      loading={updateMutation.isPending}
                    >
                      Save Changes
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Invite Modal */}
      {showInvite && (
        <div
          ref={inviteDialogRef}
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
            <CardContent>
              <form onSubmit={handleInvite} className="space-y-4">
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
                    required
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
                    onChange={(e) => {
                      setInviteEmail(e.target.value);
                      if (inviteError) setInviteError('');
                    }}
                    placeholder="e.g. jane@company.com"
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    required
                  />
                  {inviteError && <p className="text-xs text-destructive mt-1">{inviteError}</p>}
                </div>
                <div>
                  <label htmlFor="invite-role" className="block text-sm font-medium mb-1">
                    Role
                  </label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as TeamRole)}
                    className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                  >
                    {(INVITABLE_ROLES[user.role] ?? []).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r] || r}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {ROLE_DESCRIPTIONS[inviteRole]}
                  </p>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="outline" onClick={() => setShowInvite(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={!inviteEmail.trim() || !inviteName.trim() || inviteMutation.isPending}
                    loading={inviteMutation.isPending}
                  >
                    Send Invite
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Remove Confirmation Dialog */}
      {removeTarget && (
        <div
          ref={removeDialogRef}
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
                Are you sure you want to remove{' '}
                <strong>{removeTarget.name || removeTarget.email}</strong> from the organisation?
                This action cannot be undone.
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
