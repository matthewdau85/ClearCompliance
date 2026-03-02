// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Profile Page
 *
 * Displays user profile, organisation info, security overview, and activity summary.
 * Features a role-based gradient avatar with initials. Allows editing organisation name.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { HelpPanel, useToast } from '@/components/shared';
import { useAuth } from '@/contexts/AuthContext';
import { useApiClient } from '@/api/context';
import type { Role } from '@/contexts/AuthContext';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import {
  Mail,
  Shield,
  Building2,
  Clock,
  Activity,
  LogOut,
  KeyRound,
  Users,
  CalendarDays,
  Hash,
  AlertTriangle,
  FileCheck,
  Edit2,
  Save,
  X,
} from 'lucide-react';

/** Gradient colour pairs per role */
const ROLE_GRADIENTS: Record<Role, { from: string; to: string; ring: string }> = {
  OWNER: {
    from: 'from-purple-500',
    to: 'to-blue-500',
    ring: 'ring-purple-300',
  },
  ADMIN: {
    from: 'from-blue-500',
    to: 'to-cyan-400',
    ring: 'ring-blue-300',
  },
  MEMBER: {
    from: 'from-green-500',
    to: 'to-teal-400',
    ring: 'ring-green-300',
  },
  AGENT: {
    from: 'from-indigo-500',
    to: 'to-violet-400',
    ring: 'ring-indigo-300',
  },
  REGULATOR_READONLY: {
    from: 'from-amber-500',
    to: 'to-orange-400',
    ring: 'ring-amber-300',
  },
  SYSTEM: {
    from: 'from-slate-500',
    to: 'to-gray-400',
    ring: 'ring-slate-300',
  },
};

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Administrator',
  MEMBER: 'Member',
  AGENT: 'Tax Agent',
  REGULATOR_READONLY: 'Regulator (Read-only)',
  SYSTEM: 'System',
};

const ROLE_BADGE_VARIANTS: Record<string, 'default' | 'secondary' | 'success' | 'warning'> = {
  OWNER: 'success',
  ADMIN: 'default',
  MEMBER: 'secondary',
  AGENT: 'default',
  REGULATOR_READONLY: 'warning',
  SYSTEM: 'default',
};

export function ProfilePage() {
  const navigate = useNavigate();
  const client = useApiClient();
  const { success: showSuccess, error: showError } = useToast();
  const { user, organisation, isDemoMode, logout } = useAuth();

  const [isEditingOrg, setIsEditingOrg] = useState(false);
  const [orgName, setOrgName] = useState(organisation.name);
  const [isSaving, setIsSaving] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const passwordDialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(passwordDialogRef, !!showPasswordChange, () => setShowPasswordChange(false));

  const initials = user.email
    .split('@')[0]
    .split(/[._-]/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const gradient = ROLE_GRADIENTS[user.role] || ROLE_GRADIENTS.MEMBER;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleSaveOrg = async () => {
    if (!orgName.trim()) {
      showError('Validation Error', 'Organisation name cannot be empty');
      return;
    }

    setIsSaving(true);
    try {
      await client.updateOrgSettings({ name: orgName.trim() });
      showSuccess('Saved', 'Organisation name updated successfully');
      setIsEditingOrg(false);
      // Refresh the page to update the organisation context
      window.location.reload();
    } catch (err) {
      showError('Save Failed', err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setOrgName(organisation.name);
    setIsEditingOrg(false);
  };

  const handleChangePassword = async () => {
    setPasswordError('');
    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      await client.changePassword(currentPassword, newPassword);
      showSuccess('Password Changed', 'Your password has been updated successfully.');
      setShowPasswordChange(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleCancelPasswordChange = () => {
    setShowPasswordChange(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordError('');
  };

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
          <p className="text-muted-foreground">Your account details and activity overview.</p>
        </div>
        <HelpPanel pageId="settings" />
      </div>

      {/* Avatar hero section */}
      <div className="flex flex-col items-center gap-4 py-6">
        <div
          className={`relative h-[120px] w-[120px] rounded-full bg-gradient-to-br ${gradient.from} ${gradient.to} shadow-lg ring-4 ${gradient.ring} flex items-center justify-center`}
        >
          {/* Decorative inner pattern ring */}
          <div className="absolute inset-2 rounded-full border-2 border-white/20" />
          <div className="absolute inset-4 rounded-full border border-white/10" />
          <span className="relative text-white text-3xl font-bold tracking-wide select-none">
            {initials || 'U'}
          </span>
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{user.email.split('@')[0]}</p>
          <p className="text-sm text-muted-foreground">{user.email}</p>
          <div className="mt-2">
            <Badge variant={ROLE_BADGE_VARIANTS[user.role] || 'default'}>
              {ROLE_LABELS[user.role] || user.role}
            </Badge>
          </div>
        </div>
      </div>

      {/* User Info card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-muted-foreground" />
            User Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Email</dt>
              <dd className="mt-1 text-sm">{user.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Role</dt>
              <dd className="mt-1">
                <Badge variant={ROLE_BADGE_VARIANTS[user.role] || 'default'}>
                  {ROLE_LABELS[user.role] || user.role}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">User ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{user.id}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" />
                Member Since
              </dt>
              <dd className="mt-1 text-sm text-muted-foreground">
                {isDemoMode
                  ? 'Demo account'
                  : new Date().toLocaleDateString('en-AU', { year: 'numeric', month: 'long' })}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Organisation Info card - now editable */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-muted-foreground" />
              Organisation
            </CardTitle>
            {!isEditingOrg ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditingOrg(true)}
                title="Edit organisation details"
              >
                <Edit2 className="h-4 w-4 mr-2" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  disabled={isSaving}
                  title="Cancel editing"
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSaveOrg}
                  disabled={isSaving}
                  loading={isSaving}
                  title="Save changes"
                >
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Organisation Name</dt>
              {isEditingOrg ? (
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="mt-1 w-full rounded-md border px-3 py-2 text-sm bg-background"
                  placeholder="Enter organisation name"
                  autoFocus
                />
              ) : (
                <dd className="mt-1 text-sm">{organisation.name}</dd>
              )}
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Organisation ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{organisation.id}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Plan</dt>
              <dd className="mt-1">
                <Badge variant="default">Professional</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">ClearLearn</dt>
              <dd className="mt-1">
                <Badge
                  variant={organisation.learnModuleEnabled !== false ? 'success' : 'secondary'}
                >
                  {organisation.learnModuleEnabled !== false ? 'Enabled' : 'Disabled'}
                </Badge>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Security section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-muted-foreground" />
            Security
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                Last Login
              </dt>
              <dd className="mt-1 text-sm">
                {isDemoMode
                  ? 'Demo session'
                  : new Date().toLocaleString('en-AU', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Users className="h-3.5 w-3.5" />
                Active Sessions
              </dt>
              <dd className="mt-1 text-sm">1</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <KeyRound className="h-3.5 w-3.5" />
                Authentication
              </dt>
              <dd className="mt-1 text-sm">
                {isDemoMode ? 'Demo mode (no auth)' : 'JWT Bearer Token'}
              </dd>
            </div>
          </dl>
          <div className="pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPasswordChange(true)}
              disabled={isDemoMode}
              title={isDemoMode ? 'Not available in demo mode' : 'Change your password'}
            >
              <KeyRound className="h-4 w-4 mr-2" />
              Change Password
            </Button>
          </div>

          {/* Change Password Dialog */}
          {showPasswordChange && (
            <div
              ref={passwordDialogRef}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
              role="dialog"
              aria-modal="true"
              aria-label="Change password"
            >
              <Card className="w-full max-w-md mx-4">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-5 w-5" />
                    Change Password
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label htmlFor="current-password" className="block text-sm font-medium mb-1">
                      Current Password
                    </label>
                    <input
                      id="current-password"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                      }}
                      className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label htmlFor="new-password" className="block text-sm font-medium mb-1">
                      New Password
                    </label>
                    <input
                      id="new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                      }}
                      className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                      placeholder="Min 8 characters"
                    />
                  </div>
                  <div>
                    <label htmlFor="confirm-password" className="block text-sm font-medium mb-1">
                      Confirm New Password
                    </label>
                    <input
                      id="confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                      }}
                      className="w-full rounded-md border px-3 py-2 text-sm bg-background"
                    />
                  </div>
                  {passwordError && (
                    <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                      {passwordError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      variant="outline"
                      onClick={handleCancelPasswordChange}
                      disabled={changingPassword}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleChangePassword}
                      disabled={changingPassword}
                      loading={changingPassword}
                    >
                      Save Password
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Activity summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-muted-foreground" />
            Activity Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <Hash className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-2xl font-bold">{isDemoMode ? '42' : '--'}</p>
              <p className="text-xs text-muted-foreground mt-1">Recent Actions</p>
            </div>
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <FileCheck className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-2xl font-bold">{isDemoMode ? '6' : '--'}</p>
              <p className="text-xs text-muted-foreground mt-1">Periods Managed</p>
            </div>
            <div className="rounded-lg bg-muted/50 p-4 text-center">
              <AlertTriangle className="h-5 w-5 mx-auto text-muted-foreground mb-1" />
              <p className="text-2xl font-bold">{isDemoMode ? '3' : '--'}</p>
              <p className="text-xs text-muted-foreground mt-1">Alerts Handled</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sign Out button (non-demo only) */}
      {!isDemoMode && (
        <div className="flex justify-center pb-8">
          <Button variant="destructive" onClick={handleLogout}>
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      )}
    </div>
  );
}
