/**
 * Tax Calculation Routes
 *
 * API endpoints for tax calculations.
 *
 * @module @clearcompliance/api-gateway
 */

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { TaxCalculationService } from '../services/taxCalculationService.js';

// Request schema for tax calculation
const CalculateTaxRequestSchema = z.object({
  taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE']),
  amountCents: z.number().int().positive(),
  effectiveDate: z.string().datetime(),
  options: z
    .object({
      payPeriod: z.enum(['WEEKLY', 'FORTNIGHTLY', 'MONTHLY', 'QUARTERLY']).optional(),
      claimsTaxFreeThreshold: z.boolean().optional(),
      isGstInclusive: z.boolean().optional(),
      gstCategory: z.string().optional(),
      grossUpType: z.union([z.literal(1), z.literal(2)]).optional(),
      // Medicare Levy options
      medicareCategory: z.enum(['full', 'half', 'exempt']).optional(),
      hasPrivateHealthInsurance: z.boolean().optional(),
      // PAYG Instalments options
      paygiMethod: z.enum(['rate', 'amount']).optional(),
      instalmentRate: z.number().min(0).max(1).optional(),
      instalmentAmountCents: z.number().int().min(0).optional(),
      isVariedRate: z.boolean().optional(),
    })
    .optional(),
});

// Response schema for tax calculation
const CalculateTaxResponseSchema = z.object({
  calculation: z.object({
    taxType: z.enum(['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE']),
    inputAmountCents: z.number(),
    taxAmountCents: z.number(),
    resultAmountCents: z.number(),
    effectiveRate: z.number(),
    pluginId: z.string(),
    calculatedAt: z.string(),
    details: z.record(z.unknown()),
  }),
});

// Response schema for plugins list
const PluginsListResponseSchema = z.object({
  plugins: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      version: z.string(),
      jurisdiction: z.string(),
      effectiveFrom: z.string(),
      effectiveTo: z.string().nullable(),
      taxTypes: z.array(z.string()),
    }),
  ),
});

export const taxRoutes: FastifyPluginAsync = async (fastify) => {
  const service = new TaxCalculationService();

  /**
   * Calculate tax
   * POST /api/tax/calculate
   *
   * Calculates tax based on type (PAYGW, GST, SUPER)
   */
  fastify.post(
    '/tax/calculate',
    {
      schema: {
        tags: ['tax'],
        summary: 'Calculate tax',
        description: 'Calculate tax based on type (PAYGW, GST, SUPER, FBT, PAYGI, MEDICARE).',
        body: {
          type: 'object',
          required: ['taxType', 'amountCents', 'effectiveDate'],
          properties: {
            taxType: {
              type: 'string',
              enum: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE'],
            },
            amountCents: { type: 'integer' },
            effectiveDate: { type: 'string', format: 'date-time' },
            options: { type: 'object' },
          },
        },
      },
    },
    async (request, _reply) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = CalculateTaxRequestSchema.parse(request.body);

      const result = await service.calculate({
        taxType: body.taxType,
        amountCents: body.amountCents,
        effectiveDate: new Date(body.effectiveDate),
        options: body.options,
      });

      // Validate response
      const response = CalculateTaxResponseSchema.parse({ calculation: result });
      return response;
    },
  );

  /**
   * Get available tax plugins
   * GET /api/tax/plugins
   *
   * Returns list of registered tax plugins
   */
  fastify.get(
    '/tax/plugins',
    {
      schema: {
        tags: ['tax'],
        summary: 'List tax plugins',
        description: 'Returns list of registered tax calculation plugins.',
      },
    },
    async (request) => {
      requireAuth(request);

      const plugins = service.listPlugins();

      // Validate response
      const response = PluginsListResponseSchema.parse({ plugins });
      return response;
    },
  );

  /**
   * Get effective plugin for a date
   * GET /api/tax/plugins/effective
   *
   * Query params: jurisdiction, date
   */
  fastify.get(
    '/tax/plugins/effective',
    {
      schema: {
        tags: ['tax'],
        summary: 'Get effective plugin',
        description: 'Get the effective tax plugin for a given jurisdiction and date.',
        querystring: {
          type: 'object',
          properties: {
            jurisdiction: { type: 'string', default: 'AU' },
            date: { type: 'string', format: 'date' },
          },
        },
      },
    },
    async (request, reply) => {
      requireAuth(request);

      const query = request.query as { jurisdiction?: string; date?: string };
      const jurisdiction = query.jurisdiction ?? 'AU';
      const date = query.date ? new Date(query.date) : new Date();

      const plugin = service.getEffectivePlugin(jurisdiction, date);

      if (!plugin) {
        reply.status(404);
        return {
          error: 'Not Found',
          message: `No plugin found for ${jurisdiction} on ${date.toISOString().split('T')[0]}`,
        };
      }

      return {
        plugin: {
          id: plugin.manifest.id,
          name: plugin.manifest.name,
          version: plugin.manifest.version,
          jurisdiction: plugin.manifest.jurisdiction,
          effectiveFrom: plugin.manifest.effectiveFrom,
          effectiveTo: plugin.manifest.effectiveTo,
          taxTypes: plugin.manifest.taxTypes,
          gstRate: plugin.gstConfig.standardRate,
          superRate: plugin.superConfig.guaranteeRate,
        },
      };
    },
  );

  /**
   * Batch calculate taxes
   * POST /api/tax/calculate/batch
   *
   * Calculates multiple tax calculations in one request
   */
  fastify.post(
    '/tax/calculate/batch',
    {
      schema: {
        tags: ['tax'],
        summary: 'Batch calculate taxes',
        description: 'Calculate multiple tax calculations in one request (max 100).',
        body: {
          type: 'object',
          required: ['calculations'],
          properties: {
            calculations: {
              type: 'array',
              maxItems: 100,
              items: {
                type: 'object',
                required: ['taxType', 'amountCents', 'effectiveDate'],
                properties: {
                  taxType: {
                    type: 'string',
                    enum: ['PAYGW', 'GST', 'SUPER', 'FBT', 'PAYGI', 'MEDICARE'],
                  },
                  amountCents: { type: 'integer' },
                  effectiveDate: { type: 'string', format: 'date-time' },
                  options: { type: 'object' },
                },
              },
            },
          },
        },
      },
    },
    async (request, _reply) => {
      requireRole(request, Action.TAX_CALCULATE);

      const BatchRequestSchema = z.object({
        calculations: z.array(CalculateTaxRequestSchema).max(100),
      });

      const body = BatchRequestSchema.parse(request.body);

      const results = await Promise.all(
        body.calculations.map((calc) =>
          service.calculate({
            taxType: calc.taxType,
            amountCents: calc.amountCents,
            effectiveDate: new Date(calc.effectiveDate),
            options: calc.options,
          }),
        ),
      );

      return { calculations: results };
    },
  );
};
