/**
 * Main Application Component
 *
 * Sets up routing and providers.
 *
 * @module @clearcompliance/webapp
 */

import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from '@/components/layout/Layout';
import { ErrorBoundary, ToastProvider } from '@/components/shared';
import { ApiProvider } from '@/api/context';
import { Dashboard } from '@/pages/dashboard/Dashboard';
import { PeriodsPage } from '@/pages/periods/PeriodsPage';
import { PeriodDetailPage } from '@/pages/periods/PeriodDetailPage';
import { LedgerPage } from '@/pages/ledger/LedgerPage';
import { EvidencePage } from '@/pages/evidence/EvidencePage';
import { IntegrationsPage } from '@/pages/integrations/IntegrationsPage';
import { NotFound } from '@/pages/NotFound';

// Create a React Query client with error handling
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ApiProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<Layout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="periods" element={<PeriodsPage />} />
                  <Route path="periods/:periodId" element={<PeriodDetailPage />} />
                  <Route path="ledger" element={<LedgerPage />} />
                  <Route path="evidence" element={<EvidencePage />} />
                  <Route path="integrations" element={<IntegrationsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </ApiProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
