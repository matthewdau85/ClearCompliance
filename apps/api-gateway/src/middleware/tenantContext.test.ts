import { describe, it, expect, vi, beforeEach } from "vitest";
import { FastifyReply, FastifyRequest } from "fastify";
import {
  tenantContextMiddleware,
  setTenantContext,
  clearTenantContext,
} from "./tenantContext";

describe("tenantContextMiddleware", () => {
  let mockRequest: FastifyRequest;
  let mockReply: FastifyReply;
  let mockExecuteRaw: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockExecuteRaw = vi.fn().mockResolvedValue(1);

    mockRequest = {
      url: "/api/periods",
      auth: {
        organisationId: "org-123",
        userId: "user-456",
        role: "ADMIN",
      },
      server: {
        prisma: {
          $executeRaw: mockExecuteRaw,
        },
      },
      log: {
        warn: vi.fn(),
      },
    } as unknown as FastifyRequest;

    mockReply = {} as FastifyReply;
  });

  it("should set tenant context when auth is present", async () => {
    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).toHaveBeenCalled();
  });

  it("should skip health check endpoint", async () => {
    mockRequest.url = "/health";

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).not.toHaveBeenCalled();
  });

  it("should skip when auth is not present", async () => {
    mockRequest.auth = undefined;

    await tenantContextMiddleware(mockRequest, mockReply);

    expect(mockExecuteRaw).not.toHaveBeenCalled();
  });

  it("should log warning on error but not throw", async () => {
    mockExecuteRaw.mockRejectedValue(new Error("DB error"));

    await expect(
      tenantContextMiddleware(mockRequest, mockReply)
    ).resolves.not.toThrow();

    expect(mockRequest.log.warn).toHaveBeenCalled();
  });
});

describe("setTenantContext", () => {
  it("should execute raw query to set tenant context", async () => {
    const mockPrisma = {
      $executeRaw: vi.fn().mockResolvedValue(1),
    };

    await setTenantContext(mockPrisma, "org-123");

    expect(mockPrisma.$executeRaw).toHaveBeenCalled();
  });
});

describe("clearTenantContext", () => {
  it("should execute raw query to clear tenant context", async () => {
    const mockPrisma = {
      $executeRaw: vi.fn().mockResolvedValue(1),
    };

    await clearTenantContext(mockPrisma);

    expect(mockPrisma.$executeRaw).toHaveBeenCalled();
  });
});
