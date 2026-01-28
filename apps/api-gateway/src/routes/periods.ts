import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";
import { PeriodService } from "../services/periodService";

const PeriodTypeSchema = z.enum(["QUARTERLY", "MONTHLY"]);

const IsoUtcZod = z.string().refine((v) => {
  if (typeof v !== "string") return false;
  if (!v.toUpperCase().endsWith("Z")) return false;
  const t = Date.parse(v);
  return Number.isFinite(t);
}, "Must be an ISO-8601 UTC timestamp ending with Z");

const CreatePeriodSchema = z.object({
  periodType: PeriodTypeSchema.default("QUARTERLY"),
  startDate: IsoUtcZod,
  endDate: IsoUtcZod,
});

const ReopenSchema = z.object({
  reason: z.string().min(1),
});

export const periodsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get("/periods", async (request) => {
    const auth = requireAuth(request);
    const rows = await fastify.prisma.period.findMany({
      where: { organisationId: auth.organisationId },
      orderBy: [{ startDate: "desc" }],
    });
    return { periods: rows };
  });

  fastify.post("/periods", async (request, _reply) => {
    const auth = requireAuth(request);
    const body = CreatePeriodSchema.parse(request.body);

    try {
      const created = await fastify.prisma.period.create({
        data: {
          organisationId: auth.organisationId,
          periodType: body.periodType,
          startDate: new Date(body.startDate),
          endDate: new Date(body.endDate),
          status: "OPEN",
          version: 1,
        },
      });

      return { period: created };
    } catch (e) {
      // Let global error handler map Prisma errors (P2002 etc.)
      throw e;
    }
  });

  fastify.get("/periods/:id", async (request, _reply) => {
    const auth = requireAuth(request);
    const id = (request.params as any).id as string;

    const row = await fastify.prisma.period.findFirst({
      where: { id, organisationId: auth.organisationId },
      include: { snapshots: true },
    });

    if (!row) {
      _reply.status(404);
      return { error: "Not Found", message: "Period not found" };
    }

    return { period: row };
  });

  fastify.post("/periods/:id/lock", async (request, _reply) => {
    const auth = requireAuth(request);
    const id = (request.params as any).id as string;

    const period = await fastify.prisma.period.findFirst({
      where: { id, organisationId: auth.organisationId },
    });

    if (!period) {
      _reply.status(404);
      return { error: "Not Found", message: "Period not found" };
    }

    if (period.status !== "OPEN") {
      _reply.status(400);
      return { error: "Bad Request", message: "Period is not OPEN" };
    }

    const result = await fastify.prisma.$transaction(async (tx: any) => {
      const svc = new PeriodService(tx);
      const snapshot = await svc.createSnapshot(id, auth.userId, auth.organisationId);

      const locked = await tx.period.update({
        where: { id, organisationId: auth.organisationId },
        data: {
          status: "LOCKED",
          lockedAt: new Date(),
          lockedByUserId: auth.userId,
        },
      });

      return { locked, snapshot };
    });

    return { period: result.locked, snapshot: result.snapshot };
  });

  fastify.post("/periods/:id/reopen", async (request, _reply) => {
    const auth = requireAuth(request);
    const id = (request.params as any).id as string;
    const body = ReopenSchema.parse(request.body);

    const period = await fastify.prisma.period.findFirst({
      where: { id, organisationId: auth.organisationId },
    });

    if (!period) {
      _reply.status(404);
      return { error: "Not Found", message: "Period not found" };
    }

    if (period.status !== "LOCKED") {
      _reply.status(400);
      return { error: "Bad Request", message: "Period is not LOCKED" };
    }

    const reopened = await fastify.prisma.period.update({
      where: { id, organisationId: auth.organisationId },
      data: {
        status: "OPEN",
        version: period.version + 1,
        lockedAt: null,
        lockedByUserId: null,
      },
    });

    return { period: reopened, reopenReason: body.reason };
  });
};
