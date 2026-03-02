// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * API Context
 *
 * Provides the API client across the application.
 * Uses JWT token from AuthContext when available, falls back to demo headers.
 *
 * @module @clearcompliance/webapp
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ApiClient } from './client';
import { DemoApiClient } from './demoClient';
import { useAuth } from '@/contexts/AuthContext';

interface ApiContextValue {
  client: ApiClient;
}

const ApiContext = createContext<ApiContextValue | null>(null);

export function ApiProvider({ children }: { children: ReactNode }) {
  const { user, organisation, isDemoMode, isAuthenticated } = useAuth();

  const client = useMemo(() => {
    // Demo mode — return static demo client
    if (isDemoMode) {
      return new DemoApiClient();
    }

    // Authenticated — create API client with current token + refresh token
    const token = localStorage.getItem('cc_access_token');
    if (token && isAuthenticated) {
      const c = new ApiClient();
      c.setToken(token);
      const refreshToken = localStorage.getItem('cc_refresh_token');
      if (refreshToken) {
        c.setRefreshToken(refreshToken);
        c.setOnTokenRefreshed((newToken) => {
          localStorage.setItem('cc_access_token', newToken);
        });
      }
      return c;
    }

    // Fallback to demo client
    return new DemoApiClient();
    // Re-create client whenever user or org changes (login, switch org, logout)
  }, [user.id, organisation.id, isDemoMode, isAuthenticated]);

  return <ApiContext.Provider value={{ client }}>{children}</ApiContext.Provider>;
}

export function useApiClient(): ApiClient {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiClient must be used within an ApiProvider');
  }
  return context.client;
}
