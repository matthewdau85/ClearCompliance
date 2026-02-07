/**
 * Settings Page
 *
 * Organisation, user profile, and application settings.
 *
 * @module @clearcompliance/webapp
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useAuth } from '@/contexts/AuthContext';

const roleLabels: Record<string, string> = {
  OWNER: 'Owner',
  ADMIN: 'Administrator',
  MEMBER: 'Member',
  REGULATOR_READONLY: 'Regulator (Read-only)',
  SYSTEM: 'System',
};

const roleBadgeVariants: Record<string, 'default' | 'secondary' | 'success' | 'warning'> = {
  OWNER: 'success',
  ADMIN: 'default',
  MEMBER: 'secondary',
  REGULATOR_READONLY: 'warning',
  SYSTEM: 'default',
};

export function SettingsPage() {
  const { user, organisation, tenant } = useAuth();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your organisation, profile, and application preferences.
        </p>
      </div>

      {/* Organisation */}
      <Card>
        <CardHeader>
          <CardTitle>Organisation</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Name</dt>
              <dd className="mt-1 text-sm">{organisation.name}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Organisation ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{organisation.id}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Tenant</dt>
              <dd className="mt-1 text-sm">{tenant.name}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* User Profile */}
      <Card>
        <CardHeader>
          <CardTitle>User Profile</CardTitle>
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
                <Badge variant={roleBadgeVariants[user.role] || 'default'}>
                  {roleLabels[user.role] || user.role}
                </Badge>
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">User ID</dt>
              <dd className="mt-1 text-sm font-mono text-xs">{user.id}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Application */}
      <Card>
        <CardHeader>
          <CardTitle>Application</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Version</dt>
              <dd className="mt-1 text-sm">1.1.0</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">API Endpoint</dt>
              <dd className="mt-1 text-sm font-mono text-xs">/v1</dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
