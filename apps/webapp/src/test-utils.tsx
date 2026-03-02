// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { type ReactElement, type ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider, type User, type Organisation, type Tenant } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/shared/Toast';

const defaultUser: User = {
  id: 'test-user-1',
  email: 'test@clearcompliance.com',
  role: 'ADMIN',
  organisationId: 'test-org-1',
};

const defaultOrganisation: Organisation = {
  id: 'test-org-1',
  name: 'Test Organisation',
};

const defaultTenant: Tenant = {
  id: 'test-tenant-1',
  name: 'Test Tenant',
};

interface WrapperOptions {
  user?: User;
  organisation?: Organisation;
  tenant?: Tenant;
  initialEntries?: string[];
}

function createWrapper({
  user = defaultUser,
  organisation = defaultOrganisation,
  tenant = defaultTenant,
  initialEntries = ['/'],
}: WrapperOptions = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={initialEntries}>
          <ToastProvider>
            <AuthProvider user={user} organisation={organisation} tenant={tenant}>
              {children}
            </AuthProvider>
          </ToastProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );
  };
}

export function renderWithProviders(
  ui: ReactElement,
  options?: WrapperOptions & Omit<RenderOptions, 'wrapper'>,
) {
  const { user, organisation, tenant, initialEntries, ...renderOptions } = options ?? {};
  return render(ui, {
    wrapper: createWrapper({ user, organisation, tenant, initialEntries }),
    ...renderOptions,
  });
}

export { defaultUser, defaultOrganisation, defaultTenant };
