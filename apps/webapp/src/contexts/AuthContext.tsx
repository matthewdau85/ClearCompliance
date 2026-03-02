// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Auth Context
 *
 * Manages user authentication state with JWT tokens.
 * Falls back to demo mode when VITE_DEMO_MODE is set or no tokens exist.
 * Provides capability checks for role-based access control.
 *
 * @module @clearcompliance/webapp
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { ApiClient, isMfaRequired } from '@/api/client';
import type { AuthResponse } from '@/api/client';

export type Role = 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY' | 'SYSTEM';

export type OrganisationType = 'CUSTOMER' | 'AGENT';

export interface User {
  id: string;
  email: string;
  role: Role;
  organisationId: string;
}

export interface Organisation {
  id: string;
  name: string;
  organisationType?: OrganisationType;
  abn?: string | null;
  acn?: string | null;
  learnModuleEnabled?: boolean;
  wizardCompletedAt?: string | null;
  accessLevel?: string | null;
  prototypeMode?: boolean;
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
  AGENT_CLIENT_GRANT: 'agent:client:grant',
  AGENT_CLIENT_REVOKE: 'agent:client:revoke',
  AGENT_CLIENT_UPDATE: 'agent:client:update',
  AGENT_CLIENT_READ: 'agent:client:read',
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
  AGENT: new Set(Object.values(Action)), // Tax agents have full access to client orgs
  REGULATOR_READONLY: new Set([
    Action.PERIOD_READ,
    Action.LEDGER_READ,
    Action.EVIDENCE_READ,
    Action.AUDIT_READ,
  ]),
  SYSTEM: new Set(Object.values(Action)),
};

export interface MfaPendingState {
  mfaSessionToken: string;
  mfaMethod: 'TOTP' | 'WEBAUTHN';
}

interface AuthContextValue {
  user: User;
  organisation: Organisation;
  tenant: Tenant;
  isAuthenticated: boolean;
  isLoading: boolean;
  isReadOnly: boolean;
  isDemoMode: boolean;
  shouldShowWizard: boolean;
  mfaPending: MfaPendingState | null;
  /** Minutes remaining before the access token expires (null if no token/demo) */
  tokenExpiryMinutes: number | null;
  canPerform: (action: ActionType) => boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    orgName: string,
    email: string,
    password: string,
    name?: string,
    acceptTerms?: boolean,
  ) => Promise<void>;
  logout: () => void;
  completeMfaLogin: (authResult: AuthResponse) => void;
  clearMfaPending: () => void;
  switchOrganisation: (targetOrgId: string) => Promise<void>;
  startXeroAuth: (mode: 'login' | 'signup') => Promise<void>;
  togglePrototypeMode: () => Promise<void>;
}

/** Parse JWT exp claim without external library */
function getTokenExpiry(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Storage keys
const TOKEN_KEY = 'cc_access_token';
const REFRESH_KEY = 'cc_refresh_token';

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
  learnModuleEnabled: true,
  wizardCompletedAt: new Date().toISOString(),
};

const isDemoModeEnv = import.meta.env.VITE_DEMO_MODE === 'true';

interface AuthProviderProps {
  children: ReactNode;
  /** Override user for testing */
  user?: User;
  /** Override organisation for testing */
  organisation?: Organisation;
  /** Override tenant for testing */
  tenant?: Tenant;
}

export function AuthProvider({
  children,
  user: userOverride,
  organisation: orgOverride,
}: AuthProviderProps) {
  const [user, setUser] = useState<User>(userOverride ?? DEMO_USER);
  const [organisation, setOrganisation] = useState<Organisation>(orgOverride ?? DEMO_ORGANISATION);
  const [isAuthenticated, setIsAuthenticated] = useState(!!userOverride || false);
  const [isLoading, setIsLoading] = useState(!userOverride);
  const [isDemoMode, setIsDemoMode] = useState(userOverride ? false : isDemoModeEnv);
  const [shouldShowWizard, setShouldShowWizard] = useState(false);
  const [mfaPending, setMfaPending] = useState<MfaPendingState | null>(null);
  const [tokenExpiryMinutes, setTokenExpiryMinutes] = useState<number | null>(null);
  const expiryTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Track token expiry and update minutes remaining every 30 seconds
  useEffect(() => {
    if (expiryTimerRef.current) clearInterval(expiryTimerRef.current);

    const updateExpiry = () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token || isDemoMode) {
        setTokenExpiryMinutes(null);
        return;
      }
      const exp = getTokenExpiry(token);
      if (!exp) {
        setTokenExpiryMinutes(null);
        return;
      }
      const remainingMs = exp * 1000 - Date.now();
      setTokenExpiryMinutes(Math.max(0, Math.floor(remainingMs / 60000)));
    };

    updateExpiry();
    expiryTimerRef.current = setInterval(updateExpiry, 30_000);

    return () => {
      if (expiryTimerRef.current) clearInterval(expiryTimerRef.current);
    };
  }, [isAuthenticated, isDemoMode]);

  const tenant: Tenant = useMemo(
    () => ({ id: organisation.id, name: organisation.name }),
    [organisation],
  );

  // Try to restore session from stored tokens on mount
  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      const refreshTokenStored = localStorage.getItem(REFRESH_KEY);

      if (!token) {
        // No token — check demo mode
        if (isDemoModeEnv) {
          setIsDemoMode(true);
          setIsAuthenticated(true);
        }
        setIsLoading(false);
        return;
      }

      try {
        const client = new ApiClient();
        client.setToken(token);
        const result = await client.getMe();
        const restoredRole = result.user.role as Role;
        setUser({
          id: result.user.id,
          email: result.user.email,
          role: restoredRole,
          organisationId: result.user.organisationId,
        });
        setOrganisation({
          id: result.organisation.id,
          name: result.organisation.name,
          learnModuleEnabled: result.organisation.learnModuleEnabled,
          wizardCompletedAt: result.organisation.wizardCompletedAt,
          prototypeMode: result.organisation.prototypeMode,
        });
        setIsAuthenticated(true);
        // OWNER can opt into prototype/demo mode; non-owner always uses production
        setIsDemoMode(restoredRole === 'OWNER' && !!result.organisation.prototypeMode);
        setShouldShowWizard(!result.organisation.wizardCompletedAt);
      } catch {
        // Token expired — try refresh
        if (refreshTokenStored) {
          try {
            const refreshClient = new ApiClient();
            const refreshResult = await refreshClient.refreshToken(refreshTokenStored);
            localStorage.setItem(TOKEN_KEY, refreshResult.accessToken);

            refreshClient.setToken(refreshResult.accessToken);
            const result = await refreshClient.getMe();
            const refreshedRole = result.user.role as Role;
            setUser({
              id: result.user.id,
              email: result.user.email,
              role: refreshedRole,
              organisationId: result.user.organisationId,
            });
            setOrganisation({
              id: result.organisation.id,
              name: result.organisation.name,
              learnModuleEnabled: result.organisation.learnModuleEnabled,
              wizardCompletedAt: result.organisation.wizardCompletedAt,
              prototypeMode: result.organisation.prototypeMode,
            });
            setIsAuthenticated(true);
            // OWNER can opt into prototype/demo mode; non-owner always uses production
            setIsDemoMode(refreshedRole === 'OWNER' && !!result.organisation.prototypeMode);
            setShouldShowWizard(!result.organisation.wizardCompletedAt);
          } catch {
            // Refresh failed — clear tokens
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(REFRESH_KEY);
            if (isDemoModeEnv) {
              setIsDemoMode(true);
              setIsAuthenticated(true);
            }
          }
        } else {
          localStorage.removeItem(TOKEN_KEY);
          if (isDemoModeEnv) {
            setIsDemoMode(true);
            setIsAuthenticated(true);
          }
        }
      }
      setIsLoading(false);
    };

    restoreSession();
  }, []);

  const handleAuthResult = useCallback((result: AuthResponse, isSignup: boolean) => {
    localStorage.setItem(TOKEN_KEY, result.tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, result.tokens.refreshToken);
    const loginRole = result.user.role as Role;
    setUser({
      id: result.user.id,
      email: result.user.email,
      role: loginRole,
      organisationId: result.user.organisationId,
    });
    setOrganisation({
      id: result.organisation.id,
      name: result.organisation.name,
      learnModuleEnabled: result.organisation.learnModuleEnabled,
      wizardCompletedAt: result.organisation.wizardCompletedAt,
      prototypeMode: result.organisation.prototypeMode,
    });
    setIsAuthenticated(true);
    // OWNER can opt into prototype/demo mode; non-owner always uses production
    setIsDemoMode(loginRole === 'OWNER' && !!result.organisation.prototypeMode);
    setShouldShowWizard(isSignup || !result.organisation.wizardCompletedAt);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      try {
        const client = new ApiClient();
        const result = await client.login(email, password);

        if (isMfaRequired(result)) {
          setMfaPending({
            mfaSessionToken: result.mfaSessionToken,
            mfaMethod: result.mfaMethod,
          });
          return;
        }

        handleAuthResult(result, false);
      } catch (err) {
        // In demo mode, fall back to demo auth when API is unreachable
        if (isDemoModeEnv) {
          setUser(DEMO_USER);
          setOrganisation(DEMO_ORGANISATION);
          setIsAuthenticated(true);
          setIsDemoMode(true);
          setShouldShowWizard(false);
          return;
        }
        throw err;
      }
    },
    [handleAuthResult],
  );

  const completeMfaLogin = useCallback(
    (authResult: AuthResponse) => {
      setMfaPending(null);
      handleAuthResult(authResult, false);
    },
    [handleAuthResult],
  );

  const clearMfaPending = useCallback(() => {
    setMfaPending(null);
  }, []);

  const signup = useCallback(
    async (
      orgName: string,
      email: string,
      password: string,
      name?: string,
      acceptTerms?: boolean,
    ) => {
      const client = new ApiClient();
      const result = await client.signup(orgName, email, password, name, acceptTerms);
      handleAuthResult(result, true);
    },
    [handleAuthResult],
  );

  const logout = useCallback(() => {
    const refreshTokenStored = localStorage.getItem(REFRESH_KEY);
    if (refreshTokenStored) {
      const client = new ApiClient();
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) client.setToken(token);
      client.logout(refreshTokenStored).catch(() => {});
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    setUser(DEMO_USER);
    setOrganisation(DEMO_ORGANISATION);
    setIsAuthenticated(false);
    setIsDemoMode(false);
    setShouldShowWizard(false);
    setMfaPending(null);
  }, []);

  const switchOrganisation = useCallback(async (targetOrgId: string) => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) throw new Error('No access token');

    const client = new ApiClient();
    client.setToken(token);

    // Get new JWT with target org context
    const result = await client.switchOrganisation(targetOrgId);

    // Store new token
    localStorage.setItem(TOKEN_KEY, result.accessToken);

    // Fetch updated user/org info with new token
    client.setToken(result.accessToken);
    const meResult = await client.getMe();
    const switchedRole = meResult.user.role as Role;

    setUser({
      id: meResult.user.id,
      email: meResult.user.email,
      role: switchedRole,
      organisationId: meResult.user.organisationId,
    });
    setOrganisation({
      id: meResult.organisation.id,
      name: meResult.organisation.name,
      learnModuleEnabled: meResult.organisation.learnModuleEnabled,
      wizardCompletedAt: meResult.organisation.wizardCompletedAt,
      prototypeMode: meResult.organisation.prototypeMode,
    });
    setIsDemoMode(switchedRole === 'OWNER' && !!meResult.organisation.prototypeMode);
  }, []);

  const startXeroAuth = useCallback(async (mode: 'login' | 'signup') => {
    const client = new ApiClient();
    const redirectUri = `${window.location.origin}/auth/xero/callback`;
    const result = await client.startXeroAuth(mode, redirectUri);

    // Store mode and state in sessionStorage for callback page
    sessionStorage.setItem('xero_auth_mode', mode);
    sessionStorage.setItem('xero_auth_state', result.state);

    // Redirect to Xero
    window.location.href = result.authorizationUrl;
  }, []);

  const togglePrototypeMode = useCallback(async () => {
    if (user.role !== 'OWNER') return;

    const newMode = !isDemoMode;

    // Always use a real ApiClient to persist the toggle (not the demo client)
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
      const realClient = new ApiClient();
      realClient.setToken(token);
      await realClient.updateOrgSettings({ prototypeMode: newMode });
    }

    setOrganisation((prev) => ({ ...prev, prototypeMode: newMode }));
    setIsDemoMode(newMode);

    // Reload to reinitialize the correct API client
    window.location.reload();
  }, [user.role, isDemoMode]);

  const isReadOnly = user.role === 'REGULATOR_READONLY';

  const canPerform = useCallback(
    (action: ActionType): boolean => {
      const capabilities = CAPABILITY_MAP[user.role];
      return capabilities?.has(action) ?? false;
    },
    [user.role],
  );

  const value: AuthContextValue = useMemo(
    () => ({
      user,
      organisation,
      tenant,
      isAuthenticated,
      isLoading,
      isReadOnly,
      isDemoMode,
      shouldShowWizard,
      mfaPending,
      tokenExpiryMinutes,
      canPerform,
      login,
      signup,
      logout,
      completeMfaLogin,
      clearMfaPending,
      switchOrganisation,
      startXeroAuth,
      togglePrototypeMode,
    }),
    [
      user,
      organisation,
      tenant,
      isAuthenticated,
      isLoading,
      isReadOnly,
      isDemoMode,
      shouldShowWizard,
      mfaPending,
      tokenExpiryMinutes,
      canPerform,
      login,
      signup,
      logout,
      completeMfaLogin,
      clearMfaPending,
      switchOrganisation,
      startXeroAuth,
      togglePrototypeMode,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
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
