// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Main Application Component
 *
 * Sets up routing and providers including authentication and UX-Compliance contexts.
 * Page components are lazily loaded with React.lazy() and Suspense boundaries.
 *
 * @module @clearcompliance/webapp
 */

import { lazy, Suspense } from 'react';
import { BrowserRouter, HashRouter, Navigate, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from '@/components/layout/Layout';
import { ErrorBoundary, ToastProvider } from '@/components/shared';
import { TourProvider } from '@/components/tour/TourProvider';
import { ApiProvider } from '@/api/context';
import { AuthProvider } from '@/contexts/AuthContext';
import { PeriodProvider } from '@/contexts/PeriodContext';
import { TaxSpecProvider } from '@/contexts/TaxSpecContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ScrollToTop } from '@/components/shared/ScrollToTop';
import { RoleGuard } from '@/components/shared/RoleGuard';
import { PageSkeleton } from '@/components/shared/PageSkeleton';
import { DashboardSkeleton, TablePageSkeleton } from '@/components/shared/Skeleton';

// --- Lazy-loaded page components ---

// Auth pages (public)
const LoginPage = lazy(() =>
  import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const SignupPage = lazy(() =>
  import('./pages/auth/SignupPage').then((m) => ({ default: m.SignupPage })),
);
const MfaVerifyPage = lazy(() =>
  import('./pages/auth/MfaVerifyPage').then((m) => ({ default: m.MfaVerifyPage })),
);
const XeroCallbackPage = lazy(() =>
  import('./pages/auth/XeroCallbackPage').then((m) => ({ default: m.XeroCallbackPage })),
);

// Wizard
const StartupWizard = lazy(() =>
  import('./pages/wizard/StartupWizard').then((m) => ({ default: m.StartupWizard })),
);

// Dashboard
const Dashboard = lazy(() =>
  import('./pages/dashboard/Dashboard').then((m) => ({ default: m.Dashboard })),
);

// Table-heavy / data pages
const PeriodsPage = lazy(() =>
  import('./pages/periods/PeriodsPage').then((m) => ({ default: m.PeriodsPage })),
);
const PeriodDetailPage = lazy(() =>
  import('./pages/periods/PeriodDetailPage').then((m) => ({ default: m.PeriodDetailPage })),
);
const LedgerPage = lazy(() =>
  import('./pages/ledger/LedgerPage').then((m) => ({ default: m.LedgerPage })),
);
const AccountsPage = lazy(() =>
  import('./pages/accounts/AccountsPage').then((m) => ({ default: m.AccountsPage })),
);
const AlertsPage = lazy(() =>
  import('./pages/alerts/AlertsPage').then((m) => ({ default: m.AlertsPage })),
);
const ObligationsPage = lazy(() =>
  import('./pages/obligations/ObligationsPage').then((m) => ({ default: m.ObligationsPage })),
);
const AllocationsPage = lazy(() =>
  import('./pages/allocations/AllocationsPage').then((m) => ({ default: m.AllocationsPage })),
);
const SetAsidePage = lazy(() =>
  import('./pages/setaside/SetAsidePage').then((m) => ({ default: m.SetAsidePage })),
);
const ReconciliationPage = lazy(() =>
  import('./pages/reconciliation/ReconciliationPage').then((m) => ({
    default: m.ReconciliationPage,
  })),
);
const IncidentsPage = lazy(() =>
  import('./pages/incidents/IncidentsPage').then((m) => ({ default: m.IncidentsPage })),
);
const AuditPage = lazy(() =>
  import('./pages/audit/AuditPage').then((m) => ({ default: m.AuditPage })),
);
const EvidencePage = lazy(() =>
  import('./pages/evidence/EvidencePage').then((m) => ({ default: m.EvidencePage })),
);
const LearnPage = lazy(() =>
  import('./pages/learn/LearnPage').then((m) => ({ default: m.LearnPage })),
);
const TeamPage = lazy(() => import('./pages/team/TeamPage').then((m) => ({ default: m.TeamPage })));
const RegulatorTokensPage = lazy(() =>
  import('./pages/tokens/RegulatorTokensPage').then((m) => ({ default: m.RegulatorTokensPage })),
);

// Other pages (use PageSkeleton)
const BasPage = lazy(() => import('./pages/bas/BasPage').then((m) => ({ default: m.BasPage })));
const BasWorkflowPage = lazy(() =>
  import('./pages/workflow/BasWorkflowPage').then((m) => ({ default: m.BasWorkflowPage })),
);
const TaxCalculatorPage = lazy(() =>
  import('./pages/tax/TaxCalculatorPage').then((m) => ({ default: m.TaxCalculatorPage })),
);
const IntegrationsPage = lazy(() =>
  import('./pages/integrations/IntegrationsPage').then((m) => ({ default: m.IntegrationsPage })),
);
const PayToPage = lazy(() =>
  import('./pages/payto/PayToPage').then((m) => ({ default: m.PayToPage })),
);
const TrustAccountsPage = lazy(() =>
  import('./pages/trust/TrustAccountsPage').then((m) => ({ default: m.TrustAccountsPage })),
);
const AiPage = lazy(() => import('./pages/ai/AiPage').then((m) => ({ default: m.AiPage })));
const RegulatorPortalPage = lazy(() =>
  import('./pages/regulator/RegulatorPortalPage').then((m) => ({ default: m.RegulatorPortalPage })),
);
const SettingsPage = lazy(() =>
  import('./pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const ProfilePage = lazy(() =>
  import('./pages/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const AgentClientsPage = lazy(() =>
  import('./pages/agents/AgentClientsPage').then((m) => ({ default: m.AgentClientsPage })),
);
const BillingPage = lazy(() =>
  import('./pages/billing/BillingPage').then((m) => ({ default: m.BillingPage })),
);
const AtoMonitorPage = lazy(() =>
  import('./pages/monitor/AtoMonitorPage').then((m) => ({ default: m.AtoMonitorPage })),
);
const LegalPage = lazy(() =>
  import('./pages/legal/LegalPage').then((m) => ({ default: m.LegalPage })),
);
const HelpPage = lazy(() => import('./pages/help/HelpPage').then((m) => ({ default: m.HelpPage })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));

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
      staleTime: 30_000,
      gcTime: 300_000,
      retry: 1,
      refetchOnWindowFocus: true,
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
                        <Route
                          path="/login"
                          element={
                            <Suspense fallback={<PageSkeleton />}>
                              <LoginPage />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/signup"
                          element={
                            <Suspense fallback={<PageSkeleton />}>
                              <SignupPage />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/mfa-verify"
                          element={
                            <Suspense fallback={<PageSkeleton />}>
                              <MfaVerifyPage />
                            </Suspense>
                          }
                        />
                        <Route
                          path="/auth/xero/callback"
                          element={
                            <Suspense fallback={<PageSkeleton />}>
                              <XeroCallbackPage />
                            </Suspense>
                          }
                        />

                        {/* Public legal page — must be reachable from signup before auth
                            so users can read the Terms, Privacy Policy and Trial
                            Agreement they are asked to accept. */}
                        <Route
                          path="/legal"
                          element={
                            <Suspense fallback={<PageSkeleton />}>
                              <div className="min-h-screen bg-background px-4 py-8">
                                <LegalPage />
                              </div>
                            </Suspense>
                          }
                        />

                        {/* Wizard (protected, no Layout) */}
                        <Route
                          path="/wizard"
                          element={
                            <ProtectedRoute>
                              <Suspense fallback={<PageSkeleton />}>
                                <StartupWizard />
                              </Suspense>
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
                          <Route
                            index
                            element={
                              <Suspense fallback={<DashboardSkeleton />}>
                                <Dashboard />
                              </Suspense>
                            }
                          />
                          <Route
                            path="workflow"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <BasWorkflowPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="periods"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <PeriodsPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="periods/:periodId"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <PeriodDetailPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="ledger"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <LedgerPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="bas"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <BasPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="tax"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <TaxCalculatorPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="accounts"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <AccountsPage />
                              </Suspense>
                            }
                          />
                          {/* Single Set Aside screen (gap 4): the set-aside
                              idea was split across Allocations / Accounts /
                              Trust Accounts / PayTo / BAS. /allocations now
                              redirects here; the old page stays reachable
                              only via its own route for now. */}
                          <Route
                            path="set-aside"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <Suspense fallback={<TablePageSkeleton />}>
                                  <SetAsidePage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="allocations"
                            element={<Navigate to="/set-aside" replace />}
                          />
                          <Route
                            path="reconciliation"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN', 'AGENT']}>
                                <Suspense fallback={<TablePageSkeleton />}>
                                  <ReconciliationPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="payto"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <PayToPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="trust"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <TrustAccountsPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="evidence"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <EvidencePage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="integrations"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <IntegrationsPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="obligations"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <ObligationsPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="alerts"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <AlertsPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="incidents"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <IncidentsPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="ai"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <AiPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="learn"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <LearnPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="audit"
                            element={
                              <Suspense fallback={<TablePageSkeleton />}>
                                <AuditPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="regulator"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <RegulatorPortalPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="regulator/tokens"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <Suspense fallback={<TablePageSkeleton />}>
                                  <RegulatorTokensPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="settings"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <SettingsPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="profile"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <ProfilePage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="clients"
                            element={
                              <RoleGuard roles={['AGENT']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <AgentClientsPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="billing"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <BillingPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="team"
                            element={
                              <RoleGuard roles={['OWNER', 'ADMIN']}>
                                <Suspense fallback={<TablePageSkeleton />}>
                                  <TeamPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          <Route
                            path="monitor"
                            element={
                              <RoleGuard roles={['OWNER']}>
                                <Suspense fallback={<PageSkeleton />}>
                                  <AtoMonitorPage />
                                </Suspense>
                              </RoleGuard>
                            }
                          />
                          {/* /legal is served by the public top-level route above so
                              it is reachable before authentication (from signup). */}
                          <Route
                            path="help"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <HelpPage />
                              </Suspense>
                            }
                          />
                          <Route
                            path="*"
                            element={
                              <Suspense fallback={<PageSkeleton />}>
                                <NotFound />
                              </Suspense>
                            }
                          />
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
