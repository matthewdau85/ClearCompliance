// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for resolveDefaultLanding (gap: App.tsx landed everyone on Dashboard)
 *
 * The BAS workflow is the real product for the people who prepare BAS
 * returns; the Dashboard is the SME overview. Landing is role-based.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect } from 'vitest';
import { resolveDefaultLanding, WORKFLOW_FIRST_ROLES } from './defaultLanding';

describe('resolveDefaultLanding', () => {
  it('sends AGENT and OWNER to the Workflow', () => {
    expect(resolveDefaultLanding('AGENT')).toBe('/workflow');
    expect(resolveDefaultLanding('OWNER')).toBe('/workflow');
    expect(WORKFLOW_FIRST_ROLES).toEqual(['AGENT', 'OWNER']);
  });

  it('sends MEMBER, REGULATOR_READONLY and SYSTEM to the Dashboard', () => {
    expect(resolveDefaultLanding('MEMBER')).toBe('/dashboard');
    expect(resolveDefaultLanding('REGULATOR_READONLY')).toBe('/dashboard');
    expect(resolveDefaultLanding('SYSTEM')).toBe('/dashboard');
  });
});
