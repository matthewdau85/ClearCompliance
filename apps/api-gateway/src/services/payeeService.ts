// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Payee Service (Phase 8 / Control C9)
 *
 * Worker classification and payee management. Tracks whether a payee
 * is classified as EMPLOYEE or CONTRACTOR for PAYGW and super purposes.
 *
 * Worker classification affects:
 * - PAYGW withholding obligation (employees only, unless voluntary agreement)
 * - Super guarantee obligation (employees only)
 * - Payment summary reporting (employees: NAT 0046, contractors: TPAR)
 *
 * Reclassification creates an audit trail for ATO compliance.
 *
 * @module @clearcompliance/api-gateway
 */

export type WorkerClassification = 'EMPLOYEE' | 'CONTRACTOR';

export interface Payee {
  id: string;
  organisationId: string;
  name: string;
  tfn?: string;
  classification: WorkerClassification;
  reclassifiedAt?: Date;
  reclassifiedFrom?: WorkerClassification;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePayeeInput {
  name: string;
  classification: WorkerClassification;
  tfn?: string;
}

export interface ReclassifyResult {
  payeeId: string;
  previousClassification: WorkerClassification;
  newClassification: WorkerClassification;
  reclassifiedAt: Date;
}

/**
 * In-memory payee store.
 *
 * Phase 8 defines the Payee model in schema.prisma. Until the migration
 * is run, this service operates with an in-memory store that can be
 * swapped for Prisma once the model exists.
 */
export class PayeeService {
  private payees = new Map<string, Payee>();
  private idCounter = 0;

  constructor(private organisationId: string) {}

  /**
   * Create a new payee.
   */
  create(input: CreatePayeeInput): Payee {
    if (!input.name || input.name.trim().length === 0) {
      throw new Error('Payee name is required');
    }
    if (input.classification !== 'EMPLOYEE' && input.classification !== 'CONTRACTOR') {
      throw new Error('Classification must be EMPLOYEE or CONTRACTOR');
    }

    const now = new Date();
    const id = `payee-${++this.idCounter}`;

    const payee: Payee = {
      id,
      organisationId: this.organisationId,
      name: input.name.trim(),
      classification: input.classification,
      tfn: input.tfn,
      createdAt: now,
      updatedAt: now,
    };

    this.payees.set(id, payee);
    return payee;
  }

  /**
   * Get a payee by ID.
   */
  get(id: string): Payee | undefined {
    return this.payees.get(id);
  }

  /**
   * List all payees for the organisation.
   */
  list(classification?: WorkerClassification): Payee[] {
    const all = Array.from(this.payees.values()).filter(
      (p) => p.organisationId === this.organisationId,
    );
    if (classification) {
      return all.filter((p) => p.classification === classification);
    }
    return all;
  }

  /**
   * Reclassify a payee from EMPLOYEE to CONTRACTOR or vice versa.
   *
   * Creates an audit trail by recording the previous classification
   * and timestamp of the change.
   *
   * @param id - Payee ID
   * @param newClassification - New worker classification
   * @returns Reclassification result
   */
  reclassify(id: string, newClassification: WorkerClassification): ReclassifyResult {
    const payee = this.payees.get(id);
    if (!payee) {
      throw new Error('Payee not found');
    }

    if (payee.classification === newClassification) {
      throw new Error(`Payee is already classified as ${newClassification}`);
    }

    const previousClassification = payee.classification;
    const now = new Date();

    payee.classification = newClassification;
    payee.reclassifiedAt = now;
    payee.reclassifiedFrom = previousClassification;
    payee.updatedAt = now;

    this.payees.set(id, payee);

    return {
      payeeId: id,
      previousClassification,
      newClassification,
      reclassifiedAt: now,
    };
  }

  /**
   * Delete a payee.
   */
  delete(id: string): boolean {
    return this.payees.delete(id);
  }
}
