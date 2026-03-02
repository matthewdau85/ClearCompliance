// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import type { FastifyRequest, FastifyReply } from 'fastify';

/**
 * Security Headers Middleware
 *
 * Implements OWASP recommended security headers to protect against
 * common web vulnerabilities.
 *
 * @see https://owasp.org/www-project-secure-headers/
 */
export async function securityHeadersMiddleware(
  _request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  // Prevent MIME type sniffing
  reply.header('X-Content-Type-Options', 'nosniff');

  // Prevent clickjacking
  reply.header('X-Frame-Options', 'DENY');

  // XSS protection (legacy, but still useful for older browsers)
  reply.header('X-XSS-Protection', '1; mode=block');

  // Enforce HTTPS (1 year, include subdomains)
  // Only set in production to avoid issues in development
  if (process.env.NODE_ENV === 'production') {
    reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // Content Security Policy - restrictive default
  reply.header(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'", // Allow inline styles for UI
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  );

  // Control referrer information
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Disable unnecessary browser features
  reply.header(
    'Permissions-Policy',
    [
      'geolocation=()',
      'camera=()',
      'microphone=()',
      'payment=()',
      'usb=()',
      'magnetometer=()',
      'gyroscope=()',
      'accelerometer=()',
    ].join(', '),
  );

  // Prevent caching of sensitive data
  reply.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  reply.header('Pragma', 'no-cache');
  reply.header('Expires', '0');

  // Remove server identification
  reply.removeHeader('X-Powered-By');
}

/**
 * Security headers configuration for different environments
 */
export const securityHeadersConfig = {
  development: {
    enableHSTS: false,
    enableCSP: true,
  },
  production: {
    enableHSTS: true,
    enableCSP: true,
  },
  test: {
    enableHSTS: false,
    enableCSP: false,
  },
};
