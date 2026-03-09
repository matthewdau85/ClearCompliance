/**
 * Custom error types for middleware.
 * Separated from errorHandler.ts to avoid pulling in Prisma client dependency.
 */

/**
 * Thrown when a privilege-sensitive action requires MFA step-up verification.
 * Caught by the error handler and returned as 403 with MFA_REQUIRED code.
 */
export class MfaRequiredError extends Error {
  readonly statusCode = 403;
  constructor(action: string, reason: string) {
    super(`MFA verification required for "${action}": ${reason}`);
    this.name = 'MfaRequiredError';
  }
}
