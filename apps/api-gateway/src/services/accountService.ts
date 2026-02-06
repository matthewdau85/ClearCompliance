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
}
