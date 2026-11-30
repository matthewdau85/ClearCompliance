// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * @clearcompliance/shared
 *
 * Shared utilities, types, and contracts for ClearCompliance APGMS
 */

// Utils
export * from './utils/canonicalJson.js';
export * from './utils/hash.js';
export * from './utils/money.js';
export * from './utils/encryption.js';
export * from './utils/signing.js';
export * from './utils/dueDateCalculator.js';

// Contracts (Phase D) - Zod schemas with type inference
export * from './contracts/index.js';

// Evidence (Phase G) - Evidence pack types and verifier
export * from './evidence/index.js';

// Config (Phase K) - Configuration validation with fail-fast
export * from './config/index.js';

// RBAC (Phase L) - Role-based access control
export * from './rbac/index.js';

// Banking - Linked bank accounts, bank evidence, leakage detection
export * from './banking/index.js';

// Tax types (Phase Q) - Tax calculation types
export * from './tax/index.js';

// DEPRECATED: Old type exports (backward compatibility)
// Note: These are NOT re-exported to avoid naming conflicts with contracts
// Direct imports from './types/period.js' and './types/ledger.js' still work
// Will be removed in Phase E - use contracts instead
// export * from './types/period.js';
// export * from './types/ledger.js';
