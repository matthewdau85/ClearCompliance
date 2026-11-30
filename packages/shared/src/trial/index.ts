// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Trial gates — the $0 closed technical trial, as code.
 *
 * The trial framework (docs: $0 closed technical trial, PR #125) in
 * prose; these modules enforce it: scope, kill/success criteria,
 * onboarding gate, client approval, and instrumented metrics.
 */
export * from './trialScope.js';
export * from './killCriteria.js';
export * from './onboarding.js';
export * from './clientApproval.js';
export * from './trialMetrics.js';
