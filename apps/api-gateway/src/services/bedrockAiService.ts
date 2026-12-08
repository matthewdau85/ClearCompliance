// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Bedrock AI Service — replaces `aiService.ts` (deleted, item 4).
 *
 * Provides AI-powered compliance features:
 * 1. Anomaly detection (statistical — no external API needed)
 * 2. Predictive compliance (time-series forecasting)
 * 3. Natural language search (AWS Bedrock, Sydney `au` profile)
 * 4. Smart categorization (AWS Bedrock, Sydney `au` profile)
 * 5. Compliance chatbot (AWS Bedrock, Sydney `au` profile)
 *
 * The first-party Anthropic API path is gone: there is no Anthropic API
 * key, no first-party Anthropic endpoint call, and no fallback to any
 * other provider or region. All model calls go through
 * `CanonicalBedrockClient` (Sydney `ap-southeast-2`, `au` inference
 * profiles only, TFN refusal before any network call, per-call token caps).
 * The client is injected; when it is `null` (Bedrock not configured) the
 * service degrades to exactly the same local fallbacks the old service
 * used with no API key. Anomaly detection and BAS forecasting are
 * deterministic and local-only, unchanged from the old service.
 *
 * Model routing (pricing-tree convention): Haiku for the bounded
 * search/categorise tasks, Sonnet for chat.
 *
 * Per-client consent is NOT in this file: routes still enforce the
 * existing org-level `aiDataConsentAt` gate. Wiring the pricing tree's
 * per-client consent + metering gate layer (`aiFeatureGate`, `aiConsent`,
 * `AiCallLog`) is follow-up work — that layer lives in an unmerged patch
 * tree and was deliberately not copied into this PR.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';
import { BEDROCK_AU_REGION, type CanonicalBedrockClient } from './ai/bedrockClient.js';
import { createCanonicalBedrockClientFromEnv } from './ai/awsBedrockConverseAdapter.js';

/**
 * AI Service — combines statistical analysis and Bedrock LLM capabilities.
 *
 * Pass a `CanonicalBedrockClient` to enable AI features, or `null` (the
 * default) to run with local fallbacks only. Use
 * `createBedrockAiService()` to build one from environment variables.
 */
export class BedrockAiService {
  constructor(
    private prisma: PrismaClient,
    private bedrock: CanonicalBedrockClient | null = null,
  ) {}

  // =========================================================================
  // 1. ANOMALY DETECTION (Statistical — no external API)
  // =========================================================================

  /**
   * Detect anomalies in PAYGW patterns across periods.
   *
   * Uses z-score analysis to identify:
   * - PAYGW_SPIKE: Unusually high withholding (employee earning much more than average)
   * - PAYGW_DROP: Unusually low withholding (potential misclassification)
   * - GST_VARIANCE: GST collected deviates significantly from historical pattern
   */
  async detectAnomalies(organisationId: string) {
    // Get all periods with their ledger entry aggregates
    const periods = await this.prisma.period.findMany({
      where: { organisationId, status: { in: ['LOCKED', 'OPEN'] } },
      orderBy: { startDate: 'asc' },
    });

    if (periods.length < 2) {
      return { anomalies: [], message: 'Need at least 2 periods for anomaly detection' };
    }

    const periodData: Array<{
      periodId: string;
      periodStart: Date;
      totalPayrollGross: number;
      totalPaygwWithheld: number;
      totalGstCollected: number;
      effectivePaygwRate: number;
    }> = [];

    // Batch-fetch all ledger entries for all periods in one query (N+1 fix, 6.4i)
    const allEntries = await this.prisma.ledgerEntry.findMany({
      where: { organisationId, periodId: { in: periods.map((p) => p.id) } },
    });
    const entriesByPeriod = new Map<string, typeof allEntries>();
    for (const entry of allEntries) {
      const list = entriesByPeriod.get(entry.periodId) ?? [];
      list.push(entry);
      entriesByPeriod.set(entry.periodId, list);
    }

    for (const period of periods) {
      const entries = entriesByPeriod.get(period.id) ?? [];

      const totalPayrollGross = entries
        .filter((e) => e.entryType === 'PAYROLL_GROSS')
        .reduce((sum, e) => sum + Math.abs(e.amountCents), 0);

      const totalPaygwWithheld = entries
        .filter((e) => e.entryType === 'PAYGW_WITHHELD')
        .reduce((sum, e) => sum + e.amountCents, 0);

      const totalGstCollected = entries
        .filter((e) => e.entryType === 'GST_COLLECTED')
        .reduce((sum, e) => sum + e.amountCents, 0);

      const effectivePaygwRate = totalPayrollGross > 0 ? totalPaygwWithheld / totalPayrollGross : 0;

      periodData.push({
        periodId: period.id,
        periodStart: period.startDate,
        totalPayrollGross,
        totalPaygwWithheld,
        totalGstCollected,
        effectivePaygwRate,
      });
    }

    const anomalies: Array<{
      anomalyType: string;
      severity: string;
      title: string;
      description: string;
      periodId: string;
      evidence: Record<string, unknown>;
    }> = [];

    // Z-score analysis on PAYGW effective rate
    const rates = periodData.map((p) => p.effectivePaygwRate).filter((r) => r > 0);
    if (rates.length >= 3) {
      const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
      const stdDev = Math.sqrt(rates.reduce((sum, r) => sum + (r - mean) ** 2, 0) / rates.length);

      if (stdDev > 0) {
        for (const pd of periodData) {
          if (pd.effectivePaygwRate === 0) continue;
          const zScore = (pd.effectivePaygwRate - mean) / stdDev;

          if (zScore > 2) {
            anomalies.push({
              anomalyType: 'PAYGW_SPIKE',
              severity: zScore > 3 ? 'CRITICAL' : 'WARNING',
              title: `PAYGW rate spike detected`,
              description: `Effective PAYGW rate of ${(pd.effectivePaygwRate * 100).toFixed(1)}% is ${zScore.toFixed(1)} standard deviations above the mean (${(mean * 100).toFixed(1)}%). This may indicate a high-income employee, back-pay, or data entry error.`,
              periodId: pd.periodId,
              evidence: {
                effectiveRate: pd.effectivePaygwRate,
                meanRate: mean,
                zScore,
                totalPayrollGross: pd.totalPayrollGross,
                totalPaygwWithheld: pd.totalPaygwWithheld,
              },
            });
          } else if (zScore < -2) {
            anomalies.push({
              anomalyType: 'PAYGW_DROP',
              severity: zScore < -3 ? 'CRITICAL' : 'WARNING',
              title: `PAYGW rate drop detected`,
              description: `Effective PAYGW rate of ${(pd.effectivePaygwRate * 100).toFixed(1)}% is ${Math.abs(zScore).toFixed(1)} standard deviations below the mean (${(mean * 100).toFixed(1)}%). This may indicate worker misclassification, missing withholding, or a data error.`,
              periodId: pd.periodId,
              evidence: {
                effectiveRate: pd.effectivePaygwRate,
                meanRate: mean,
                zScore,
                totalPayrollGross: pd.totalPayrollGross,
                totalPaygwWithheld: pd.totalPaygwWithheld,
              },
            });
          }
        }
      }
    }

    // Z-score analysis on GST collected
    const gstAmounts = periodData.map((p) => p.totalGstCollected).filter((g) => g > 0);
    if (gstAmounts.length >= 3) {
      const gstMean = gstAmounts.reduce((a, b) => a + b, 0) / gstAmounts.length;
      const gstStdDev = Math.sqrt(
        gstAmounts.reduce((sum, g) => sum + (g - gstMean) ** 2, 0) / gstAmounts.length,
      );

      if (gstStdDev > 0) {
        for (const pd of periodData) {
          if (pd.totalGstCollected === 0) continue;
          const zScore = (pd.totalGstCollected - gstMean) / gstStdDev;

          if (Math.abs(zScore) > 2) {
            anomalies.push({
              anomalyType: 'GST_VARIANCE',
              severity: Math.abs(zScore) > 3 ? 'CRITICAL' : 'WARNING',
              title: `GST collection ${zScore > 0 ? 'spike' : 'drop'} detected`,
              description: `GST collected of $${(pd.totalGstCollected / 100).toFixed(2)} is ${Math.abs(zScore).toFixed(1)} standard deviations ${zScore > 0 ? 'above' : 'below'} the mean ($${(gstMean / 100).toFixed(2)}). Review for ${zScore > 0 ? 'one-off large sales' : 'missing invoices'}.`,
              periodId: pd.periodId,
              evidence: {
                totalGstCollected: pd.totalGstCollected,
                meanGst: gstMean,
                zScore,
              },
            });
          }
        }
      }
    }

    // Store anomalies
    for (const anomaly of anomalies) {
      await this.prisma.aiAnomalyAlert.create({
        data: {
          organisationId,
          periodId: anomaly.periodId,
          anomalyType: anomaly.anomalyType,
          severity: anomaly.severity,
          title: anomaly.title,
          description: anomaly.description,
          evidence: anomaly.evidence as any,
        },
      });
    }

    return { anomalies, periodsAnalyzed: periodData.length };
  }

  /**
   * List anomaly alerts for an organisation
   */
  async listAnomalies(organisationId: string, acknowledged?: boolean) {
    const where: { organisationId: string; acknowledged?: boolean } = { organisationId };
    if (acknowledged !== undefined) where.acknowledged = acknowledged;

    return this.prisma.aiAnomalyAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Acknowledge an anomaly alert
   */
  async acknowledgeAnomaly(organisationId: string, anomalyId: string) {
    const existing = await this.prisma.aiAnomalyAlert.findFirst({
      where: { id: anomalyId, organisationId },
    });
    if (!existing) {
      throw new Error('Anomaly alert not found');
    }
    return this.prisma.aiAnomalyAlert.update({
      where: { id: anomalyId },
      data: { acknowledged: true, acknowledgedAt: new Date() },
    });
  }

  // =========================================================================
  // 2. PREDICTIVE COMPLIANCE (Time-series forecasting)
  // =========================================================================

  /**
   * Forecast next period's BAS liability using linear regression on historical data.
   */
  async forecastBAS(organisationId: string) {
    const periods = await this.prisma.period.findMany({
      where: { organisationId, status: 'LOCKED' },
      orderBy: { startDate: 'asc' },
    });

    if (periods.length < 2) {
      return { forecast: null, message: 'Need at least 2 locked periods for forecasting' };
    }

    const historicalData: Array<{
      periodIndex: number;
      periodLabel: string;
      paygwCents: number;
      gstCents: number;
      totalCents: number;
    }> = [];

    for (let i = 0; i < periods.length; i++) {
      const period = periods[i]!;
      const entries = await this.prisma.ledgerEntry.findMany({
        where: { organisationId, periodId: period.id },
      });

      const paygw = entries
        .filter((e) => e.entryType === 'PAYGW_WITHHELD')
        .reduce((s, e) => s + e.amountCents, 0);
      const gst = entries
        .filter((e) => e.entryType === 'GST_COLLECTED')
        .reduce((s, e) => s + e.amountCents, 0);
      const gstPaid = entries
        .filter((e) => e.entryType === 'GST_PAID')
        .reduce((s, e) => s + Math.abs(e.amountCents), 0);

      historicalData.push({
        periodIndex: i,
        periodLabel: period.startDate.toISOString().slice(0, 7),
        paygwCents: paygw,
        gstCents: gst - gstPaid,
        totalCents: paygw + (gst - gstPaid),
      });
    }

    // Simple linear regression: y = slope * x + intercept
    const n = historicalData.length;
    const nextIndex = n;

    const forecast = (values: number[]) => {
      const xs = values.map((_, i) => i);
      const sumX = xs.reduce((a, b) => a + b, 0);
      const sumY = values.reduce((a, b) => a + b, 0);
      const sumXY = xs.reduce((s, x, i) => s + x * (values[i] ?? 0), 0);
      const sumX2 = xs.reduce((s, x) => s + x * x, 0);

      const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
      const intercept = (sumY - slope * sumX) / n;
      const predicted = Math.round(slope * nextIndex + intercept);

      return {
        predicted: Math.max(0, predicted),
        slope: Math.round(slope),
        trend: slope > 0 ? 'INCREASING' : slope < 0 ? 'DECREASING' : 'STABLE',
      };
    };

    const paygwForecast = forecast(historicalData.map((d) => d.paygwCents));
    const gstForecast = forecast(historicalData.map((d) => d.gstCents));
    const totalForecast = forecast(historicalData.map((d) => d.totalCents));

    return {
      forecast: {
        nextPeriod: {
          paygwCents: paygwForecast.predicted,
          gstNetCents: gstForecast.predicted,
          totalPayableCents: totalForecast.predicted,
        },
        trends: {
          paygw: paygwForecast.trend,
          gst: gstForecast.trend,
          total: totalForecast.trend,
        },
        confidence: n >= 4 ? 'HIGH' : n >= 3 ? 'MEDIUM' : 'LOW',
        basedOnPeriods: n,
      },
      historical: historicalData,
    };
  }

  // =========================================================================
  // 3. NATURAL LANGUAGE SEARCH (Bedrock)
  // =========================================================================

  /**
   * Translate a natural language query into structured database results.
   *
   * The model only ever sees the query plus period/account structure; the
   * ledger lookup itself runs locally afterwards. With no Bedrock client,
   * or on any Bedrock failure, this degrades to the local keyword search.
   * A TFN-shaped payload is refused by the client before any network call
   * and likewise degrades to the local search (the TFN never leaves the
   * server).
   */
  async naturalLanguageSearch(organisationId: string, query: string) {
    // Gather context about the organisation's data
    const periods = await this.prisma.period.findMany({
      where: { organisationId },
      select: { id: true, periodType: true, startDate: true, endDate: true, status: true },
      orderBy: { startDate: 'desc' },
      take: 10,
    });

    const accounts = await this.prisma.account.findMany({
      where: { organisationId },
      select: { id: true, code: true, name: true, accountType: true, isDesignatedTaxAccount: true },
    });

    if (!this.bedrock) {
      // Fallback: basic keyword search without AI
      return this.fallbackSearch(organisationId, query);
    }

    // The canonical client carries a fixed system prompt; the per-call task
    // framing goes in the user text.
    const userText =
      `You are a compliance data query assistant for ClearCompliance. Given a natural language query, determine which ledger entries to search for.\n\n` +
      `Available data:\n- Periods: ${JSON.stringify(periods)}\n- Accounts: ${JSON.stringify(accounts)}\n` +
      `- Entry types: FUNDING_ALLOCATED, PAYROLL_GROSS, PAYGW_WITHHELD, GST_COLLECTED, GST_PAID, SUPER_CONTRIBUTED, BAS_PAYMENT, ADJUSTMENT, REVERSAL\n\n` +
      `Respond with ONLY a JSON object (no markdown, no explanation):\n{\n  "periodIds": ["..."] or null,\n  "entryTypes": ["..."] or null,\n  "accountIds": ["..."] or null,\n  "minAmountCents": number or null,\n  "maxAmountCents": number or null,\n  "description": "human-readable summary of what was searched"\n}\n\nQuery: ${query}`;

    let response: string;
    try {
      const result = await this.bedrock.invoke({
        modelFamily: 'haiku',
        userText,
        maxOutputTokens: 256,
      });
      response = result.text;
    } catch {
      // Bedrock failure (including TFN refusal) never sends the query to a
      // model — degrade to the local keyword search.
      return this.fallbackSearch(organisationId, query);
    }

    try {
      const filters = JSON.parse(response);
      const where: Record<string, unknown> = { organisationId };
      if (filters.periodIds) where.periodId = { in: filters.periodIds };
      if (filters.entryTypes) where.entryType = { in: filters.entryTypes };
      if (filters.accountIds) where.accountId = { in: filters.accountIds };
      if (filters.minAmountCents || filters.maxAmountCents) {
        where.amountCents = {};
        if (filters.minAmountCents)
          (where.amountCents as Record<string, number>).gte = filters.minAmountCents;
        if (filters.maxAmountCents)
          (where.amountCents as Record<string, number>).lte = filters.maxAmountCents;
      }

      const entries = await this.prisma.ledgerEntry.findMany({
        where: where as any,
        include: { account: true, period: true },
        orderBy: { postedAt: 'desc' },
        take: 50,
      });

      return {
        query,
        interpretation: filters.description || 'AI-interpreted search',
        filters,
        results: entries,
        resultCount: entries.length,
      };
    } catch {
      return this.fallbackSearch(organisationId, query);
    }
  }

  private async fallbackSearch(organisationId: string, query: string) {
    // Basic keyword-based search
    const entries = await this.prisma.ledgerEntry.findMany({
      where: {
        organisationId,
        description: { contains: query, mode: 'insensitive' },
      },
      include: { account: true },
      orderBy: { postedAt: 'desc' },
      take: 50,
    });

    return {
      query,
      interpretation: `Keyword search for "${query}"`,
      filters: { keyword: query },
      results: entries,
      resultCount: entries.length,
    };
  }

  // =========================================================================
  // 4. SMART CATEGORIZATION (Bedrock)
  // =========================================================================

  /**
   * Auto-classify a bank feed transaction into the correct ledger entry type.
   *
   * With no Bedrock client, or on any Bedrock failure, this degrades to the
   * rule-based categorisation. A TFN-shaped payload is refused by the
   * client before any network call and likewise degrades to the rules
   * (the TFN never leaves the server).
   */
  async categorizeTransaction(
    organisationId: string,
    transaction: { description: string; amountCents: number; date: string; reference?: string },
  ) {
    const accounts = await this.prisma.account.findMany({
      where: { organisationId },
      select: { id: true, code: true, name: true, accountType: true },
    });

    if (!this.bedrock) {
      // Rule-based fallback
      return this.ruleBasedCategorization(transaction, accounts);
    }

    // The canonical client carries a fixed system prompt; the per-call task
    // framing goes in the user text.
    const userText =
      `You are a transaction categorization engine for Australian tax compliance. Given a bank transaction, determine the correct ledger entry type and account.\n\n` +
      `Available entry types:\n- FUNDING_ALLOCATED: Cash deposits, transfers in\n- PAYROLL_GROSS: Salary/wage payments to employees\n- PAYGW_WITHHELD: Tax withheld from employee payments\n- GST_COLLECTED: GST charged on sales\n- GST_PAID: GST paid on purchases\n- SUPER_CONTRIBUTED: Superannuation payments\n- BAS_PAYMENT: BAS payments to ATO\n- ADJUSTMENT: Manual corrections\n\n` +
      `Available accounts: ${JSON.stringify(accounts)}\n\n` +
      `Transaction: ${JSON.stringify(transaction)}\n\n` +
      `Respond with ONLY a JSON object:\n{\n  "entryType": "...",\n  "accountId": "..." or null,\n  "confidence": 0.0 to 1.0,\n  "reasoning": "brief explanation"\n}`;

    let response: string;
    try {
      const result = await this.bedrock.invoke({
        modelFamily: 'haiku',
        userText,
        maxOutputTokens: 256,
      });
      response = result.text;
    } catch {
      // Bedrock failure (including TFN refusal) — degrade to the rules.
      return this.ruleBasedCategorization(transaction, accounts);
    }

    try {
      return JSON.parse(response);
    } catch {
      return this.ruleBasedCategorization(transaction, accounts);
    }
  }

  private ruleBasedCategorization(
    transaction: { description: string; amountCents: number },
    accounts: Array<{ id: string; code: string; name: string; accountType: string }>,
  ) {
    const desc = transaction.description.toLowerCase();
    const operatingAccount = accounts.find((a) => a.accountType === 'OPERATING');

    if (desc.includes('payroll') || desc.includes('salary') || desc.includes('wages')) {
      return {
        entryType: 'PAYROLL_GROSS',
        accountId: operatingAccount?.id ?? null,
        confidence: 0.7,
        reasoning: 'Keyword match: payroll/salary/wages',
      };
    }
    if (desc.includes('super') || desc.includes('superannuation')) {
      return {
        entryType: 'SUPER_CONTRIBUTED',
        accountId: operatingAccount?.id ?? null,
        confidence: 0.7,
        reasoning: 'Keyword match: super/superannuation',
      };
    }
    if (desc.includes('gst') || desc.includes('tax office') || desc.includes('ato')) {
      return {
        entryType: 'BAS_PAYMENT',
        accountId: operatingAccount?.id ?? null,
        confidence: 0.5,
        reasoning: 'Keyword match: GST/ATO',
      };
    }
    if (transaction.amountCents > 0) {
      return {
        entryType: 'FUNDING_ALLOCATED',
        accountId: operatingAccount?.id ?? null,
        confidence: 0.3,
        reasoning: 'Default: positive amount = funding',
      };
    }

    return {
      entryType: 'ADJUSTMENT',
      accountId: operatingAccount?.id ?? null,
      confidence: 0.2,
      reasoning: 'Low confidence — manual review recommended',
    };
  }

  // =========================================================================
  // 5. COMPLIANCE CHATBOT (Bedrock with org context)
  // =========================================================================

  /**
   * Compliance chatbot — answers questions using the organisation's actual data.
   *
   * The model sees the org-context aggregates plus the conversation history
   * as text (the canonical client is single-turn; history is serialised
   * into the user text). With no Bedrock client, this returns the same
   * local templated answer the old service returned with no API key. On a
   * Bedrock failure it returns an explicit "AI unavailable" notice that is
   * NOT stored as an assistant reply — never persist a fabricated answer.
   * A TFN refusal is different: it is stored, so the history explains why
   * there is no answer.
   */
  async chat(organisationId: string, userId: string, sessionId: string, userMessage: string) {
    // Gather org context
    const context = await this.gatherOrgContext(organisationId);

    // Get conversation history
    const history = await this.prisma.aiChatMessage.findMany({
      where: { organisationId, sessionId },
      orderBy: { createdAt: 'asc' },
      take: 20, // Last 20 messages
    });

    // Store user message
    await this.prisma.aiChatMessage.create({
      data: {
        organisationId,
        userId,
        sessionId,
        role: 'user',
        content: userMessage,
        contextSummary: context as any,
      },
    });

    if (!this.bedrock) {
      const fallbackResponse = BedrockAiService.withNotAdviceDisclaimer(
        this.generateFallbackResponse(userMessage, context),
      );
      await this.prisma.aiChatMessage.create({
        data: { organisationId, userId, sessionId, role: 'assistant', content: fallbackResponse },
      });
      return { role: 'assistant', content: fallbackResponse, context };
    }

    // The canonical client carries a fixed system prompt; the org context,
    // history and rules go in the user text.
    const historyText = history.map((m) => `${m.role}: ${m.content}`).join('\n');
    const userText =
      `You are ClearBot, the AI compliance assistant for ClearCompliance. You help users understand their tax compliance position using their actual data.\n\n` +
      `## Organisation Context\n${JSON.stringify(context, null, 2)}\n\n` +
      `## Conversation history (most recent last)\n${historyText}\n\n` +
      `## Rules\n- Answer based on the actual data shown above\n- Reference specific periods, amounts, and statuses\n` +
      `- Use Australian tax terminology correctly\n- If asked about something not in the data, say so\n- Be concise and actionable\n` +
      `- Format monetary amounts as AUD (e.g., $1,234.56)\n- Convert cents to dollars for readability (divide by 100)\n` +
      `- If the user asks about calculations, explain the ATO formula used\n\n` +
      `## New user message\n${userMessage}`;

    let result;
    try {
      result = await this.bedrock.invoke({ modelFamily: 'sonnet', userText });
    } catch (error) {
      if (isTfnRefusal(error)) {
        // The message looks like it contains a TFN. Say so plainly and
        // store the refusal so the history explains why there is no answer.
        const refusal = BedrockAiService.withNotAdviceDisclaimer(
          'I cannot send that message to the AI assistant because it appears to contain a Tax File Number. ' +
            'Tax File Numbers are never sent to AI. Please rephrase your question without the TFN — ' +
            'for example, ask about a period, a balance, or a BAS return.',
        );
        await this.prisma.aiChatMessage.create({
          data: { organisationId, userId, sessionId, role: 'assistant', content: refusal },
        });
        return { role: 'assistant', content: refusal, context };
      }
      // Bedrock unavailable: explicit notice, NOT stored as an assistant
      // reply (never persist a fabricated answer).
      const unavailable = BedrockAiService.withNotAdviceDisclaimer(AI_UNAVAILABLE_NOTICE);
      return { role: 'assistant', content: unavailable, context };
    }

    // Enforce the not-advice disclaimer in CODE on every response — never rely on
    // the model to include it (TPB-1). Idempotent: skipped if already present.
    const response = BedrockAiService.withNotAdviceDisclaimer(result.text);

    // Store assistant response, with the model/region record for the s 30 file.
    await this.prisma.aiChatMessage.create({
      data: {
        organisationId,
        userId,
        sessionId,
        role: 'assistant',
        content: response,
        contextSummary: {
          model: 'bedrock-au',
          inferenceProfileId: result.inferenceProfileId,
          region: BEDROCK_AU_REGION,
        } as any,
      },
    });

    return { role: 'assistant', content: response, context };
  }

  /**
   * Not-advice disclaimer, appended server-side to every chat answer regardless
   * of model output or fallback path (TPB tax-agent-service boundary, TPB-1).
   */
  private static readonly NOT_ADVICE_DISCLAIMER =
    'Note: This is automated general information only and does not constitute tax, financial ' +
    'or legal advice. Please consult a registered tax agent or qualified accountant before acting.';

  static withNotAdviceDisclaimer(content: string): string {
    if (content.includes('does not constitute tax')) return content;
    return `${content}\n\n${BedrockAiService.NOT_ADVICE_DISCLAIMER}`;
  }

  /**
   * Gather comprehensive org context for the chatbot
   */
  private async gatherOrgContext(organisationId: string) {
    const [periods, accounts, alerts, basReturns, recentEntries] = await Promise.all([
      this.prisma.period.findMany({
        where: { organisationId },
        orderBy: { startDate: 'desc' },
        take: 5,
      }),
      this.prisma.account.findMany({
        where: { organisationId },
        select: {
          id: true,
          code: true,
          name: true,
          accountType: true,
          isDesignatedTaxAccount: true,
        },
      }),
      this.prisma.alert.findMany({
        where: { organisationId, acknowledged: false },
        take: 10,
      }),
      this.prisma.basReturn.findMany({
        where: { organisationId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      this.prisma.ledgerEntry.findMany({
        where: { organisationId },
        orderBy: { postedAt: 'desc' },
        take: 20,
        include: { account: { select: { code: true, name: true } } },
      }),
    ]);

    // Calculate tax account balances using groupBy (N+1 fix, 6.4i)
    const taxAccounts = accounts.filter((a) => a.isDesignatedTaxAccount);
    const accountIds = taxAccounts.map((a) => a.id);
    const aggregations =
      accountIds.length > 0
        ? await this.prisma.ledgerEntry.groupBy({
            by: ['accountId'],
            where: { organisationId, accountId: { in: accountIds } },
            _sum: { amountCents: true },
          })
        : [];
    const balanceMap = new Map(aggregations.map((a) => [a.accountId, a._sum.amountCents || 0]));
    const balances: Record<string, number> = {};
    for (const ta of taxAccounts) {
      balances[ta.code] = balanceMap.get(ta.id) ?? 0;
    }

    return {
      periods: periods.map((p) => ({
        id: p.id,
        type: p.periodType,
        start: p.startDate.toISOString().slice(0, 10),
        end: p.endDate.toISOString().slice(0, 10),
        status: p.status,
      })),
      taxAccountBalances: Object.fromEntries(
        Object.entries(balances).map(([code, cents]) => [code, `$${(cents / 100).toFixed(2)}`]),
      ),
      activeAlerts: alerts.map((a) => ({
        type: a.alertType,
        severity: a.severity,
        title: a.title,
      })),
      basReturns: basReturns.map((b) => ({
        id: b.id,
        period: b.periodType,
        status: b.status,
        totalPayable: `$${(b.totalPayableCents / 100).toFixed(2)}`,
      })),
      recentEntryTypes: [...new Set(recentEntries.map((e) => e.entryType))],
      accountCount: accounts.length,
    };
  }

  /**
   * Fallback response when no API key is configured
   */
  private generateFallbackResponse(message: string, context: Record<string, unknown>): string {
    const msg = message.toLowerCase();

    if (msg.includes('period') || msg.includes('status')) {
      const periods = context.periods as Array<{ type: string; start: string; status: string }>;
      return `Here are your recent periods:\n${periods.map((p) => `- ${p.type} ${p.start}: ${p.status}`).join('\n')}\n\nFor detailed analysis, configure Bedrock AI for AI-powered responses.`;
    }

    if (msg.includes('balance') || msg.includes('tax') || msg.includes('holding')) {
      return `Tax account balances:\n${JSON.stringify(context.taxAccountBalances, null, 2)}\n\nFor detailed analysis, configure Bedrock AI.`;
    }

    if (msg.includes('alert') || msg.includes('warning')) {
      const alerts = context.activeAlerts as Array<{
        type: string;
        severity: string;
        title: string;
      }>;
      if (alerts.length === 0) return 'No active alerts. Your compliance status looks good.';
      return `Active alerts (${alerts.length}):\n${alerts.map((a) => `- [${a.severity}] ${a.title}`).join('\n')}`;
    }

    if (msg.includes('bas')) {
      const bas = context.basReturns as Array<{ status: string; totalPayable: string }>;
      if (bas.length === 0)
        return 'No BAS returns found. Prepare a BAS from a locked period using POST /bas/prepare.';
      return `Recent BAS returns:\n${bas.map((b) => `- ${b.status}: ${b.totalPayable}`).join('\n')}`;
    }

    return `I can help with:\n- Period status and management\n- Tax account balances\n- Compliance alerts\n- BAS return status\n- PAYGW and GST calculations\n\nAsk me a specific question! For AI-powered natural language responses, configure Bedrock AI.`;
  }

  /**
   * Get chat history for a session
   */
  async getChatHistory(organisationId: string, sessionId: string) {
    return this.prisma.aiChatMessage.findMany({
      where: { organisationId, sessionId },
      orderBy: { createdAt: 'asc' },
    });
  }
}

/** Returned to the user when Bedrock cannot answer (never a fabricated answer). */
const AI_UNAVAILABLE_NOTICE =
  'The AI assistant is unavailable right now. Your data has not been sent anywhere. ' +
  'Please try again later, or use the ledger search and BAS pages directly.';

function isTfnRefusal(error: unknown): boolean {
  return error instanceof Error && error.message.includes('Tax File Number');
}

/**
 * Build a `BedrockAiService` from environment variables. Returns a service
 * with AI disabled (local fallbacks only) when Bedrock is not configured;
 * throws fail-closed when Bedrock is half-configured (see
 * `createCanonicalBedrockClientFromEnv`).
 */
export function createBedrockAiService(
  prisma: PrismaClient,
  env: Record<string, string | undefined> = process.env,
): BedrockAiService {
  return new BedrockAiService(prisma, createCanonicalBedrockClientFromEnv(env));
}
