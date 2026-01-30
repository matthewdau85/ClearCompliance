import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { PrismaClientKnownRequestError } from "@prisma/client/runtime/library";
import { ZodError } from "zod";
import { AuthorizationError } from "@clearcompliance/shared";

export function errorHandler(
  error: unknown,
  _request: FastifyRequest,
  reply: FastifyReply
): void {
  // Phase L: Handle authorization errors
  if (error instanceof AuthorizationError) {
    reply.status(error.statusCode).send({
      error: error.code,
      message: error.message,
    });
    return;
  }

  // Phase D: Handle Zod validation errors
  if (error instanceof ZodError) {
    reply.status(400).send({
      error: "Validation Error",
      message: "Request validation failed",
      issues: error.errors,
    });
    return;
  }

  if (error instanceof PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      reply.status(409).send({
        error: "Conflict",
        message: "Unique constraint violation",
        meta: error.meta ?? undefined,
      });
      return;
    }

    reply.status(400).send({
      error: "Bad Request",
      message: "Database request error",
      code: error.code,
    });
    return;
  }

  const isFastifyError =
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    "message" in error;

  if (isFastifyError) {
    const fe = error as FastifyError;
    reply.status(fe.statusCode || 500).send({
      error: fe.name || "Error",
      message: fe.message || "Request failed",
    });
    return;
  }

  if (error instanceof Error) {
    reply.status(500).send({
      error: "Internal Server Error",
      message: error.message || "Unexpected error",
    });
    return;
  }

  reply.status(500).send({
    error: "Internal Server Error",
    message: "Unexpected error",
  });
}
