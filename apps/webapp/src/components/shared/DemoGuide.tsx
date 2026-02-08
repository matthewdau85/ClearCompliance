/**
 * Demo Walkthrough Guide
 *
 * A collapsible panel on the dashboard that highlights the key compliance
 * workflows and links to the most interesting pages in the demo.
 * Dismissible with localStorage persistence.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTour } from '../tour/TourProvider';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  DollarSign,
  FileCheck,
  LayoutDashboard,
  Play,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';

const STORAGE_KEY = 'cc_demo_guide_dismissed';
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

interface GuideStep {
  icon: React.ReactNode;
  title: string;
  description: string;
  link: string;
  linkLabel: string;
}

const STEPS: GuideStep[] = [
  {
    icon: <LayoutDashboard className="h-5 w-5 text-blue-500" />,
    title: 'Compliance Dashboard',
    description:
      'See tax balances, upcoming obligations, and compliance alerts at a glance. Notice the PAYGW variance alert and overdue BAS obligation.',
    link: '/dashboard',
    linkLabel: 'View Dashboard',
  },
  {
    icon: <DollarSign className="h-5 w-5 text-green-500" />,
    title: 'Ledger & Periods',
    description:
      '4 periods across all states (Open, Locked, Archived). 44 ledger entries including payroll, GST, adjustments, and reversals.',
    link: '/periods',
    linkLabel: 'View Periods',
  },
  {
    icon: <FileCheck className="h-5 w-5 text-purple-500" />,
    title: 'BAS Returns',
    description:
      'A paid Q3 BAS ($8,950) and a draft Q4 BAS ($15,800) ready for review. See the full prepare-lodge-pay workflow.',
    link: '/bas',
    linkLabel: 'View BAS',
  },
  {
    icon: <Shield className="h-5 w-5 text-red-500" />,
    title: 'Alerts & Incidents',
    description:
      '5 compliance alerts (PAYGW variance, missing evidence, unauthorized access) and 3 security incidents with root cause analysis.',
    link: '/alerts',
    linkLabel: 'View Alerts',
  },
  {
    icon: <Sparkles className="h-5 w-5 text-amber-500" />,
    title: 'AI Features',
    description:
      'Anomaly detection flagged a GST spike. The compliance chatbot has answered questions about PAYGW rates and BAS deadlines.',
    link: '/ai',
    linkLabel: 'Try AI',
  },
  {
    icon: <BookOpen className="h-5 w-5 text-cyan-500" />,
    title: 'ClearLearn',
    description:
      '3 courses (PAYGW, GST, Evidence Packs) with lessons, quizzes, and multi-user progress tracking.',
    link: '/learn',
    linkLabel: 'Browse Courses',
  },
];

export function DemoGuide() {
  const tour = useTour();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(STORAGE_KEY) === 'true');
  const [expanded, setExpanded] = useState(true);

  if (!DEMO_MODE || dismissed) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, 'true');
    setDismissed(true);
  };

  return (
    <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800 rounded-lg mb-6">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-left flex-1"
        >
          <Sparkles className="h-5 w-5 text-blue-600" />
          <div>
            <h3 className="font-semibold text-blue-900 dark:text-blue-100">
              Welcome to ClearCompliance Demo
            </h3>
            {!expanded && (
              <p className="text-xs text-blue-600 dark:text-blue-400">
                Click to explore the key compliance workflows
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

      {/* Story + Steps */}
      {expanded && (
        <div className="px-4 pb-4">
          <p className="text-sm text-blue-800 dark:text-blue-200 mb-4">
            <strong>ClearCompliance Demo Pty Ltd</strong> is a growing SME with 6 employees. They
            use ClearCompliance to manage PAYGW withholding, GST collection, BAS lodgement, and
            compliance evidence. Explore the features below:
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STEPS.map((step) => (
              <Link
                key={step.link}
                to={step.link}
                className="flex gap-3 p-3 bg-white dark:bg-gray-900 rounded-md border border-blue-100 dark:border-blue-800 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-sm transition-all group"
              >
                <div className="flex-shrink-0 mt-0.5">{step.icon}</div>
                <div className="min-w-0">
                  <div className="font-medium text-sm text-gray-900 dark:text-gray-100 group-hover:text-blue-600">
                    {step.title}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">
                    {step.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
