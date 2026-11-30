// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Shared banking contracts: linked bank accounts, bank evidence for
 * trust-account funding, fail-closed debtor identity, and leakage
 * detection (the zero-leakage reconciliation + alerts).
 */
export * from './linkedBankAccount.js';
export * from './debtorIdentity.js';
export * from './bankEvidence.js';
export * from './leakageDetection.js';
export * from './leakageAlerts.js';
