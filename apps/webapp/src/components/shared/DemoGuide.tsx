// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Demo Walkthrough Guide - Compact Horizontal Checklist
 *
 * A compact row of tiles that tracks user progress through key compliance
 * workflows. Only rendered on the dashboard.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTour } from '../tour/TourProvider';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  DollarSign,
  FileCheck,
  LayoutDashboard,
  Play,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'cc_demo_guide_dismissed';
const PROGRESS_KEY = 'cc_demo_progress';
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

interface WorkflowStep {
  id: string;
  icon: React.ReactNode;
  title: string;
  link: string;
  completionKey: string;
  autoComplete?: boolean;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'dashboard',
    icon: <LayoutDashboard className="h-4 w-4" />,
    title: 'Dashboard',
    link: '/',
    completionKey: 'visited_dashboard',
    autoComplete: true,
  },
  {
    id: 'periods',
    icon: <DollarSign className="h-4 w-4" />,
    title: 'Periods & Ledger',
    link: '/periods',
    completionKey: 'visited_periods',
    autoComplete: true,
  },
  {
    id: 'post_entry',
    icon: <FileCheck className="h-4 w-4" />,
    title: 'Post Entry',
    link: '/periods',
    completionKey: 'posted_ledger_entry',
  },
  {
    id: 'bas',
    icon: <FileCheck className="h-4 w-4" />,
    title: 'BAS Return',
    link: '/bas',
    completionKey: 'visited_bas',
    autoComplete: true,
  },
  {
    id: 'alerts',
    icon: <Shield className="h-4 w-4" />,
    title: 'Alerts',
    link: '/alerts',
    completionKey: 'visited_alerts',
    autoComplete: true,
  },
  {
    id: 'ai',
    icon: <Sparkles className="h-4 w-4" />,
    title: 'AI Features',
    link: '/ai',
    completionKey: 'visited_ai',
    autoComplete: true,
  },
  {
    id: 'learn',
    icon: <BookOpen className="h-4 w-4" />,
    title: 'ClearLearn',
    link: '/learn',
    completionKey: 'visited_learn',
    autoComplete: true,
  },
];

// Progress tracking
const getProgress = (): Record<string, boolean> => {
  if (typeof window === 'undefined') return {};
  try {
    const stored = localStorage.getItem(PROGRESS_KEY);
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
};

const saveProgress = (progress: Record<string, boolean>) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch (err) {
    console.warn('Failed to save demo progress:', err);
  }
};

export const markStepComplete = (completionKey: string) => {
  const progress = getProgress();
  if (!progress[completionKey]) {
    progress[completionKey] = true;
    saveProgress(progress);
    window.dispatchEvent(new CustomEvent('demo-progress-updated'));
  }
};

export function DemoGuide() {
  const tour = useTour();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'true');
  const [progress, setProgress] = useState<Record<string, boolean>>(getProgress);

  // Auto-complete steps when visiting their pages
  useEffect(() => {
    const step = WORKFLOW_STEPS.find((s) => s.link === location.pathname);
    if (step?.autoComplete) {
      markStepComplete(step.completionKey);
    }
  }, [location.pathname]);

  // Listen for progress updates (including workflow reset from Settings)
  useEffect(() => {
    const handleProgressUpdate = () => {
      setProgress(getProgress());
      // Re-check dismissed state — Reset Workflow clears the localStorage key
      const stillDismissed = localStorage.getItem(STORAGE_KEY) === 'true';
      if (!stillDismissed && dismissed) {
        setDismissed(false);
      }
    };
    window.addEventListener('demo-progress-updated', handleProgressUpdate);
    return () => window.removeEventListener('demo-progress-updated', handleProgressUpdate);
  }, [dismissed]);

  if (!DEMO_MODE || dismissed) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setDismissed(true);
  };

  const completedCount = WORKFLOW_STEPS.filter((step) => progress[step.completionKey]).length;
  const totalCount = WORKFLOW_STEPS.length;
  const allDone = completedCount === totalCount;

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800 rounded-lg mb-4 px-4 py-3">
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100">
            {allDone ? 'Workflow Complete' : 'Demo Workflow'}
          </h3>
          <span className="text-xs font-medium text-blue-600 dark:text-blue-300">
            {completedCount}/{totalCount}
          </span>
          <button
            onClick={() => tour.start()}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
          >
            <Play className="h-3 w-3" />
            Tour
          </button>
        </div>
        <button
          onClick={dismiss}
          className="p-0.5 hover:bg-blue-200 dark:hover:bg-blue-800 rounded text-blue-500"
          aria-label="Dismiss guide"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Horizontal tiles */}
      <div className="flex gap-2 overflow-x-auto">
        {WORKFLOW_STEPS.map((step) => {
          const isCompleted = progress[step.completionKey];

          return (
            <Link
              key={step.id}
              to={step.link}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium whitespace-nowrap transition-all shrink-0 ${
                isCompleted
                  ? 'bg-green-50 dark:bg-green-950/30 border-green-300 dark:border-green-700 text-green-800 dark:text-green-200'
                  : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/20'
              }`}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-green-600 dark:text-green-400 shrink-0" />
              ) : (
                <Circle className="h-3.5 w-3.5 text-gray-400 dark:text-gray-600 shrink-0" />
              )}
              <span className="shrink-0">{step.icon}</span>
              <span className={isCompleted ? 'line-through opacity-70' : ''}>{step.title}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
