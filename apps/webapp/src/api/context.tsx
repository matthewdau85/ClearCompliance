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

interface ApiContextValue {
  client: ApiClient;
}

const ApiContext = createContext<ApiContextValue | null>(null);

interface ApiProviderProps {
  children: ReactNode;
  organisationId?: string;
  userId?: string;
}

export function ApiProvider({ children, organisationId, userId }: ApiProviderProps) {
  const client = useMemo(() => {
    const token = localStorage.getItem('cc_access_token');

    if (token) {
      const c = new ApiClient();
      c.setToken(token);
      return c;
    }

    // Fallback to demo client for development
    if (organisationId && userId) {
      return new ApiClient(organisationId, userId);
    }
    return new DemoApiClient();
  }, [organisationId, userId]);

  return <ApiContext.Provider value={{ client }}>{children}</ApiContext.Provider>;
}

export function useApiClient(): ApiClient {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiClient must be used within an ApiProvider');
  }
  return context.client;
}
