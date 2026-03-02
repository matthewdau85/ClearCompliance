// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Onboarding Progress Card
 *
 * Shown on the Dashboard when onboarding is incomplete.
 * Displays a progress bar and checklist of setup steps.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { CheckCircle2, Circle, Rocket, X } from 'lucide-react';
import type { OnboardingProgress } from '@/hooks/useOnboardingProgress';
import { dismissOnboarding } from '@/hooks/useOnboardingProgress';

interface OnboardingProgressCardProps {
  progress: OnboardingProgress;
}

export function OnboardingProgressCard({ progress }: OnboardingProgressCardProps) {
  const [dismissed, setDismissed] = useState(progress.isDismissed);

  if (dismissed || progress.isComplete) return null;

  const pct = Math.round((progress.completedCount / progress.totalCount) * 100);

  const handleDismiss = () => {
    dismissOnboarding();
    setDismissed(true);
  };

  return (
    <Card className="shadow-sm border-blue-200 dark:border-blue-800 bg-gradient-to-r from-blue-50/50 to-cyan-50/50 dark:from-blue-950/20 dark:to-cyan-950/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Rocket className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <CardTitle className="text-base">Getting Started</CardTitle>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="h-7 w-7 p-0"
            aria-label="Dismiss onboarding"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress bar */}
        <div>
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>
              {progress.completedCount} of {progress.totalCount} steps complete
            </span>
            <span>{pct}%</span>
          </div>
          <div
            className="h-2 rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-500 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Steps */}
        <ul className="space-y-2">
          {progress.steps.map((step) => (
            <li key={step.id}>
              <Link
                to={step.href}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/60 dark:hover:bg-gray-800/40 transition-colors no-underline"
              >
                {step.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400 flex-shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-gray-400 flex-shrink-0" />
                )}
                <span className={step.completed ? 'text-muted-foreground line-through' : ''}>
                  {step.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
