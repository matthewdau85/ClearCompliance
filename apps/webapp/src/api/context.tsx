/**
 * API Context
 *
 * Provides the API client across the application.
 *
 * @module @clearcompliance/webapp
 */

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { ApiClient, createDemoClient } from './client';

interface ApiContextValue {
  client: ApiClient;
}

const ApiContext = createContext<ApiContextValue | null>(null);

interface ApiProviderProps {
  children: ReactNode;
  organisationId?: string;
  userId?: string;
}

export function ApiProvider({
  children,
  organisationId,
  userId,
}: ApiProviderProps) {
  const client = useMemo(() => {
    // In production, these would come from auth context
    if (organisationId && userId) {
      return new ApiClient(organisationId, userId);
    }
    // Default to demo client for development
    return createDemoClient();
  }, [organisationId, userId]);

  return (
    <ApiContext.Provider value={{ client }}>
      {children}
    </ApiContext.Provider>
  );
}

export function useApiClient(): ApiClient {
  const context = useContext(ApiContext);
  if (!context) {
    throw new Error('useApiClient must be used within an ApiProvider');
  }
  return context.client;
}
