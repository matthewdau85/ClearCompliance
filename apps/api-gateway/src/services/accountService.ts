// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Account Service (Phase B)
 *
 * Business logic for account management
 */

import type { PrismaClient } from '@prisma/client';

export class AccountService {
  constructor(private prisma: PrismaClient) {}

  async createAccount(
    organisationId: string,
    code: string,
    name: string,
    accountType: string,
    isDesignatedTaxAccount: boolean,
  ) {
    return this.prisma.account.create({
      data: {
        organisationId,
        code,
        name,
        accountType: accountType as any,
        isDesignatedTaxAccount,
      },
    });
  }

  async getAccount(organisationId: string, accountId: string) {
    return this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });
  }

  async listAccounts(organisationId: string) {
    return this.prisma.account.findMany({
      where: { organisationId },
      orderBy: { code: 'asc' },
    });
  }

  async updateAccount(
    organisationId: string,
    accountId: string,
    version: number,
    data: { name?: string; isDesignatedTaxAccount?: boolean },
  ) {
    const updated = await this.prisma.account.updateMany({
      where: {
        id: accountId,
        organisationId,
        version,
      },
      data: {
        ...data,
        version: version + 1,
      },
    });

    if (updated.count === 0) {
      return null;
    }

    return this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });
  }

  async deleteAccount(organisationId: string, accountId: string) {
    const existing = await this.prisma.account.findFirst({
      where: { id: accountId, organisationId },
    });
    if (!existing) return null;
    await this.prisma.account.delete({ where: { id: accountId } });
    return existing;
  }
}
