// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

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
import { GicCalculatorService } from '../services/gicCalculatorService.js';
import { SgcCalculatorService } from '../services/sgcCalculatorService.js';
import { GstThresholdService } from '../services/gstThresholdService.js';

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
    details: z.record(z.string(), z.unknown()),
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
  const gicService = new GicCalculatorService();
  const sgcService = new SgcCalculatorService();
  const gstThresholdService = new GstThresholdService();

  /**
   * Get active tax specifications for the organisation
   * GET /api/tax/active-specs
   *
   * Returns the org's active specs with key rates and config data.
   * If org has no explicit specs, returns all available.
   */
  fastify.get(
    '/tax/active-specs',
    {
      schema: {
        tags: ['tax'],
        summary: 'Get active tax specifications',
        description: 'Returns the active tax specs for the current organisation with rates.',
      },
    },
    async (request) => {
      const auth = requireAuth(request);

      const org = await fastify.prisma.organisation.findUnique({
        where: { id: auth.organisationId },
        select: { activeTaxSpecIds: true },
      });

      const allPlugins = service.listPlugins();
      const activeIds = org?.activeTaxSpecIds?.length
        ? org.activeTaxSpecIds
        : allPlugins.map((p) => p.id);

      const specs = activeIds
        .map((id) => {
          const fullPlugin = service.getPluginById(id);
          if (!fullPlugin) return null;

          return {
            id: fullPlugin.manifest.id,
            name: fullPlugin.manifest.name,
            version: fullPlugin.manifest.version,
            jurisdiction: fullPlugin.manifest.jurisdiction,
            effectiveFrom: fullPlugin.manifest.effectiveFrom,
            effectiveTo: fullPlugin.manifest.effectiveTo,
            taxTypes: fullPlugin.manifest.taxTypes,
            rates: {
              gst: fullPlugin.gstConfig.standardRate,
              super: fullPlugin.superConfig.guaranteeRate,
              fbt: fullPlugin.fbtConfig?.rate ?? null,
              medicareLevy: fullPlugin.medicareLevyConfig?.standardRate ?? null,
            },
            penaltyConfig: fullPlugin.penaltyConfig ?? null,
          };
        })
        .filter(Boolean);

      return { specs, activeIds };
    },
  );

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

  // ===========================================================================
  // GIC Calculator
  // ===========================================================================

  /**
   * Calculate General Interest Charge
   * POST /api/tax/calculate-gic
   *
   * Calculates GIC on a late tax payment per ATO formula
   * with quarterly compounding.
   */
  fastify.post(
    '/tax/calculate-gic',
    {
      schema: {
        tags: ['tax'],
        summary: 'Calculate General Interest Charge (GIC)',
        description:
          'Calculate GIC on a late tax payment. Supports quarterly compounding per ATO rules.',
        body: {
          type: 'object',
          required: ['principalCents', 'startDate', 'endDate'],
          properties: {
            principalCents: { type: 'integer', minimum: 0 },
            startDate: { type: 'string', format: 'date' },
            endDate: { type: 'string', format: 'date' },
            annualRate: { type: 'number', minimum: 0, maximum: 1 },
          },
        },
      },
    },
    async (request, _reply) => {
      requireRole(request, Action.TAX_CALCULATE);

      const CalculateGicSchema = z.object({
        principalCents: z.number().int().min(0),
        startDate: z.string(),
        endDate: z.string(),
        annualRate: z.number().min(0).max(1).optional(),
      });

      const body = CalculateGicSchema.parse(request.body);

      const result = gicService.calculateGic(
        body.principalCents,
        new Date(body.startDate),
        new Date(body.endDate),
        body.annualRate,
      );

      return { gic: result };
    },
  );

  // ===========================================================================
  // SGC Calculator
  // ===========================================================================

  /**
   * Calculate Super Guarantee Charge
   * POST /api/tax/calculate-sgc
   *
   * Calculates SGC for late/missing super payments including
   * shortfall, nominal interest, and admin fee.
   */
  fastify.post(
    '/tax/calculate-sgc',
    {
      schema: {
        tags: ['tax'],
        summary: 'Calculate Super Guarantee Charge (SGC)',
        description:
          'Calculate SGC for late/missing super payments. Includes shortfall, nominal interest (10% p.a.), and $20/employee admin fee.',
        body: {
          type: 'object',
          required: ['shortfallCents', 'employeeCount', 'dueDate', 'paymentDate'],
          properties: {
            shortfallCents: { type: 'integer', minimum: 0 },
            employeeCount: { type: 'integer', minimum: 0 },
            dueDate: { type: 'string', format: 'date' },
            paymentDate: { type: 'string', format: 'date' },
            nominalInterestRate: { type: 'number', minimum: 0, maximum: 1 },
          },
        },
      },
    },
    async (request, _reply) => {
      requireRole(request, Action.TAX_CALCULATE);

      const CalculateSgcSchema = z.object({
        shortfallCents: z.number().int().min(0),
        employeeCount: z.number().int().min(0),
        dueDate: z.string(),
        paymentDate: z.string(),
        nominalInterestRate: z.number().min(0).max(1).optional(),
      });

      const body = CalculateSgcSchema.parse(request.body);

      const result = sgcService.calculateSgc({
        shortfallCents: body.shortfallCents,
        employeeCount: body.employeeCount,
        dueDate: new Date(body.dueDate),
        paymentDate: new Date(body.paymentDate),
        nominalInterestRate: body.nominalInterestRate,
      });

      return { sgc: result };
    },
  );

  // ===========================================================================
  // GST Threshold Check
  // ===========================================================================

  /**
   * Check GST registration threshold
   * GET /api/tax/gst-threshold-check
   *
   * Checks if the organisation's rolling 12-month turnover
   * approaches or exceeds the GST registration threshold.
   * Creates an alert if the threshold is exceeded or approaching.
   */
  fastify.get(
    '/tax/gst-threshold-check',
    {
      schema: {
        tags: ['tax'],
        summary: 'Check GST registration threshold',
        description:
          'Check if the organisation turnover approaches or exceeds the $75,000 GST registration threshold over a rolling 12-month window.',
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.TAX_READ);

      const result = await gstThresholdService.checkThreshold(auth.organisationId, fastify.prisma);

      return { thresholdCheck: result };
    },
  );
};
