// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * BAS Calculation Routes
 *
 * Stateless tax calculation endpoints for PAYG instalments,
 * no-TFN withholding, payment summaries, and GST apportionment.
 *
 * POST /bas/instalment/calculate             — PAYG instalment (Div 45)
 * POST /bas/instalment/validate-variation    — Variation reasonableness check
 * POST /bas/no-tfn/calculate                 — No-TFN 47% withholding
 * GET  /bas/:id/no-tfn-summary               — Period no-TFN summary
 * POST /bas/payment-summaries/generate       — NAT 0046 payment summaries
 * POST /bas/payment-summaries/annual-report  — NAT 0053 annual report
 * POST /bas/gst-apportionment/calculate      — Mixed-supply apportionment
 * POST /bas/gst-apportionment/batch          — Batch apportionment
 * POST /bas/gst-apportionment/annual-adjustment — Div 129 adjustment
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import {
  InstalmentVariationService,
  VARIATION_REASON_CODES,
} from '../../services/instalmentVariationService.js';
import { NoTfnWithholdingService } from '../../services/noTfnWithholdingService.js';
import { PaymentSummaryService } from '../../services/paymentSummaryService.js';
import { GstApportionmentService } from '../../services/gstApportionmentService.js';

export async function basCalculationRoutes(fastify: FastifyInstance) {
  // ==========================================================================
  // PAYG DIVISION 45 — INSTALMENT VARIATION
  // ==========================================================================

  /**
   * POST /bas/instalment/calculate
   *
   * Calculate PAYG instalment amount (Division 45).
   * Optionally apply an ATO-approved variation.
   */
  fastify.post(
    '/bas/instalment/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate PAYG instalment with optional variation (Div 45)',
        description:
          'Calculates PAYG instalment T-label values (T11 = T1 x T2, or T1 x T3 ' +
          'when the rate is varied; 5A is the payable) and ATO-approved variations ' +
          'under ITAA 1997 Division 45.',
        body: {
          type: 'object',
          properties: {
            t1InstalmentIncomeCents: { type: 'integer', minimum: 0 },
            t2RateBasisPoints: { type: 'integer', minimum: 0, maximum: 10000 },
            gdpUpliftFactor: { type: 'number', minimum: 1, maximum: 2, default: 1.0 },
            t7AtoAmountCents: { type: 'integer', minimum: 0 },
            variation: {
              type: 'object',
              properties: {
                kind: { type: 'string', enum: ['rate', 'amount'] },
                t3VariedRateBasisPoints: { type: 'integer', minimum: 0, maximum: 10000 },
                t9VariedAmountCents: { type: 'integer', minimum: 0 },
                t8EstimatedTaxCents: { type: 'integer', minimum: 0 },
                reasonCode: {
                  type: 'string',
                  enum: [...VARIATION_REASON_CODES],
                },
              },
              required: ['kind', 'reasonCode'],
            },
          },
          required: ['t1InstalmentIncomeCents', 't2RateBasisPoints'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.BAS_PREPARE);
      const body = request.body as {
        t1InstalmentIncomeCents: number;
        t2RateBasisPoints: number;
        gdpUpliftFactor?: number;
        t7AtoAmountCents?: number;
        variation?: {
          kind: 'rate' | 'amount';
          t3VariedRateBasisPoints?: number;
          t9VariedAmountCents?: number;
          t8EstimatedTaxCents?: number;
          reasonCode: string;
        };
      };

      if (body.variation?.kind === 'rate' && body.variation.t3VariedRateBasisPoints == null) {
        throw new Error('Rate variation requires t3VariedRateBasisPoints');
      }
      if (body.variation?.kind === 'amount' && body.variation.t9VariedAmountCents == null) {
        throw new Error('Amount variation requires t9VariedAmountCents');
      }

      const service = new InstalmentVariationService();
      const result = service.calculateWithVariation(
        {
          t1InstalmentIncomeCents: body.t1InstalmentIncomeCents,
          t2RateBasisPoints: body.t2RateBasisPoints,
          gdpUpliftFactor: body.gdpUpliftFactor ?? 1.0,
          t7AtoAmountCents: body.t7AtoAmountCents,
        },
        body.variation?.kind === 'rate'
          ? {
              kind: 'rate',
              t3VariedRateBasisPoints: body.variation.t3VariedRateBasisPoints ?? 0,
              reasonCode: body.variation.reasonCode,
            }
          : body.variation?.kind === 'amount'
            ? {
                kind: 'amount',
                t9VariedAmountCents: body.variation.t9VariedAmountCents ?? 0,
                t8EstimatedTaxCents: body.variation.t8EstimatedTaxCents ?? 0,
                reasonCode: body.variation.reasonCode,
              }
            : undefined,
      );

      return { instalment: result };
    },
  );

  /**
   * POST /bas/instalment/validate-variation
   *
   * Validate a proposed PAYG instalment variation against ATO
   * reasonableness thresholds to check for GIC shortfall risk.
   */
  fastify.post(
    '/bas/instalment/validate-variation',
    {
      schema: {
        tags: ['bas'],
        summary: 'Validate instalment variation reasonableness',
        description:
          'Checks whether a proposed variation is within ATO reasonableness thresholds. ' +
          'Warns if the varied amount may trigger GIC shortfall penalty.',
        body: {
          type: 'object',
          properties: {
            t9VariedAmountCents: { type: 'integer', minimum: 0 },
            estimatedActualTaxCents: { type: 'integer', minimum: 0 },
          },
          required: ['t9VariedAmountCents', 'estimatedActualTaxCents'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.BAS_PREPARE);
      const body = request.body as {
        t9VariedAmountCents: number;
        estimatedActualTaxCents: number;
      };

      const service = new InstalmentVariationService();
      const validation = service.validateVariationReasonableness(
        body.t9VariedAmountCents,
        body.estimatedActualTaxCents,
      );

      return { validation };
    },
  );

  // ==========================================================================
  // NO-TFN WITHHOLDING
  // ==========================================================================

  /**
   * POST /bas/no-tfn/calculate
   *
   * Calculate withholding for a payment to a payee without a TFN.
   * Applies the flat 47% rate (top marginal + Medicare Levy).
   */
  fastify.post(
    '/bas/no-tfn/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate no-TFN withholding (47% flat rate)',
        description:
          'Calculates PAYGW at the no-TFN rate (47% = 45% tax + 2% Medicare). ' +
          'Per TAA 1953 Schedule 1 s 12-140.',
        body: {
          type: 'object',
          properties: {
            grossPaymentCents: { type: 'integer', minimum: 0 },
          },
          required: ['grossPaymentCents'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as { grossPaymentCents: number };

      const service = new NoTfnWithholdingService();
      const result = service.calculateWithBreakdown(body.grossPaymentCents);

      return { withholding: result };
    },
  );

  /**
   * GET /bas/:id/no-tfn-summary
   *
   * Scan a BAS return's period for no-TFN entries and return a summary.
   */
  fastify.get(
    '/bas/:id/no-tfn-summary',
    {
      schema: {
        tags: ['bas'],
        summary: 'Get no-TFN withholding summary for BAS period',
        description:
          'Scans ledger entries in the BAS return period for no-TFN flagged entries ' +
          'and returns aggregate totals.',
        params: {
          type: 'object',
          properties: { id: { type: 'string' } },
          required: ['id'],
        },
      },
    },
    async (request, reply) => {
      const auth = requireRole(request, Action.BAS_READ);
      const { id } = request.params as { id: string };

      // Get BAS return to find the period
      const basReturn = await fastify.prisma.basReturn.findFirst({
        where: { id, organisationId: auth.organisationId },
        select: { periodId: true },
      });

      if (!basReturn) {
        return reply.status(404).send({ error: 'Not Found', message: 'BAS return not found' });
      }

      const noTfnService = new NoTfnWithholdingService(fastify.prisma);
      const summary = await noTfnService.scanPeriodForNoTfnEntries(
        auth.organisationId,
        basReturn.periodId,
      );

      return { summary };
    },
  );

  // ==========================================================================
  // PAYMENT SUMMARIES
  // ==========================================================================

  /**
   * POST /bas/payment-summaries/generate
   *
   * Generate PAYG Individual Non-Business payment summaries
   * for a financial year.
   */
  fastify.post(
    '/bas/payment-summaries/generate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Generate individual non-business payment summaries',
        description:
          'Generates ATO NAT 0046 PAYG Payment Summary data for each payee ' +
          'identified in ledger entries for the specified financial year.',
        body: {
          type: 'object',
          properties: {
            financialYear: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}$',
              description: 'Financial year (e.g. "2025-26")',
            },
          },
          required: ['financialYear'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const body = request.body as { financialYear: string };

      const service = new PaymentSummaryService(fastify.prisma);
      const summaries = await service.generateIndividualNonBusiness(
        auth.organisationId,
        body.financialYear,
      );

      return { summaries, count: summaries.length };
    },
  );

  /**
   * POST /bas/payment-summaries/annual-report
   *
   * Generate Annual Payment Summary Report (NAT 0053) for a financial year.
   */
  fastify.post(
    '/bas/payment-summaries/annual-report',
    {
      schema: {
        tags: ['bas'],
        summary: 'Generate annual payment summary report',
        description:
          'Generates ATO NAT 0053 annual report with total employees paid, ' +
          'total gross, total withheld, and total super for the financial year.',
        body: {
          type: 'object',
          properties: {
            financialYear: {
              type: 'string',
              pattern: '^\\d{4}-\\d{2}$',
              description: 'Financial year (e.g. "2025-26")',
            },
          },
          required: ['financialYear'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.BAS_READ);
      const body = request.body as { financialYear: string };

      const service = new PaymentSummaryService(fastify.prisma);
      const report = await service.generateAnnualReport(auth.organisationId, body.financialYear);

      return { report };
    },
  );

  // ==========================================================================
  // GST APPORTIONMENT
  // ==========================================================================

  /**
   * POST /bas/gst-apportionment/calculate
   *
   * Calculate GST input tax credit apportionment for mixed-supply acquisitions.
   */
  fastify.post(
    '/bas/gst-apportionment/calculate',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate GST mixed-supply apportionment',
        description:
          'Calculates the creditable portion of GST on partly-creditable acquisitions. ' +
          'Supports direct attribution (ATO preferred) and turnover-based methods. ' +
          'Per GSTR 2006/3.',
        body: {
          type: 'object',
          properties: {
            method: {
              type: 'string',
              enum: ['DIRECT_ATTRIBUTION', 'TURNOVER_BASED'],
              default: 'DIRECT_ATTRIBUTION',
            },
            totalGstCents: { type: 'integer', minimum: 0 },
            taxableUsePercent: {
              type: 'number',
              minimum: 0,
              maximum: 100,
              description: 'Required for DIRECT_ATTRIBUTION method',
            },
            taxableSuppliesCents: {
              type: 'integer',
              minimum: 0,
              description: 'Required for TURNOVER_BASED method',
            },
            totalSuppliesCents: {
              type: 'integer',
              minimum: 1,
              description: 'Required for TURNOVER_BASED method',
            },
          },
          required: ['totalGstCents'],
        },
      },
    },
    async (request, reply) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        method?: string;
        totalGstCents: number;
        taxableUsePercent?: number;
        taxableSuppliesCents?: number;
        totalSuppliesCents?: number;
      };

      const service = new GstApportionmentService();

      if (body.method === 'TURNOVER_BASED') {
        if (body.taxableSuppliesCents === undefined || body.totalSuppliesCents === undefined) {
          return reply.status(400).send({
            error: 'Bad Request',
            message: 'TURNOVER_BASED method requires taxableSuppliesCents and totalSuppliesCents',
          });
        }
        const result = service.calculateTurnoverBased({
          totalGstCents: body.totalGstCents,
          taxableSuppliesCents: body.taxableSuppliesCents,
          totalSuppliesCents: body.totalSuppliesCents,
        });
        return { apportionment: result };
      }

      // Default: DIRECT_ATTRIBUTION
      if (body.taxableUsePercent === undefined) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'DIRECT_ATTRIBUTION method requires taxableUsePercent',
        });
      }
      const result = service.calculateApportionment({
        totalGstCents: body.totalGstCents,
        taxableUsePercent: body.taxableUsePercent,
      });
      return { apportionment: result };
    },
  );

  /**
   * POST /bas/gst-apportionment/batch
   *
   * Batch-calculate GST apportionment for multiple acquisitions.
   */
  fastify.post(
    '/bas/gst-apportionment/batch',
    {
      schema: {
        tags: ['bas'],
        summary: 'Batch GST apportionment for multiple acquisitions',
        description:
          'Processes multiple mixed-supply acquisitions and returns individual ' +
          'and aggregate creditable amounts using direct attribution.',
        body: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  acquisitionId: { type: 'string' },
                  totalGstCents: { type: 'integer', minimum: 0 },
                  taxableUsePercent: { type: 'number', minimum: 0, maximum: 100 },
                },
                required: ['acquisitionId', 'totalGstCents', 'taxableUsePercent'],
              },
              minItems: 1,
              maxItems: 500,
            },
          },
          required: ['items'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        items: Array<{
          acquisitionId: string;
          totalGstCents: number;
          taxableUsePercent: number;
        }>;
      };

      const service = new GstApportionmentService();
      const result = service.calculateBatch(body.items);

      return { batch: result };
    },
  );

  /**
   * POST /bas/gst-apportionment/annual-adjustment
   *
   * Calculate Division 129 annual adjustment for changing creditable use.
   */
  fastify.post(
    '/bas/gst-apportionment/annual-adjustment',
    {
      schema: {
        tags: ['bas'],
        summary: 'Calculate Div 129 annual GST adjustment',
        description:
          'Calculates the increasing or decreasing adjustment when the creditable ' +
          'proportion of an acquisition changes between financial years.',
        body: {
          type: 'object',
          properties: {
            originalGstCents: { type: 'integer', minimum: 0 },
            originalCreditablePercent: { type: 'number', minimum: 0, maximum: 100 },
            currentCreditablePercent: { type: 'number', minimum: 0, maximum: 100 },
            adjustmentPeriodNumber: { type: 'integer', minimum: 1 },
            totalAdjustmentPeriods: { type: 'integer', enum: [5, 10] },
          },
          required: [
            'originalGstCents',
            'originalCreditablePercent',
            'currentCreditablePercent',
            'adjustmentPeriodNumber',
            'totalAdjustmentPeriods',
          ],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.TAX_CALCULATE);
      const body = request.body as {
        originalGstCents: number;
        originalCreditablePercent: number;
        currentCreditablePercent: number;
        adjustmentPeriodNumber: number;
        totalAdjustmentPeriods: number;
      };

      const service = new GstApportionmentService();
      const result = service.calculateAnnualAdjustment(body);

      return { adjustment: result };
    },
  );
}
