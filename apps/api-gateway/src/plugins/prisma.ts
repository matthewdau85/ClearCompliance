import fp from "fastify-plugin";
import { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

/**
 * Immutable models — update and delete operations are blocked at the
 * Prisma middleware layer to enforce append-only semantics.
 */
const IMMUTABLE_MODELS = ["LedgerEntry", "AuditLog"];

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  const prisma = new PrismaClient();

  // ------------------------------------------------------------------
  // Ledger & Audit immutability middleware
  // Blocks update/delete/updateMany/deleteMany on immutable models.
  // ------------------------------------------------------------------
  prisma.$use(async (params, next) => {
    if (
      params.model &&
      IMMUTABLE_MODELS.includes(params.model) &&
      ["update", "updateMany", "delete", "deleteMany", "upsert"].includes(params.action)
    ) {
      throw new Error(
        `Immutability violation: ${params.action} is not allowed on ${params.model}. ` +
        `${params.model} records are append-only.`
      );
    }
    return next(params);
  });

  fastify.decorate("prisma", prisma);

  fastify.addHook("onClose", async () => {
    await prisma.$disconnect();
  });
};

export default fp(prismaPlugin, { name: "prisma" });
