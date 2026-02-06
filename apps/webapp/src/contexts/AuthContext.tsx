/**
 * Auth Context (UX-C8)
 *
 * Manages user authentication state and read-only mode enforcement.
 * Provides capability checks for role-based access control.
 *
 * @module @clearcompliance/webapp
 */

import { createContext, useContext, type ReactNode } from 'react';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER' | 'REGULATOR_READONLY' | 'SYSTEM';

export interface User {
  id: string;
  email: string;
  role: Role;
  organisationId: string;
}

export interface Organisation {
  id: string;
  name: string;
}

export interface Tenant {
  id: string;
  name: string;
}

// Actions that can be performed in the system
export const Action = {
  PERIOD_CREATE: 'period:create',
  PERIOD_READ: 'period:read',
  PERIOD_LOCK: 'period:lock',
  PERIOD_REOPEN: 'period:reopen',
  LEDGER_CREATE: 'ledger:create',
  LEDGER_READ: 'ledger:read',
  EVIDENCE_GENERATE: 'evidence:generate',
  EVIDENCE_READ: 'evidence:read',
  AUDIT_READ: 'audit:read',
} as const;

export type ActionType = (typeof Action)[keyof typeof Action];

// Capability map - which roles can perform which actions
const CAPABILITY_MAP: Record<Role, Set<ActionType>> = {
  OWNER: new Set(Object.values(Action)),
  ADMIN: new Set(Object.values(Action)),
  MEMBER: new Set([
    Action.PERIOD_READ,
    Action.LEDGER_CREATE,
    Action.LEDGER_READ,
    Action.EVIDENCE_READ,
    Action.AUDIT_READ,
  ]),
  REGULATOR_READONLY: new Set([
    Action.PERIOD_READ,
    Action.LEDGER_READ,
    Action.EVIDENCE_READ,
    Action.AUDIT_READ,
  ]),
  SYSTEM: new Set(Object.values(Action)),
};

interface AuthContextValue {
  user: User;
  organisation: Organisation;
  tenant: Tenant;
  isReadOnly: boolean;
  canPerform: (action: ActionType) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Demo user for development
const DEMO_USER: User = {
  id: 'demo_user_admin',
  email: 'admin@demo.clearcompliance.local',
  role: 'ADMIN',
  organisationId: 'demo_org_clearcompliance_v1',
};

const DEMO_ORGANISATION: Organisation = {
  id: 'demo_org_clearcompliance_v1',
  name: 'ClearCompliance Demo Pty Ltd',
};

const DEMO_TENANT: Tenant = {
  id: 'demo_org_clearcompliance_v1',
  name: 'ClearCompliance Demo',
};

interface AuthProviderProps {
  children: ReactNode;
  user?: User;
  organisation?: Organisation;
  tenant?: Tenant;
}

export function AuthProvider({
  children,
  user = DEMO_USER,
  organisation = DEMO_ORGANISATION,
  tenant = DEMO_TENANT,
}: AuthProviderProps) {
  const isReadOnly = user.role === 'REGULATOR_READONLY';

  const canPerform = (action: ActionType): boolean => {
    const capabilities = CAPABILITY_MAP[user.role];
    return capabilities?.has(action) ?? false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        organisation,
        tenant,
        isReadOnly,
        canPerform,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useIsReadOnly() {
  const { isReadOnly } = useAuth();
  return isReadOnly;
}

export function useCanPerform(action: ActionType) {
  const { canPerform } = useAuth();
  return canPerform(action);
}
