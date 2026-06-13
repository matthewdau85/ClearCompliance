// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI Features Page
 *
 * Compliance chatbot, anomaly detection, BAS forecasting, and transaction categorization.
 *
 * @module @clearcompliance/webapp
 */

import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useAiChat,
  useAiChatHistory,
  useAiAnomalies,
  useAiScanAnomalies,
  useAiAcknowledgeAnomaly,
  useAiForecast,
  useAiSearch,
  useAiConsent,
  useApiClient,
  useOrgSettings,
} from '@/api/hooks';
import { useToast, HelpPanel, EmptyState } from '@/components/shared';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { AiConsentBanner } from '@/components/ai/AiConsentBanner';
import { formatCurrency, formatLabel } from '@/lib/utils';
import { AI_ENABLED } from '@/lib/trialConfig';
import type { AiChatMessage } from '@/api/client';
import {
  MessageSquare,
  AlertTriangle,
  TrendingUp,
  Bot,
  Sparkles,
  Search,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

/** Standing per-answer disclaimer attached to every assistant message (F17). */
const AI_ANSWER_DISCLAIMER =
  'General information only — not tax, financial or legal advice. Check with a registered tax agent before acting.';

type Tab = 'chatbot' | 'anomalies' | 'forecast' | 'search';

export function AiPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { error: showError } = useToast();
  const [activeTab, setActiveTab] = useState<Tab>('chatbot');
  const { data: orgSettingsData } = useOrgSettings(client);
  const consentMutation = useAiConsent(client);

  const hasConsented = !!orgSettingsData?.settings?.aiDataConsentAt;

  const handleConsent = async () => {
    await consentMutation.mutateAsync();
  };

  return (
    <div className="space-y-8">
      {/* Header with gradient */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">AI Insights</h1>
          </div>
          <p className="text-muted-foreground">
            AI-powered anomaly detection, forecasting, and intelligent data analysis assistant.
          </p>
        </div>
        <HelpPanel pageId="ai" />
      </div>

      {/* AI disabled for the trial — degrade gracefully, no dead UI */}
      {!AI_ENABLED && (
        <Card>
          <CardContent className="py-4">
            <EmptyState
              icon={Bot}
              title="AI assistant is unavailable during the trial"
              description="The AI features are turned off for this simulation trial. The rest of the app — periods, allocations, reconciliation and evidence — works as normal. AI will be enabled in a later release once the not-advice boundary is independently reviewed."
            />
          </CardContent>
        </Card>
      )}

      {/* Cross-border consent gate */}
      {AI_ENABLED && !hasConsented && (
        <AiConsentBanner onConsent={handleConsent} isSubmitting={consentMutation.isPending} />
      )}

      {/* AI features (shown after consent) */}
      {AI_ENABLED && hasConsented && (
        <>
          {/* Advisory Disclaimer */}
          <div
            className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 dark:border-blue-800 p-4"
            role="note"
          >
            <div className="flex items-start gap-3">
              <div className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/40 mt-0.5">
                <AlertTriangle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-sm text-blue-900 dark:text-blue-200 flex-1">
                <span className="font-semibold">Advisory only.</span> AI features provide automated
                analysis based on your data. They do not constitute tax, financial, or legal advice.
                Always consult a registered tax agent or qualified accountant before making
                compliance decisions.
              </p>
            </div>
          </div>

          {/* Tabs with icons */}
          <div
            className="flex gap-2 border-b border-gray-200 dark:border-gray-800 pb-2"
            role="tablist"
            aria-label="AI features"
          >
            {(
              [
                { key: 'chatbot', label: 'Chatbot', icon: MessageSquare },
                { key: 'anomalies', label: 'Anomaly Detection', icon: Search },
                { key: 'forecast', label: 'BAS Forecast', icon: TrendingUp },
                { key: 'search', label: 'Search', icon: Sparkles },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              return (
                <Button
                  key={tab.key}
                  variant={isActive ? 'default' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveTab(tab.key)}
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`tabpanel-${tab.key}`}
                  data-tour={`ai-${tab.key === 'chatbot' ? 'chatbot' : tab.key === 'anomalies' ? 'anomaly' : 'forecast'}`}
                  className={isActive ? '' : 'opacity-70 hover:opacity-100'}
                >
                  <Icon className="h-4 w-4 mr-2" />
                  {tab.label}
                </Button>
              );
            })}
          </div>

          {activeTab === 'chatbot' && (
            <div role="tabpanel" id="tabpanel-chatbot" aria-label="Chatbot">
              <ChatbotSection client={client} showError={showError} isReadOnly={isReadOnly} />
            </div>
          )}
          {activeTab === 'anomalies' && (
            <div role="tabpanel" id="tabpanel-anomalies" aria-label="Anomaly Detection">
              <AnomalySection client={client} />
            </div>
          )}
          {activeTab === 'forecast' && (
            <div role="tabpanel" id="tabpanel-forecast" aria-label="BAS Forecast">
              <ForecastSection client={client} />
            </div>
          )}
          {activeTab === 'search' && (
            <div role="tabpanel" id="tabpanel-search" aria-label="AI Search">
              <SearchSection client={client} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ChatbotSection({
  client,
  showError,
  isReadOnly,
}: {
  client: ReturnType<typeof useApiClient>;
  showError: (title: string, desc: string) => void;
  isReadOnly?: boolean;
}) {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sessionId, setSessionId] = useState(() => {
    // Restore session ID from sessionStorage so history survives page reloads
    return sessionStorage.getItem('cc_ai_chat_session') || '';
  });
  const chat = useAiChat(client);
  const { data: historyData } = useAiChatHistory(client, sessionId);
  const historyLoaded = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load chat history when session is restored
  useEffect(() => {
    if (historyData?.messages && historyData.messages.length > 0 && !historyLoaded.current) {
      historyLoaded.current = true;
      setMessages(historyData.messages);
    }
  }, [historyData]);

  // Persist session ID across reloads
  useEffect(() => {
    if (sessionId) {
      sessionStorage.setItem('cc_ai_chat_session', sessionId);
    }
  }, [sessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg: AiChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    try {
      const response = await chat.mutateAsync({
        message: input,
        sessionId: sessionId || undefined,
      });
      setSessionId(response.sessionId);
      const assistantMsg: AiChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: response.content,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      showError('Chat Error', err instanceof Error ? err.message : 'Failed to send message');
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <CardTitle className="text-lg">Data Analysis Chatbot</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Ask questions about your compliance position, BAS status, or obligations
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div
          className="border rounded-xl h-96 flex flex-col bg-gradient-to-b from-background to-muted/20"
          role="log"
          aria-label="Chat messages"
        >
          <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite">
            {messages.length === 0 && (
              <div className="text-center mt-16 space-y-3">
                <div className="inline-flex p-3 rounded-full bg-gradient-to-br from-purple-100 to-blue-100 dark:from-purple-900/40 dark:to-blue-900/40">
                  <MessageSquare className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                </div>
                <p className="text-muted-foreground text-sm max-w-md mx-auto">
                  Ask questions about your tax compliance position, BAS status, or obligations. I'm
                  here to help!
                </p>
              </div>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white'
                      : 'bg-white dark:bg-gray-800 border'
                  }`}
                >
                  {msg.content}
                  {msg.role === 'assistant' && (
                    <p className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700 text-[11px] leading-snug text-muted-foreground">
                      {AI_ANSWER_DISCLAIMER}
                    </p>
                  )}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="border-t bg-background p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isReadOnly && handleSend()}
              placeholder={
                isReadOnly ? 'Chat is read-only for your role' : 'Ask about your compliance...'
              }
              className="flex-1 rounded-lg border px-3 py-2 text-sm bg-background focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isReadOnly}
              aria-label="Chat message input"
            />
            <Button
              onClick={handleSend}
              disabled={isReadOnly || !input.trim() || chat.isPending}
              loading={chat.isPending}
              className="px-6"
            >
              Send
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function AnomalySection({ client }: { client: ReturnType<typeof useApiClient> }) {
  const { data, isLoading } = useAiAnomalies(client);
  const scan = useAiScanAnomalies(client);
  const acknowledge = useAiAcknowledgeAnomaly(client);
  const { success: showSuccess, error: showScanError } = useToast();

  const anomalies = data?.anomalies || [];

  const handleScan = async () => {
    try {
      const result = await scan.mutateAsync();
      showSuccess(
        'Scan Complete',
        `Analyzed ${result.periodsAnalyzed} periods. Found ${result.anomalies.length} anomalies.`,
      );
    } catch (err) {
      showScanError('Scan Failed', err instanceof Error ? err.message : 'Anomaly scan failed');
    }
  };

  const severityColors: Record<string, 'default' | 'warning' | 'destructive'> = {
    LOW: 'default',
    MEDIUM: 'warning',
    HIGH: 'destructive',
    CRITICAL: 'destructive',
  };

  return (
    <div className="space-y-6">
      <Card className="shadow-sm">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500">
                <Search className="h-5 w-5 text-white" />
              </div>
              <div>
                <CardTitle className="text-lg">Anomaly Detection</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Statistical analysis of unusual patterns in your data
                </p>
              </div>
            </div>
            <Button
              onClick={handleScan}
              disabled={scan.isPending}
              loading={scan.isPending}
              className="gap-2"
            >
              <Search className="h-4 w-4" />
              Run Scan
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 border border-amber-200 dark:border-amber-800 p-4 mb-4">
            <p className="text-sm text-amber-900 dark:text-amber-200">
              <span className="font-medium">Statistical Analysis:</span> A{' '}
              <span className="font-semibold">Z-score</span> measures how far a value deviates from
              the average. Scores above 2.0 or below -2.0 indicate unusual activity worth
              investigating. These are statistical flags, not compliance failures.
            </p>
          </div>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading anomalies...
            </p>
          ) : anomalies.length === 0 ? (
            <div className="text-center py-12">
              <div className="inline-flex p-3 rounded-full bg-green-100 dark:bg-green-900/40 mb-3">
                <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-muted-foreground">
                No anomalies detected. Run a scan to analyze your periods.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {anomalies.map((anomaly) => (
                <div
                  key={anomaly.id}
                  className="rounded-xl border bg-gradient-to-r from-white to-gray-50 dark:from-gray-900 dark:to-gray-800 p-4 flex items-start justify-between shadow-sm hover:shadow transition-shadow"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={severityColors[anomaly.severity] || 'default'}
                        className="gap-1"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        {anomaly.anomalyType}
                      </Badge>
                      {anomaly.acknowledged && (
                        <Badge variant="secondary" className="gap-1">
                          <CheckCircle2 className="h-3 w-3" />
                          Acknowledged
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                      {anomaly.description}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="font-mono bg-muted px-2 py-0.5 rounded">
                        Z-score: {anomaly.zScore?.toFixed(2)}
                      </span>
                    </div>
                  </div>
                  {!anomaly.acknowledged && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => acknowledge.mutate(anomaly.id)}
                      disabled={acknowledge.isPending}
                      className="gap-2 ml-4"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Acknowledge
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ForecastSection({ client }: { client: ReturnType<typeof useApiClient> }) {
  const { data, isLoading } = useAiForecast(client);

  const trendColors: Record<string, string> = {
    INCREASING: 'text-red-600 dark:text-red-400',
    DECREASING: 'text-green-600 dark:text-green-400',
    STABLE: 'text-muted-foreground',
  };

  const trendIcons: Record<string, any> = {
    INCREASING: ArrowUpRight,
    DECREASING: ArrowDownRight,
    STABLE: null,
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-green-500 to-emerald-500">
            <TrendingUp className="h-5 w-5 text-white" />
          </div>
          <div>
            <CardTitle className="text-lg">BAS Forecast</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Predictive analysis based on historical patterns
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground" role="status" aria-busy="true">
            Generating forecast...
          </p>
        ) : data?.message ? (
          <p className="text-muted-foreground">{data.message}</p>
        ) : data?.forecast ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 p-4 shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">Predicted PAYGW</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                  {formatCurrency(data.forecast.nextPeriod.paygwCents)}
                </p>
                <div
                  className={`text-sm font-medium mt-2 flex items-center gap-1 ${trendColors[data.forecast.trends.paygw] || ''}`}
                >
                  {trendIcons[data.forecast.trends.paygw] &&
                    (() => {
                      const Icon = trendIcons[data.forecast.trends.paygw];
                      return <Icon className="h-4 w-4" />;
                    })()}
                  {data.forecast.trends.paygw}
                </div>
              </div>
              <div className="rounded-xl border bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/20 dark:to-pink-950/20 p-4 shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">Predicted GST</p>
                <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                  {formatCurrency(data.forecast.nextPeriod.gstCents)}
                </p>
                <div
                  className={`text-sm font-medium mt-2 flex items-center gap-1 ${trendColors[data.forecast.trends.gst] || ''}`}
                >
                  {trendIcons[data.forecast.trends.gst] &&
                    (() => {
                      const Icon = trendIcons[data.forecast.trends.gst];
                      return <Icon className="h-4 w-4" />;
                    })()}
                  {data.forecast.trends.gst}
                </div>
              </div>
              <div className="rounded-xl border bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 p-4 shadow-sm">
                <p className="text-sm text-muted-foreground mb-1">Total Predicted</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                  {formatCurrency(data.forecast.nextPeriod.totalCents)}
                </p>
                <Badge className="mt-2">{data.forecast.confidence} confidence</Badge>
              </div>
            </div>

            {data.historical.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">
                  Historical Data ({data.historical.length} periods)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" aria-label="Historical BAS data">
                    <caption className="sr-only">
                      Historical BAS data showing period-over-period PAYGW and GST amounts
                    </caption>
                    <thead>
                      <tr className="border-b">
                        <th className="py-2 text-left font-medium">Period</th>
                        <th className="py-2 text-right font-medium">PAYGW</th>
                        <th className="py-2 text-right font-medium">GST</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.historical.map((h, i) => (
                        <tr key={i} className="border-b">
                          <td className="py-2 font-mono text-xs">{h.periodId.slice(0, 12)}...</td>
                          <td className="py-2 text-right">{formatCurrency(h.paygwCents)}</td>
                          <td className="py-2 text-right">{formatCurrency(h.gstCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">No forecast data available.</p>
        )}
      </CardContent>
    </Card>
  );
}

function SearchSection({ client }: { client: ReturnType<typeof useApiClient> }) {
  const [query, setQuery] = useState('');
  const search = useAiSearch(client);

  const handleSearch = async () => {
    if (!query.trim()) return;
    search.mutate(query.trim());
  };

  const entryTypeBadgeColors: Record<string, 'default' | 'success' | 'warning' | 'destructive'> = {
    FUNDING_ALLOCATED: 'default',
    PAYROLL_GROSS: 'warning',
    PAYGW_WITHHELD: 'success',
    GST_COLLECTED: 'success',
    GST_PAID: 'destructive',
    BAS_PAYMENT: 'destructive',
    ADJUSTMENT: 'default',
    REVERSAL: 'destructive',
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-500">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <CardTitle className="text-lg">AI-Powered Search</CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Search ledger entries using natural language queries
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="e.g., Show all GST entries over $5,000 in Q4"
            className="flex-1 rounded-lg border px-3 py-2 text-sm bg-background focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            aria-label="AI search query"
          />
          <Button
            onClick={handleSearch}
            disabled={!query.trim() || search.isPending}
            loading={search.isPending}
            className="px-6 bg-gradient-to-r from-purple-500 to-indigo-500 hover:from-purple-600 hover:to-indigo-600"
          >
            <Search className="h-4 w-4 mr-2" />
            Search
          </Button>
        </div>

        {search.data && (
          <div className="space-y-4">
            {/* Interpretation box */}
            <div className="rounded-lg border border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-950/20 dark:to-indigo-950/20 dark:border-purple-800 p-4">
              <div className="flex items-start gap-2">
                <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 mt-0.5 flex-shrink-0" />
                <p className="text-sm text-purple-900 dark:text-purple-200">
                  <span className="font-semibold">Interpretation:</span>{' '}
                  {search.data.interpretation}
                </p>
              </div>
            </div>

            {/* Results list */}
            {search.data.results.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No matching entries found.</p>
            ) : (
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">
                  {search.data.results.length} result{search.data.results.length !== 1 ? 's' : ''}{' '}
                  found
                </p>
                {search.data.results.map((result) => (
                  <div
                    key={result.id}
                    className="rounded-xl border bg-gradient-to-r from-white to-gray-50 dark:from-gray-900 dark:to-gray-800 p-4 flex items-center justify-between shadow-sm hover:shadow transition-shadow"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Badge variant={entryTypeBadgeColors[result.entryType] || 'default'}>
                        {formatLabel(result.entryType)}
                      </Badge>
                      <span className="text-sm text-muted-foreground truncate">
                        {result.description || 'No description'}
                      </span>
                    </div>
                    <span
                      className={`font-medium text-sm ml-4 whitespace-nowrap ${
                        result.amountCents >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}
                    >
                      {formatCurrency(result.amountCents)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {!search.data && !search.isPending && (
          <div className="text-center py-12">
            <div className="inline-flex p-3 rounded-full bg-gradient-to-br from-purple-100 to-indigo-100 dark:from-purple-900/40 dark:to-indigo-900/40 mb-3">
              <Search className="h-8 w-8 text-purple-600 dark:text-purple-400" />
            </div>
            <p className="text-muted-foreground text-sm max-w-md mx-auto">
              Use natural language to search your ledger entries. Try queries like &ldquo;GST
              entries over $5,000&rdquo; or &ldquo;all payroll entries in January&rdquo;.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
