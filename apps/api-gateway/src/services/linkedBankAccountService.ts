// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Linked bank account service
 *
 * Stores the full BSB/account number ONLY as an AES-256-GCM blob under
 * CONNECTOR_SECRET_KEY (the same encryptSecret/decryptSecret used for
 * connector credentials). The plaintext is never logged, never returned
 * by any read, and is decrypted only inside the two operations that
 * genuinely need it: Basiq verification matching and funding evidence
 * checks — both of which compare and discard it immediately.
 *
 * The service depends on a minimal structural Prisma surface so it can
 * be unit-tested with an in-memory fake (see linkedBankAccountService.test.ts).
 */

import {
  CreateLinkedBankAccountSchema,
  assertUsableForPayments,
  maskAccountNumber,
  maskBsb,
  type BankVerificationMethod,
  type BankVerificationStatus,
  type LinkedBankAccountPurpose,
  type LinkedBankAccountResponse,
  type LinkedBankAccountStatus,
} from '@clearcompliance/shared';
import { decryptSecret, encryptSecret } from '@clearcompliance/shared';

export interface LinkedBankAccountRow {
  id: string;
  organisationId: string;
  bankName: string;
  /** AES-256-GCM blob (base64) of the full BSB. */
  encryptedBsb: string;
  /** AES-256-GCM blob (base64) of the full account number. */
  encryptedAccountNumber: string;
  maskedLast4: string;
  holderLegalName: string;
  purpose: LinkedBankAccountPurpose;
  verificationStatus: BankVerificationStatus;
  verificationMethod: BankVerificationMethod | null;
  verifiedAt: Date | null;
  verificationNotes: string | null;
  basiqAccountId: string | null;
  status: LinkedBankAccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface LinkedBankAccountStore {
  create(data: Omit<LinkedBankAccountRow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<LinkedBankAccountRow>;
  findById(organisationId: string, id: string): Promise<LinkedBankAccountRow | null>;
  listByOrganisation(organisationId: string): Promise<LinkedBankAccountRow[]>;
  update(
    organisationId: string,
    id: string,
    data: Partial<Pick<LinkedBankAccountRow, 'verificationStatus' | 'verificationMethod' | 'verifiedAt' | 'verificationNotes' | 'basiqAccountId' | 'status'>>,
  ): Promise<LinkedBankAccountRow>;
}

/** In-memory store for tests and local development (not production). */
export class InMemoryLinkedBankAccountStore implements LinkedBankAccountStore {
  private readonly rows = new Map<string, LinkedBankAccountRow>();
  private counter = 0;

  async create(data: Omit<LinkedBankAccountRow, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<LinkedBankAccountRow> {
    const now = new Date();
    const row: LinkedBankAccountRow = {
      ...data,
      id: data.id ?? `lb_${++this.counter}`,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(row.id, row);
    return row;
  }

  async findById(organisationId: string, id: string): Promise<LinkedBankAccountRow | null> {
    const row = this.rows.get(id) ?? null;
    return row && row.organisationId === organisationId ? row : null;
  }

  async listByOrganisation(organisationId: string): Promise<LinkedBankAccountRow[]> {
    return [...this.rows.values()].filter((r) => r.organisationId === organisationId);
  }

  async update(
    organisationId: string,
    id: string,
    data: Partial<Pick<LinkedBankAccountRow, 'verificationStatus' | 'verificationMethod' | 'verifiedAt' | 'verificationNotes' | 'basiqAccountId' | 'status'>>,
  ): Promise<LinkedBankAccountRow> {
    const row = await this.findById(organisationId, id);
    if (!row) throw new Error('Linked bank account not found');
    const updated: LinkedBankAccountRow = { ...row, ...data, updatedAt: new Date() };
    this.rows.set(id, updated);
    return updated;
  }
}

export class LinkedBankAccountService {
  constructor(
    private readonly store: LinkedBankAccountStore,
    private readonly encryptionKeyHex: string,
  ) {}

  toResponse(row: LinkedBankAccountRow): LinkedBankAccountResponse {
    const bsb = decryptSecret(row.encryptedBsb, this.encryptionKeyHex);
    return {
      id: row.id,
      organisationId: row.organisationId,
      bankName: row.bankName,
      bsbMasked: maskBsb(bsb),
      maskedLast4: row.maskedLast4,
      holderLegalName: row.holderLegalName,
      purpose: row.purpose,
      verificationStatus: row.verificationStatus,
      verificationMethod: row.verificationMethod,
      verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
      verificationNotes: row.verificationNotes,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** Create a linked account. Starts PENDING — never VERIFIED on creation. */
  async create(
    organisationId: string,
    input: unknown,
  ): Promise<LinkedBankAccountResponse> {
    const parsed = CreateLinkedBankAccountSchema.parse(input);
    const row = await this.store.create({
      organisationId,
      bankName: parsed.bankName,
      encryptedBsb: encryptSecret(parsed.bsb, this.encryptionKeyHex),
      encryptedAccountNumber: encryptSecret(parsed.accountNumber, this.encryptionKeyHex),
      maskedLast4: maskAccountNumber(parsed.accountNumber),
      holderLegalName: parsed.holderLegalName,
      purpose: parsed.purpose,
      verificationStatus: 'PENDING',
      verificationMethod: null,
      verifiedAt: null,
      verificationNotes: null,
      basiqAccountId: null,
      status: 'ACTIVE',
    });
    return this.toResponse(row);
  }

  async get(organisationId: string, id: string): Promise<LinkedBankAccountResponse> {
    const row = await this.store.findById(organisationId, id);
    if (!row) throw new Error('Linked bank account not found');
    return this.toResponse(row);
  }

  async list(organisationId: string): Promise<LinkedBankAccountResponse[]> {
    const rows = await this.store.listByOrganisation(organisationId);
    return rows.map((r) => this.toResponse(r));
  }

  /**
   * Record a verification outcome. Only the three proving methods may set
   * VERIFIED; MANUAL requires a note naming who checked what.
   */
  async recordVerification(
    organisationId: string,
    id: string,
    input: {
      method: BankVerificationMethod;
      verified: boolean;
      notes?: string;
      basiqAccountId?: string;
    },
  ): Promise<LinkedBankAccountResponse> {
    const row = await this.store.findById(organisationId, id);
    if (!row) throw new Error('Linked bank account not found');
    if (input.method === 'MANUAL' && input.verified && !input.notes?.trim()) {
      throw new Error('Manual verification requires a note naming who checked what');
    }
    const updated = await this.store.update(organisationId, id, {
      verificationStatus: input.verified ? 'VERIFIED' : 'FAILED',
      verificationMethod: input.method,
      verifiedAt: input.verified ? new Date() : null,
      verificationNotes: input.notes ?? null,
      basiqAccountId: input.basiqAccountId ?? row.basiqAccountId,
    });
    return this.toResponse(updated);
  }

  /**
   * Decrypt BSB/account for a verification attempt. Unlike
   * requireUsableForPayments this does NOT require VERIFIED — verification
   * is precisely what moves an account from PENDING to VERIFIED. It does
   * require ACTIVE: suspended/closed accounts are never verified.
   * The caller must compare-and-discard; never persist or log the values.
   */
  async getDecryptedForVerification(
    organisationId: string,
    id: string,
  ): Promise<{ response: LinkedBankAccountResponse; bsb: string; accountNumber: string }> {
    const row = await this.store.findById(organisationId, id);
    if (!row) throw new Error('Linked bank account not found');
    if (row.status !== 'ACTIVE') {
      throw new Error(
        `Linked bank account is ${row.status} and cannot be verified`,
      );
    }
    return {
      response: this.toResponse(row),
      bsb: decryptSecret(row.encryptedBsb, this.encryptionKeyHex),
      accountNumber: decryptSecret(row.encryptedAccountNumber, this.encryptionKeyHex),
    };
  }

  /**
   * Load an account for a payment/funding operation. Fails closed unless
   * the account is ACTIVE and VERIFIED, and returns the decrypted
   * BSB/account number ONLY to the caller that must match them against
   * bank evidence — the caller must not persist or log them.
   */
  async requireUsableForPayments(
    organisationId: string,
    id: string,
  ): Promise<{ response: LinkedBankAccountResponse; bsb: string; accountNumber: string }> {
    const row = await this.store.findById(organisationId, id);
    if (!row) throw new Error('Linked bank account not found');
    assertUsableForPayments(row);
    return {
      response: this.toResponse(row),
      bsb: decryptSecret(row.encryptedBsb, this.encryptionKeyHex),
      accountNumber: decryptSecret(row.encryptedAccountNumber, this.encryptionKeyHex),
    };
  }
}
