// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Onboarding Progress Hook
 *
 * Derives onboarding completion from existing data sources.
 * No new API endpoints needed — all data already available.
 *
 * @module @clearcompliance/webapp
 */

import { useMemo } from 'react';
import type { OrgSettings } from '@/api/client';

export interface OnboardingStep {
  id: string;
  label: string;
  description: string;
  completed: boolean;
  href: string;
}

export interface OnboardingProgress {
  steps: OnboardingStep[];
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
  isDismissed: boolean;
}

const DISMISS_KEY = 'cc_onboarding_dismissed';

export function useOnboardingProgress(
  settings: OrgSettings | undefined,
  integrationCount: number,
  periodCount: number,
): OnboardingProgress {
  const isDismissed = useMemo(() => localStorage.getItem(DISMISS_KEY) === 'true', []);

  const steps: OnboardingStep[] = useMemo(() => {
    if (!settings) return [];

    return [
      {
        id: 'business-identity',
        label: 'Business Identity',
        description: 'Set your ABN to enable tax compliance features',
        completed: !!settings.abn,
        href: '/settings',
      },
      {
        id: 'integration',
        label: 'Connect Integration',
        description: 'Link an accounting system or bank feed',
        completed: integrationCount > 0,
        href: '/integrations',
      },
      {
        id: 'first-period',
        label: 'Create First Period',
        description: 'Open a compliance period to start tracking obligations',
        completed: periodCount > 0,
        href: '/periods',
      },
      {
        id: 'terms',
        label: 'Accept Terms',
        description: 'Accept the Terms of Service and Privacy Policy',
        completed: !!settings.termsAcceptedAt,
        href: '/wizard',
      },
      {
        id: 'tour',
        label: 'Complete Tour',
        description: 'Take the guided tour to learn the platform',
        completed: localStorage.getItem('cc_tour_completed') === 'true',
        href: '/',
      },
    ];
  }, [settings, integrationCount, periodCount]);

  const completedCount = steps.filter((s) => s.completed).length;

  return {
    steps,
    completedCount,
    totalCount: steps.length,
    isComplete: completedCount === steps.length,
    isDismissed,
  };
}

export function dismissOnboarding() {
  localStorage.setItem(DISMISS_KEY, 'true');
}
