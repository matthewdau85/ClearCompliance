// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared Components
 *
 * @module @clearcompliance/webapp
 */

export { ErrorBoundary } from './ErrorBoundary';
export { ToastProvider, useToast } from './Toast';
export {
  Skeleton,
  SkeletonText,
  SkeletonCard,
  SkeletonTable,
  SkeletonStatCard,
  DashboardSkeleton,
  TablePageSkeleton,
} from './Skeleton';
export { DemoBanner, DemoWatermark, isDemoMode } from './DemoBanner';
export { SimulationBanner, SimulatedBadge } from './SimulationBanner';
export { DemoGuide, markStepComplete } from './DemoGuide';
export { ReadOnlyBanner } from './ReadOnlyBanner';
export {
  IrreversibleActionModal,
  type ActionScope,
  type IrreversibleActionModalProps,
} from './IrreversibleActionModal';
export { HelpPanel, HELP_CONTENT, type HelpContent } from './HelpPanel';
export {
  ComplianceAlert,
  ComplianceAlertList,
  type ComplianceAlertProps,
  type ComplianceRule,
  type AlertEvidence,
  type AlertSeverity,
} from './ComplianceAlert';
export {
  PeriodStateMachine,
  type PeriodStateMachineProps,
  type StateTransition,
  type ReconciliationVariance as FSMVariance,
} from '../period/PeriodStateMachine';
export { NextActionsWidget } from '../dashboard/NextActionsWidget';
export { ATOBanner, type ATOBannerVariant } from './ATOBanner';
export { LegalDisclaimer, ATO_PAGE_CONTEXT, getAtoPageContext } from './LegalDisclaimer';
export { DetailPanel, DetailRow } from './DetailPanel';
export { DesktopOnlyBanner } from './DesktopOnlyBanner';
export { ScrollToTop } from './ScrollToTop';
export { PageSkeleton } from './PageSkeleton';
export { ApiErrorBoundary } from './ApiErrorBoundary';
export { EmptyState } from './EmptyState';
