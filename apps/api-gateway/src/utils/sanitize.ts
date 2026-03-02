// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Input Sanitization Utilities
 *
 * Functions for sanitizing user input to prevent XSS, injection attacks,
 * and other security vulnerabilities.
 */

/**
 * HTML entity encoding map
 */
const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#x27;',
  '/': '&#x2F;',
  '`': '&#x60;',
  '=': '&#x3D;',
};

/**
 * Escape HTML special characters to prevent XSS
 */
export function escapeHtml(input: string): string {
  return input.replace(/[&<>"'`=/]/g, (char) => HTML_ENTITIES[char] || char);
}

/**
 * Remove potentially dangerous characters from a string
 * Keeps alphanumeric, spaces, and common punctuation
 */
export function sanitizeString(input: string): string {
  // Remove null bytes
  let sanitized = input.replace(/\0/g, '');

  // Remove control characters except newlines and tabs
  sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  return sanitized.trim();
}

/**
 * Sanitize a string for use in SQL (defense in depth - use parameterized queries!)
 * This is NOT a replacement for parameterized queries.
 */
export function sanitizeForSql(input: string): string {
  // Remove or escape SQL special characters
  return input
    .replace(/'/g, "''") // Escape single quotes
    .replace(/\\/g, '\\\\') // Escape backslashes
    .replace(/;/g, '') // Remove semicolons
    .replace(/--/g, '') // Remove SQL comments
    .replace(/\/\*/g, '') // Remove block comments start
    .replace(/\*\//g, ''); // Remove block comments end
}

/**
 * Validate and sanitize a UUID
 */
export function sanitizeUuid(input: string): string | null {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const cleaned = input.trim().toLowerCase();
  return uuidRegex.test(cleaned) ? cleaned : null;
}

/**
 * Sanitize an email address
 */
export function sanitizeEmail(input: string): string | null {
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  const cleaned = input.trim().toLowerCase();
  return emailRegex.test(cleaned) ? cleaned : null;
}

/**
 * Validate integer within bounds
 */
export function sanitizeInt(
  input: string | number,
  min = Number.MIN_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number | null {
  const num = typeof input === 'string' ? parseInt(input, 10) : input;
  if (isNaN(num) || num < min || num > max) {
    return null;
  }
  return num;
}

/**
 * Sanitize pagination parameters
 */
export function sanitizePagination(
  page?: string | number,
  limit?: string | number,
): { page: number; limit: number } {
  const sanitizedPage = sanitizeInt(page ?? 1, 1, 10000) ?? 1;
  const sanitizedLimit = sanitizeInt(limit ?? 50, 1, 100) ?? 50;
  return { page: sanitizedPage, limit: sanitizedLimit };
}

/**
 * Strip potentially dangerous object keys (prototype pollution prevention)
 */
export function sanitizeObject<T extends object>(obj: T): T {
  const dangerous = ['__proto__', 'constructor', 'prototype'];
  const sanitized = { ...obj };

  for (const key of Object.keys(sanitized)) {
    if (dangerous.includes(key)) {
      delete (sanitized as Record<string, unknown>)[key];
    }
  }

  return sanitized;
}

/**
 * Validate and constrain string length
 */
export function constrainLength(input: string, maxLength: number, truncate = true): string {
  if (input.length <= maxLength) {
    return input;
  }
  return truncate ? input.substring(0, maxLength) : input;
}
