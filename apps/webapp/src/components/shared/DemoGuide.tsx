/**
 * Demo Walkthrough Guide - Progressive Workflow Checklist
 *
 * An interactive checklist that tracks user progress through key compliance
 * workflows. Shows completed tasks with checkmarks and guides users through
 * the typical compliance process.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTour } from '../tour/TourProvider';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
  description: string;
  link: string;
  completionKey: string;
  autoComplete?: boolean; // Auto-complete on page visit
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    id: 'dashboard',
    icon: <LayoutDashboard className="h-5 w-5 text-blue-500" />,
    title: 'View Dashboard',
    description: 'See tax balances, upcoming obligations, and compliance alerts at a glance.',
    link: '/',
    completionKey: 'visited_dashboard',
    autoComplete: true,
  },
  {
    id: 'periods',
    icon: <DollarSign className="h-5 w-5 text-green-500" />,
    title: 'Explore Periods & Ledger',
    description:
      'Review the 4 accounting periods and 44 ledger entries across PAYGW, GST, and adjustments.',
    link: '/periods',
    completionKey: 'visited_periods',
    autoComplete: true,
  },
  {
    id: 'post_entry',
    icon: <FileCheck className="h-5 w-5 text-purple-500" />,
    title: 'Post a Ledger Entry',
    description: 'Add a new transaction to the ledger to see how entries are tracked.',
    link: '/periods',
    completionKey: 'posted_ledger_entry',
  },
  {
    id: 'bas',
    icon: <FileCheck className="h-5 w-5 text-indigo-500" />,
    title: 'Review BAS Return',
    description:
      'Check the draft Q4 BAS return ($15,800) and explore the prepare-lodge-pay workflow.',
    link: '/bas',
    completionKey: 'visited_bas',
    autoComplete: true,
  },
  {
    id: 'alerts',
    icon: <Shield className="h-5 w-5 text-red-500" />,
    title: 'Review Compliance Alerts',
    description: 'See the PAYGW variance alert, missing evidence warnings, and security incidents.',
    link: '/alerts',
    completionKey: 'visited_alerts',
    autoComplete: true,
  },
  {
    id: 'ai',
    icon: <Sparkles className="h-5 w-5 text-amber-500" />,
    title: 'Try AI Features',
    description: 'Explore anomaly detection and ask the compliance chatbot about PAYGW rates.',
    link: '/ai',
    completionKey: 'visited_ai',
    autoComplete: true,
  },
  {
    id: 'learn',
    icon: <BookOpen className="h-5 w-5 text-cyan-500" />,
    title: 'Browse ClearLearn Courses',
    description: 'Check out the 3 compliance courses with lessons, quizzes, and progress tracking.',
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
    // Dispatch custom event so DemoGuide can react
    window.dispatchEvent(new CustomEvent('demo-progress-updated'));
  }
};

export function DemoGuide() {
  const tour = useTour();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'true');
  const [expanded, setExpanded] = useState(true);
  const [progress, setProgress] = useState<Record<string, boolean>>(getProgress);

  // Auto-complete steps when visiting their pages
  useEffect(() => {
    const step = WORKFLOW_STEPS.find((s) => s.link === location.pathname);
    if (step?.autoComplete) {
      markStepComplete(step.completionKey);
    }
  }, [location.pathname]);

  // Listen for progress updates
  useEffect(() => {
    const handleProgressUpdate = () => {
      setProgress(getProgress());
    };
    window.addEventListener('demo-progress-updated', handleProgressUpdate);
    return () => window.removeEventListener('demo-progress-updated', handleProgressUpdate);
  }, []);

  if (!DEMO_MODE || dismissed) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setDismissed(true);
  };

  const completedCount = WORKFLOW_STEPS.filter((step) => progress[step.completionKey]).length;
  const totalCount = WORKFLOW_STEPS.length;
  const progressPercent = Math.round((completedCount / totalCount) * 100);

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800 rounded-lg mb-6">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-left flex-1"
        >
          <Sparkles className="h-5 w-5 text-blue-600" />
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold text-blue-900 dark:text-blue-100">
                Demo Workflow Checklist
              </h3>
              <div className="flex items-center gap-2">
                <div className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  {completedCount}/{totalCount} completed
                </div>
                <div className="w-32 h-2 bg-blue-200 dark:bg-blue-900 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-blue-400 transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
            {!expanded && (
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                Click to see your progress through key compliance workflows
              </p>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-blue-500 ml-2" />
          ) : (
            <ChevronDown className="h-4 w-4 text-blue-500 ml-2" />
          )}
        </button>
        <button
          onClick={dismiss}
          className="p-1 hover:bg-blue-200 dark:hover:bg-blue-800 rounded text-blue-500"
          aria-label="Dismiss guide"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Story + Checklist */}
      {expanded && (
        <div className="px-4 pb-4">
          <p className="text-sm text-blue-800 dark:text-blue-200 mb-4">
            <strong>ClearCompliance Demo Pty Ltd</strong> manages PAYGW withholding, GST collection,
            BAS lodgment, and compliance evidence. Follow the workflow below:
          </p>

          <div className="mb-3">
            <button
              onClick={() => tour.start()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              <Play className="h-4 w-4" />
              Take the Interactive Tour
            </button>
          </div>

          {/* Checklist Items */}
          <div className="space-y-2">
            {WORKFLOW_STEPS.map((step) => {
              const isCompleted = progress[step.completionKey];
              const isCurrentPage = location.pathname === step.link;

              return (
                <div
                  key={step.id}
                  className={`flex items-start gap-3 p-3 rounded-md border transition-all ${
                    isCompleted
                      ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800'
                      : isCurrentPage
                        ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700'
                        : 'bg-white dark:bg-gray-900 border-gray-200 dark:border-gray-700'
                  }`}
                >
                  {/* Completion Icon */}
                  <div className="flex-shrink-0 mt-0.5">
                    {isCompleted ? (
                      <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                    ) : (
                      <Circle className="h-5 w-5 text-gray-400 dark:text-gray-600" />
                    )}
                  </div>

                  {/* Step Icon */}
                  <div className="flex-shrink-0 mt-0.5">{step.icon}</div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`font-medium text-sm ${
                          isCompleted
                            ? 'text-green-900 dark:text-green-100 line-through'
                            : 'text-gray-900 dark:text-gray-100'
                        }`}
                      >
                        {step.title}
                      </span>
                      {isCurrentPage && !isCompleted && (
                        <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded">
                          Current Page
                        </span>
                      )}
                      {isCompleted && (
                        <span className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-0.5 rounded">
                          ✓ Done
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                      {step.description}
                    </p>
                    {!isCompleted && !isCurrentPage && (
                      <Link
                        to={step.link}
                        className="text-xs text-blue-600 dark:text-blue-400 hover:underline mt-1 inline-block"
                      >
                        Go to this page →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Completion Message */}
          {completedCount === totalCount && (
            <div className="mt-4 p-4 bg-green-100 dark:bg-green-900/30 border border-green-300 dark:border-green-700 rounded-lg">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                <p className="text-sm font-medium text-green-900 dark:text-green-100">
                  🎉 Workflow Complete! You've explored all key features.
                </p>
              </div>
              <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                Ready to create your own account? Click the logout button in the top-right to sign
                up.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
