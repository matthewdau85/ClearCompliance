/**
 * Main Application Component
 *
 * Sets up routing and providers including authentication and UX-Compliance contexts.
 *
 * @module @clearcompliance/webapp
 */

import { BrowserRouter, HashRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from '@/components/layout/Layout';
import { ErrorBoundary, ToastProvider } from '@/components/shared';
import { TourProvider } from '@/components/tour/TourProvider';
import { ApiProvider } from '@/api/context';
import { AuthProvider } from '@/contexts/AuthContext';
import { PeriodProvider } from '@/contexts/PeriodContext';
import { TaxSpecProvider } from '@/contexts/TaxSpecContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { MfaVerifyPage } from '@/pages/auth/MfaVerifyPage';
import { XeroCallbackPage } from '@/pages/auth/XeroCallbackPage';
import { StartupWizard } from '@/pages/wizard/StartupWizard';
import { Dashboard } from '@/pages/dashboard/Dashboard';
import { PeriodsPage } from '@/pages/periods/PeriodsPage';
import { PeriodDetailPage } from '@/pages/periods/PeriodDetailPage';
import { LedgerPage } from '@/pages/ledger/LedgerPage';
import { EvidencePage } from '@/pages/evidence/EvidencePage';
import { IntegrationsPage } from '@/pages/integrations/IntegrationsPage';
import { ObligationsPage } from '@/pages/obligations/ObligationsPage';
import { AlertsPage } from '@/pages/alerts/AlertsPage';
import { IncidentsPage } from '@/pages/incidents/IncidentsPage';
import { BasPage } from '@/pages/bas/BasPage';
import { AiPage } from '@/pages/ai/AiPage';
import { LearnPage } from '@/pages/learn/LearnPage';
import { AuditPage } from '@/pages/audit/AuditPage';
import { RegulatorPortalPage } from '@/pages/regulator/RegulatorPortalPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { HelpPage } from '@/pages/help/HelpPage';
import { TaxCalculatorPage } from '@/pages/tax/TaxCalculatorPage';
import { AccountsPage } from '@/pages/accounts/AccountsPage';
import { RegulatorTokensPage } from '@/pages/tokens/RegulatorTokensPage';
import { AllocationsPage } from '@/pages/allocations/AllocationsPage';
import { ReconciliationPage } from '@/pages/reconciliation/ReconciliationPage';
import { PayToPage } from '@/pages/payto/PayToPage';
import { TrustAccountsPage } from '@/pages/trust/TrustAccountsPage';
import { AgentClientsPage } from '@/pages/agents/AgentClientsPage';
import { BillingPage } from '@/pages/billing/BillingPage';
import { TeamPage } from '@/pages/team/TeamPage';
import { BasWorkflowPage } from '@/pages/workflow/BasWorkflowPage';
import { AtoMonitorPage } from '@/pages/monitor/AtoMonitorPage';
import { LegalPage } from '@/pages/legal/LegalPage';
import { NotFound } from '@/pages/NotFound';
import { ScrollToTop } from '@/components/shared/ScrollToTop';
import { RoleGuard } from '@/components/shared/RoleGuard';

// Capacitor native platforms (iOS/Android) use file:// or capacitor:// protocol
// which doesn't support the History API. Use HashRouter for native, BrowserRouter for web/desktop.
const _win = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : null;
const _cap = _win?.Capacitor as { isNativePlatform?: () => boolean } | undefined;
const isNativeMobile = typeof _cap?.isNativePlatform === 'function' && _cap.isNativePlatform();

const Router = isNativeMobile ? HashRouter : BrowserRouter;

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
        <AuthProvider>
          <ApiProvider>
            <PeriodProvider>
              <TaxSpecProvider>
                <ToastProvider>
                  <Router>
                    <ScrollToTop />
                    <TourProvider>
                      <Routes>
                        {/* Public routes */}
                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/signup" element={<SignupPage />} />
                        <Route path="/mfa-verify" element={<MfaVerifyPage />} />
                        <Route path="/auth/xero/callback" element={<XeroCallbackPage />} />

                        {/* Wizard (protected, no Layout) */}
                        <Route
                          path="/wizard"
                          element={
                            <ProtectedRoute>
                              <StartupWizard />
                            </ProtectedRoute>
                          }
                        />

                        {/* Protected routes with Layout */}
                        <Route
                          path="/"
                          element={
                            <ProtectedRoute>
                              <Layout />
                            </ProtectedRoute>
                          }
                        >
                          <Route index element={<Dashboard />} />
                          <Route path="workflow" element={<BasWorkflowPage />} />
                          <Route path="periods" element={<PeriodsPage />} />
                          <Route path="periods/:periodId" element={<PeriodDetailPage />} />
                          <Route path="ledger" element={<LedgerPage />} />
                          <Route path="bas" element={<BasPage />} />
                          <Route path="tax" element={<TaxCalculatorPage />} />
                          <Route path="accounts" element={<AccountsPage />} />
                          <Route
                            path="allocations"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <AllocationsPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="reconciliation"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN', 'AGENT']}>
                                <ReconciliationPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="payto"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <PayToPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="trust"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <TrustAccountsPage />
                              </RoleGuard>
                            }
                          />
                          <Route path="evidence" element={<EvidencePage />} />
                          <Route
                            path="integrations"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <IntegrationsPage />
                              </RoleGuard>
                            }
                          />
                          <Route path="obligations" element={<ObligationsPage />} />
                          <Route path="alerts" element={<AlertsPage />} />
                          <Route path="incidents" element={<IncidentsPage />} />
                          <Route path="ai" element={<AiPage />} />
                          <Route path="learn" element={<LearnPage />} />
                          <Route path="audit" element={<AuditPage />} />
                          <Route path="regulator" element={<RegulatorPortalPage />} />
                          <Route
                            path="regulator/tokens"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <RegulatorTokensPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="settings"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <SettingsPage />
                              </RoleGuard>
                            }
                          />
                          <Route path="profile" element={<ProfilePage />} />
                          <Route
                            path="clients"
                            element={
                              <RoleGuard roles={['AGENT']}>
                                <AgentClientsPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="billing"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <BillingPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="team"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <TeamPage />
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="monitor"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <AtoMonitorPage />
                              </RoleGuard>
                            }
                          />
                          <Route path="legal" element={<LegalPage />} />
                          <Route path="help" element={<HelpPage />} />
                          <Route path="*" element={<NotFound />} />
                        </Route>
                      </Routes>
                    </TourProvider>
                  </Router>
                </ToastProvider>
              </TaxSpecProvider>
            </PeriodProvider>
          </ApiProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
