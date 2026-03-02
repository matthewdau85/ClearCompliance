// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * AI Routes
 *
 * Endpoints for AI-powered compliance features.
 *
 * POST /ai/consent         — Record AI cross-border data consent (APP 8)
 * POST /ai/chat            — Compliance chatbot (requires consent)
 * POST /ai/search          — Natural language search (requires consent)
 * POST /ai/categorize      — Smart transaction categorization (requires consent)
 * GET  /ai/anomalies       — List anomaly alerts (local, no consent needed)
 * POST /ai/anomalies/scan  — Run anomaly detection (local, no consent needed)
 * POST /ai/anomalies/:id/ack — Acknowledge anomaly
 * GET  /ai/forecast        — Predictive BAS forecast (local, no consent needed)
 * GET  /ai/chat/history/:sessionId — Get chat history
 */

import type { FastifyInstance } from 'fastify';
import { requireRole, type AuthContext } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { AiService } from '../services/aiService.js';
import { z } from 'zod';
import { randomUUID } from 'crypto';

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(4000),
  sessionId: z.string().optional(),
});

const SearchRequestSchema = z.object({
  query: z.string().min(1).max(1000),
});

const CategorizeRequestSchema = z.object({
  description: z.string().min(1),
  amountCents: z.number().int(),
  date: z.string(),
  reference: z.string().optional(),
});

const AI_DISCLAIMER =
  'AI-generated analysis only. Does not constitute tax, financial, or legal advice. ' +
  'Always verify with a registered tax agent or qualified accountant before making compliance decisions.';

const CROSS_BORDER_DISCLOSURE_NOTICE =
  'This feature processes data using an AI service hosted outside Australia (Anthropic, USA). ' +
  'By using AI features, you consent to cross-border disclosure of de-identified financial data ' +
  'in accordance with Australian Privacy Principle 8.';

/**
 * Verify that the organisation has consented to cross-border AI data disclosure
 * (Australian Privacy Principle 8). Required for endpoints that send data to
 * Anthropic's API (hosted in the USA).
 */
async function requireAiConsent(fastify: FastifyInstance, auth: AuthContext): Promise<void> {
  const org = await fastify.prisma.organisation.findUnique({
    where: { id: auth.organisationId },
    select: { aiDataConsentAt: true },
  });
  if (!org?.aiDataConsentAt) {
    const err = new Error(
      'AI cross-border data consent required. ' +
        'Your organisation must consent to cross-border disclosure under APP 8 before using AI features. ' +
        'Use PATCH /v1/org/settings with aiDataConsentAt to record consent.',
    );
    (err as Error & { statusCode: number }).statusCode = 403;
    throw err;
  }
}

export async function aiRoutes(fastify: FastifyInstance) {
  // =========================================================================
  // CONSENT ENDPOINT
  // =========================================================================

  fastify.post(
    '/ai/consent',
    {
      schema: {
        tags: ['ai'],
        summary: 'Record AI cross-border data consent',
        description: CROSS_BORDER_DISCLOSURE_NOTICE,
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      await fastify.prisma.organisation.update({
        where: { id: auth.organisationId },
        data: { aiDataConsentAt: new Date() },
      });
      return {
        consented: true,
        notice: CROSS_BORDER_DISCLOSURE_NOTICE,
        message: 'Cross-border AI data disclosure consent recorded.',
      };
    },
  );

  // =========================================================================
  // CHATBOT
  // =========================================================================

  fastify.post(
    '/ai/chat',
    {
      schema: {
        tags: ['ai'],
        summary: 'Compliance chatbot',
        description:
          'Ask questions about your tax compliance position. Context-aware — uses your actual data.',
        body: {
          type: 'object',
          properties: {
            message: { type: 'string' },
            sessionId: { type: 'string' },
          },
          required: ['message'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      await requireAiConsent(fastify, auth);
      const body = ChatRequestSchema.parse(request.body);
      const sessionId = body.sessionId || randomUUID();

      const service = new AiService(fastify.prisma);
      const response = await service.chat(
        auth.organisationId,
        auth.userId,
        sessionId,
        body.message,
      );

      return {
        ...response,
        sessionId,
        disclaimer: AI_DISCLAIMER,
        crossBorderNotice: CROSS_BORDER_DISCLOSURE_NOTICE,
      };
    },
  );

  fastify.get(
    '/ai/chat/history/:sessionId',
    {
      schema: {
        tags: ['ai'],
        summary: 'Get chat history for a session',
        params: {
          type: 'object',
          properties: { sessionId: { type: 'string' } },
          required: ['sessionId'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const { sessionId } = request.params as { sessionId: string };
      const service = new AiService(fastify.prisma);
      const messages = await service.getChatHistory(auth.organisationId, sessionId);
      return { messages, sessionId };
    },
  );

  // =========================================================================
  // NATURAL LANGUAGE SEARCH
  // =========================================================================

  fastify.post(
    '/ai/search',
    {
      schema: {
        tags: ['ai'],
        summary: 'Natural language ledger search',
        description:
          'Search ledger entries using natural language (e.g., "show me all GST entries over $5,000 in Q4").',
        body: {
          type: 'object',
          properties: { query: { type: 'string' } },
          required: ['query'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.LEDGER_READ);
      await requireAiConsent(fastify, auth);
      const body = SearchRequestSchema.parse(request.body);
      const service = new AiService(fastify.prisma);
      const result = await service.naturalLanguageSearch(auth.organisationId, body.query);
      return {
        ...result,
        disclaimer: AI_DISCLAIMER,
        crossBorderNotice: CROSS_BORDER_DISCLOSURE_NOTICE,
      };
    },
  );

  // =========================================================================
  // SMART CATEGORIZATION
  // =========================================================================

  fastify.post(
    '/ai/categorize',
    {
      schema: {
        tags: ['ai'],
        summary: 'Auto-categorize a bank transaction',
        description:
          'Uses AI to determine the correct ledger entry type for a bank feed transaction.',
        body: {
          type: 'object',
          properties: {
            description: { type: 'string' },
            amountCents: { type: 'number' },
            date: { type: 'string' },
            reference: { type: 'string' },
          },
          required: ['description', 'amountCents', 'date'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.LEDGER_READ);
      await requireAiConsent(fastify, auth);
      const body = CategorizeRequestSchema.parse(request.body);
      const service = new AiService(fastify.prisma);
      const result = await service.categorizeTransaction(auth.organisationId, body);
      return {
        ...result,
        disclaimer: AI_DISCLAIMER,
        crossBorderNotice: CROSS_BORDER_DISCLOSURE_NOTICE,
      };
    },
  );

  // =========================================================================
  // ANOMALY DETECTION
  // =========================================================================

  fastify.get(
    '/ai/anomalies',
    {
      schema: {
        tags: ['ai'],
        summary: 'List anomaly alerts',
        querystring: {
          type: 'object',
          properties: { acknowledged: { type: 'string', enum: ['true', 'false'] } },
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ALERT_READ);
      const { acknowledged } = request.query as { acknowledged?: string };
      const service = new AiService(fastify.prisma);
      const ack = acknowledged === 'true' ? true : acknowledged === 'false' ? false : undefined;
      const anomalies = await service.listAnomalies(auth.organisationId, ack);
      return { anomalies, disclaimer: AI_DISCLAIMER };
    },
  );

  fastify.post(
    '/ai/anomalies/scan',
    {
      schema: {
        tags: ['ai'],
        summary: 'Run anomaly detection scan',
        description: 'Analyzes PAYGW and GST patterns across periods using z-score analysis.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.RECONCILIATION_READ);
      const service = new AiService(fastify.prisma);
      const result = await service.detectAnomalies(auth.organisationId);
      return { ...result, disclaimer: AI_DISCLAIMER };
    },
  );

  fastify.post(
    '/ai/anomalies/:id/acknowledge',
    {
      schema: {
        tags: ['ai'],
        summary: 'Acknowledge an anomaly alert',
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.ALERT_ACKNOWLEDGE);
      const { id } = request.params as { id: string };
      const service = new AiService(fastify.prisma);
      const anomaly = await service.acknowledgeAnomaly(auth.organisationId, id);
      return { anomaly, disclaimer: AI_DISCLAIMER };
    },
  );

  // =========================================================================
  // PREDICTIVE COMPLIANCE
  // =========================================================================

  fastify.get(
    '/ai/forecast',
    {
      schema: {
        tags: ['ai'],
        summary: 'Forecast next BAS liability',
        description:
          'Predicts next period PAYGW and GST based on historical trends using linear regression.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.RECONCILIATION_READ);
      const service = new AiService(fastify.prisma);
      const result = await service.forecastBAS(auth.organisationId);
      return { ...result, disclaimer: AI_DISCLAIMER };
    },
  );
}
