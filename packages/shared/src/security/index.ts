// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Security hardening — the code that lets an auditor say yes.
 * Coordinates with gap 4 (banks): leakage detection lives in
 * banking/leakageDetection.ts; this module owns redaction, tenant
 * isolation, the MFA gate and pen-test readiness.
 */
export * from './auditRedaction.js';
export * from './tenantIsolation.js';
export * from './mfaGate.js';
export * from './penTestReady.js';
