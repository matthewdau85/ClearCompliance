// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Help Page
 *
 * Comprehensive help centre with all feature documentation,
 * keyboard shortcuts, and getting-started guide.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import {
  BookOpen,
  Calendar,
  FileText,
  Shield,
  Receipt,
  Brain,
  GraduationCap,
  ScrollText,
  AlertTriangle,
  BarChart3,
  Settings,
  Link2,
  Search,
  Keyboard,
  HelpCircle,
  ChevronDown,
  ChevronRight,
  CheckCircle,
  Clock,
  Calculator,
  Wallet,
  ArrowLeftRight,
  Scale,
  CreditCard,
  Vault,
  Users,
  Key,
  User,
  Wand2,
  RefreshCw,
} from 'lucide-react';
import { HELP_CONTENT, type HelpContent } from '@/components/shared/HelpPanel';

interface SectionConfig {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const PAGE_SECTIONS: SectionConfig[] = [
  { id: 'dashboard', icon: BarChart3, color: 'text-blue-600' },
  { id: 'periods', icon: Calendar, color: 'text-indigo-600' },
  { id: 'ledger', icon: BookOpen, color: 'text-green-600' },
  { id: 'bas', icon: Receipt, color: 'text-orange-600' },
  { id: 'bas-deadlines', icon: Clock, color: 'text-red-500' },
  { id: 'evidence', icon: FileText, color: 'text-purple-600' },
  { id: 'obligations', icon: CheckCircle, color: 'text-teal-600' },
  { id: 'alerts', icon: AlertTriangle, color: 'text-red-600' },
  { id: 'incidents', icon: Shield, color: 'text-rose-600' },
  { id: 'integrations', icon: Link2, color: 'text-cyan-600' },
  { id: 'ai', icon: Brain, color: 'text-violet-600' },
  { id: 'learn', icon: GraduationCap, color: 'text-amber-600' },
  { id: 'audit', icon: ScrollText, color: 'text-slate-600' },
  { id: 'regulator', icon: Shield, color: 'text-yellow-600' },
  { id: 'settings', icon: Settings, color: 'text-gray-600' },
  { id: 'tax', icon: Calculator, color: 'text-emerald-600' },
  { id: 'accounts', icon: Wallet, color: 'text-sky-600' },
  { id: 'allocations', icon: ArrowLeftRight, color: 'text-lime-600' },
  { id: 'reconciliation', icon: Scale, color: 'text-fuchsia-600' },
  { id: 'payto', icon: CreditCard, color: 'text-pink-600' },
  { id: 'trust', icon: Vault, color: 'text-teal-600' },
  { id: 'agents', icon: Users, color: 'text-orange-600' },
  { id: 'tokens', icon: Key, color: 'text-stone-600' },
  { id: 'profile', icon: User, color: 'text-blue-500' },
  { id: 'wizard', icon: Wand2, color: 'text-violet-500' },
  { id: 'auto-ingest', icon: RefreshCw, color: 'text-cyan-500' },
];

const KEYBOARD_SHORTCUTS = [
  { keys: ['Ctrl', 'K'], description: 'Open global search' },
  { keys: ['Esc'], description: 'Close search / help panel / modal' },
  { keys: ['\u2191', '\u2193'], description: 'Navigate search results' },
  { keys: ['Enter'], description: 'Select search result' },
];

function HelpSection({ section, content }: { section: SectionConfig; content: HelpContent }) {
  const [expanded, setExpanded] = useState(false);
  const Icon = section.icon;

  return (
    <Card className="transition-shadow hover:shadow-md">
      <button onClick={() => setExpanded(!expanded)} className="w-full text-left">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-muted ${section.color}`}>
                <Icon className="h-5 w-5" />
              </div>
              <CardTitle className="text-lg">{content.title}</CardTitle>
            </div>
            {expanded ? (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        </CardHeader>
      </button>

      {!expanded && (
        <CardContent className="pt-0 pb-4">
          <p className="text-sm text-muted-foreground line-clamp-2">{content.purpose}</p>
        </CardContent>
      )}

      {expanded && (
        <CardContent className="pt-0 space-y-6">
          {/* Purpose */}
          <div>
            <h4 className="text-sm font-semibold mb-2">Purpose</h4>
            <p className="text-sm text-muted-foreground leading-relaxed">{content.purpose}</p>
          </div>

          {/* Required Inputs */}
          {content.requiredInputs && content.requiredInputs.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Required Inputs</h4>
              <div className="space-y-2">
                {content.requiredInputs.map((input) => (
                  <div key={input.field} className="flex gap-2 text-sm">
                    <Badge variant="secondary" className="shrink-0">
                      {input.field}
                    </Badge>
                    <span className="text-muted-foreground">{input.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Definitions */}
          {content.definitions && Object.keys(content.definitions).length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Key Terms</h4>
              <div className="grid gap-3">
                {Object.entries(content.definitions).map(([term, definition]) => (
                  <div key={term} className="rounded-lg border p-3">
                    <dt className="text-sm font-medium">{term}</dt>
                    <dd className="text-sm text-muted-foreground mt-1">{definition}</dd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Common Mistakes */}
          {content.commonMistakes && content.commonMistakes.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Common Mistakes</h4>
              <ul className="space-y-2">
                {content.commonMistakes.map((mistake, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    {mistake}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Acceptance Conditions */}
          {content.acceptanceConditions && (
            <div className="rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 p-4">
              <h4 className="text-sm font-semibold mb-1 text-green-800 dark:text-green-300">
                Ready When
              </h4>
              <p className="text-sm text-green-700 dark:text-green-400">
                {content.acceptanceConditions}
              </p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}

export function HelpPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSections = PAGE_SECTIONS.filter((section) => {
    const content = HELP_CONTENT[section.id];
    if (!content) return false;
    if (!searchQuery) return true;

    const q = searchQuery.toLowerCase();
    return (
      content.title.toLowerCase().includes(q) ||
      content.purpose.toLowerCase().includes(q) ||
      (content.definitions &&
        Object.entries(content.definitions).some(
          ([k, v]) => k.toLowerCase().includes(q) || v.toLowerCase().includes(q),
        )) ||
      (content.requiredInputs &&
        content.requiredInputs.some(
          (input) =>
            input.field.toLowerCase().includes(q) || input.description.toLowerCase().includes(q),
        )) ||
      (content.commonMistakes &&
        content.commonMistakes.some((mistake) => mistake.toLowerCase().includes(q))) ||
      (content.acceptanceConditions && content.acceptanceConditions.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-10 max-w-4xl mx-auto">
      {/* Header */}
      <div className="text-center space-y-4 pt-4">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10">
          <HelpCircle className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Help Centre</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
          Everything you need to know about ClearCompliance. Click any section to expand detailed
          guidance, key terms, and common pitfalls.
        </p>
        <p className="text-xs text-muted-foreground max-w-2xl mx-auto">
          The Help Centre explains how to use ClearCompliance. It is general information, not tax
          advice — for tax decisions, talk to a registered tax agent or accountant, and check the
          current rules on ato.gov.au.
        </p>
      </div>

      {/* Quick Start Guide */}
      <Card className="border-primary/20 bg-primary/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Getting Started
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '1',
                title: 'Create a Period',
                desc: 'Go to Periods and create a quarterly or monthly reporting period.',
              },
              {
                step: '2',
                title: 'Post Entries',
                desc: 'Add payroll, GST, and other transactions in the Ledger.',
              },
              {
                step: '3',
                title: 'Lock & Generate Evidence',
                desc: 'Lock the period and generate a tamper-evident evidence pack.',
              },
              {
                step: '4',
                title: 'Prepare BAS for Lodgement',
                desc: 'Prepare and review your BAS, then lodge it via the ATO Business Portal or your tax agent. ClearCompliance prepares the return — it does not lodge it.',
              },
            ].map((item) => (
              <div key={item.step} className="flex gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                  {item.step}
                </div>
                <div>
                  <p className="font-medium text-sm">{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Keyboard Shortcuts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Keyboard className="h-5 w-5" />
            Keyboard Shortcuts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {KEYBOARD_SHORTCUTS.map((shortcut) => (
              <div
                key={shortcut.description}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <span className="text-sm text-muted-foreground">{shortcut.description}</span>
                <div className="flex gap-1">
                  {shortcut.keys.map((key) => (
                    <kbd key={key} className="px-2 py-1 rounded bg-muted border text-xs font-mono">
                      {key}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Search Help Topics */}
      <div>
        <div className="flex items-center gap-3 mb-6">
          <Search className="h-5 w-5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search help topics..."
            className="flex-1 rounded-lg border px-4 py-2.5 text-sm bg-background outline-none focus:ring-2 focus:ring-primary/20"
          />
          {searchQuery && (
            <span className="text-sm text-muted-foreground">
              {filteredSections.length} result{filteredSections.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Feature Sections */}
        <div className="space-y-4">
          {filteredSections.map((section) => {
            const content = HELP_CONTENT[section.id];
            if (!content) return null;
            return <HelpSection key={section.id} section={section} content={content} />;
          })}

          {filteredSections.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <HelpCircle className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No help topics match &quot;{searchQuery}&quot;</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center py-8 border-t">
        <p className="text-sm text-muted-foreground">
          ClearCompliance v{__APP_VERSION__} &mdash; Tax obligations. Clearly handled.
        </p>
        <p className="text-xs text-muted-foreground mt-2">
          Need more help? Each page has a contextual help button (
          <HelpCircle className="inline h-3.5 w-3.5" />) in the header.
        </p>
      </div>
    </div>
  );
}
