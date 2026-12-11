// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, cleanup } from '@testing-library/react';
import { renderWithProviders } from '@/test-utils';

// Mock hooks
vi.mock('@/api/hooks/useIntegrations', () => ({
  useConnectors: vi.fn(),
  useIntegrations: vi.fn(),
  useCreateIntegration: vi.fn(),
  useUpdateIntegration: vi.fn(),
  useAuthorizeIntegration: vi.fn(),
  useSyncIntegration: vi.fn(),
  useDisconnectIntegration: vi.fn(),
}));

vi.mock('@/api/context', () => {
  // ApiProvider retains one client instance; a fresh object on every render
  // retriggers the integration tenant effect and creates an artificial loop.
  const client = {};
  return { useApiClient: vi.fn(() => client) };
});

import {
  useConnectors,
  useIntegrations,
  useCreateIntegration,
  useUpdateIntegration,
  useAuthorizeIntegration,
  useSyncIntegration,
  useDisconnectIntegration,
} from '@/api/hooks/useIntegrations';
import { IntegrationsPage } from './IntegrationsPage';

// This suite uses explicit Vitest imports; register RTL cleanup explicitly so
// earlier ADMIN renders cannot contaminate a read-only scenario.
afterEach(cleanup);

describe('IntegrationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mutation mocks
    vi.mocked(useCreateIntegration).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);
    vi.mocked(useUpdateIntegration).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);
    vi.mocked(useAuthorizeIntegration).mockReturnValue({
      mutateAsync: vi.fn(),
      mutate: vi.fn(),
      isPending: false,
    } as any);
    vi.mocked(useSyncIntegration).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);
    vi.mocked(useDisconnectIntegration).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as any);
  });

  it('renders page heading', () => {
    vi.mocked(useConnectors).mockReturnValue({
      data: { connectors: [] },
      isLoading: false,
    } as any);
    vi.mocked(useIntegrations).mockReturnValue({
      data: { integrations: [] },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<IntegrationsPage />);

    expect(screen.getByRole('heading', { name: 'Integrations', exact: true })).toBeInTheDocument();
  });

  it('shows loading state while fetching connectors', () => {
    vi.mocked(useConnectors).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as any);
    vi.mocked(useIntegrations).mockReturnValue({
      data: undefined,
      isLoading: true,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<IntegrationsPage />);

    expect(screen.getByText(/Loading connectors/i)).toBeInTheDocument();
  });

  it('renders connector cards grouped by category', () => {
    vi.mocked(useConnectors).mockReturnValue({
      data: {
        connectors: [
          {
            type: 'XERO',
            name: 'Xero',
            category: 'ACCOUNTING_SOFTWARE',
            description: 'Connect to Xero',
            version: '1.0.0',
            authMethod: 'OAUTH2',
            capabilities: {},
          },
          {
            type: 'ANZ_BANK',
            name: 'ANZ Bank',
            category: 'BANK_FEED',
            description: 'Connect to ANZ',
            version: '1.0.0',
            authMethod: 'OAUTH2',
            capabilities: {},
          },
        ],
      },
      isLoading: false,
    } as any);
    vi.mocked(useIntegrations).mockReturnValue({
      data: { integrations: [] },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<IntegrationsPage />);

    expect(
      screen.getByRole('heading', { name: 'Accounting Software', exact: true }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bank Feeds', exact: true })).toBeInTheDocument();
    expect(screen.getByText('Xero')).toBeInTheDocument();
    expect(screen.getByText('ANZ Bank')).toBeInTheDocument();
  });

  it('disables Connect button in read-only mode', () => {
    vi.mocked(useConnectors).mockReturnValue({
      data: {
        connectors: [
          {
            type: 'XERO',
            name: 'Xero',
            category: 'ACCOUNTING_SOFTWARE',
            description: 'Connect to Xero',
            version: '1.0.0',
            authMethod: 'OAUTH2',
            capabilities: {},
          },
        ],
      },
      isLoading: false,
    } as any);
    vi.mocked(useIntegrations).mockReturnValue({
      data: { integrations: [] },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    // Render with read-only user
    const readOnlyUser = {
      id: 'u1',
      email: 'regulator@test.com',
      role: 'REGULATOR_READONLY' as const,
      organisationId: 'org-1',
    };
    renderWithProviders(<IntegrationsPage />, { user: readOnlyUser });

    // Get all Connect buttons and check they're all disabled
    const connectButtons = screen.getAllByRole('button', { name: 'Connect' });
    expect(connectButtons.length).toBeGreaterThan(0);
    connectButtons.forEach((button) => {
      expect(button).toBeDisabled();
    });
  });

  it('shows connected integration with status badge', () => {
    vi.mocked(useConnectors).mockReturnValue({
      data: { connectors: [] },
      isLoading: false,
    } as any);
    vi.mocked(useIntegrations).mockReturnValue({
      data: {
        integrations: [
          {
            id: 'int-1',
            connectorType: 'XERO',
            displayName: 'Xero Accounting',
            status: 'CONNECTED',
            lastSyncAt: '2026-02-01T10:00:00Z',
            syncCount: 5,
          },
        ],
      },
      isLoading: false,
      refetch: vi.fn(),
    } as any);

    renderWithProviders(<IntegrationsPage />);

    expect(screen.getByText('Xero Accounting')).toBeInTheDocument();
    expect(screen.getByText('Connected')).toBeInTheDocument();
  });
});
