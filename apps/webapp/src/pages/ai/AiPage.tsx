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
  useAiAnomalies,
  useAiScanAnomalies,
  useAiAcknowledgeAnomaly,
  useAiForecast,
  useApiClient,
} from '@/api/hooks';
import { useToast, HelpPanel } from '@/components/shared';
import { useIsReadOnly } from '@/contexts/AuthContext';
import { formatCurrency } from '@/lib/utils';
import type { AiChatMessage } from '@/api/client';

type Tab = 'chatbot' | 'anomalies' | 'forecast';

export function AiPage() {
  const client = useApiClient();
  const isReadOnly = useIsReadOnly();
  const { error: showError } = useToast();
  const [activeTab, setActiveTab] = useState<Tab>('chatbot');

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Insights</h1>
          <p className="text-muted-foreground">
            AI-powered anomaly detection, forecasting, and data analysis assistant.
          </p>
        </div>
        <HelpPanel pageId="ai" />
      </div>

      {/* Advisory Disclaimer */}
      <div
        className="rounded-lg border border-blue-300 bg-blue-50 dark:bg-blue-950/20 dark:border-blue-700 p-4"
        role="note"
      >
        <p className="text-sm text-blue-800 dark:text-blue-300">
          <span className="font-semibold">Advisory only.</span> AI features provide automated
          analysis based on your data. They do not constitute tax, financial, or legal advice.
          Always consult a registered tax agent or qualified accountant before making compliance
          decisions.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b pb-2" role="tablist" aria-label="AI features">
        {(['chatbot', 'anomalies', 'forecast'] as Tab[]).map((tab) => (
          <Button
            key={tab}
            variant={activeTab === tab ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab(tab)}
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`tabpanel-${tab}`}
            data-tour={
              tab === 'chatbot' ? 'ai-chatbot' : tab === 'anomalies' ? 'ai-anomaly' : 'ai-forecast'
            }
          >
            {tab === 'chatbot'
              ? 'Chatbot'
              : tab === 'anomalies'
                ? 'Anomaly Detection'
                : 'BAS Forecast'}
          </Button>
        ))}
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
  const [sessionId, setSessionId] = useState('');
  const chat = useAiChat(client);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
    <Card>
      <CardHeader>
        <CardTitle>Data Analysis Chatbot</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg h-96 flex flex-col" role="log" aria-label="Chat messages">
          <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite">
            {messages.length === 0 && (
              <p className="text-center text-muted-foreground text-sm mt-8">
                Ask questions about your tax compliance position, BAS status, or obligations.
              </p>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-4 py-2 text-sm ${
                    msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="border-t p-3 flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !isReadOnly && handleSend()}
              placeholder={
                isReadOnly ? 'Chat is read-only for your role' : 'Ask about your compliance...'
              }
              className="flex-1 rounded-md border px-3 py-2 text-sm bg-background"
              disabled={isReadOnly}
              aria-label="Chat message input"
            />
            <Button
              onClick={handleSend}
              disabled={isReadOnly || !input.trim() || chat.isPending}
              loading={chat.isPending}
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
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Anomaly Detection</CardTitle>
            <Button onClick={handleScan} disabled={scan.isPending} loading={scan.isPending}>
              Run Scan
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Statistical analysis comparing PAYGW rates and GST amounts across your periods. A{' '}
            <span className="font-medium">Z-score</span> measures how far a value deviates from the
            average — scores above 2.0 or below -2.0 indicate unusual activity worth investigating.
            These are statistical flags, not compliance failures.
          </p>
          {isLoading ? (
            <p className="text-muted-foreground" role="status" aria-busy="true">
              Loading anomalies...
            </p>
          ) : anomalies.length === 0 ? (
            <p className="text-muted-foreground">No anomalies detected. Run a scan to check.</p>
          ) : (
            <div className="space-y-3">
              {anomalies.map((anomaly) => (
                <div
                  key={anomaly.id}
                  className="rounded-lg border p-4 flex items-start justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={severityColors[anomaly.severity] || 'default'}>
                        {anomaly.anomalyType}
                      </Badge>
                      {anomaly.acknowledged && <Badge variant="secondary">Acknowledged</Badge>}
                    </div>
                    <p className="text-sm">{anomaly.description}</p>
                    <p className="text-xs text-muted-foreground">
                      Z-score: {anomaly.zScore?.toFixed(2)}
                    </p>
                  </div>
                  {!anomaly.acknowledged && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => acknowledge.mutate(anomaly.id)}
                      disabled={acknowledge.isPending}
                    >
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
    INCREASING: 'text-red-600',
    DECREASING: 'text-green-600',
    STABLE: 'text-muted-foreground',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>BAS Forecast</CardTitle>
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
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">Predicted PAYGW</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(data.forecast.nextPeriod.paygwCents)}
                </p>
                <p className={`text-sm ${trendColors[data.forecast.trends.paygw] || ''}`}>
                  {data.forecast.trends.paygw}
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">Predicted GST</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(data.forecast.nextPeriod.gstCents)}
                </p>
                <p className={`text-sm ${trendColors[data.forecast.trends.gst] || ''}`}>
                  {data.forecast.trends.gst}
                </p>
              </div>
              <div className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">Total Predicted</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(data.forecast.nextPeriod.totalCents)}
                </p>
                <Badge>{data.forecast.confidence} confidence</Badge>
              </div>
            </div>

            {data.historical.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">
                  Historical Data ({data.historical.length} periods)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm" aria-label="Historical BAS data">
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
