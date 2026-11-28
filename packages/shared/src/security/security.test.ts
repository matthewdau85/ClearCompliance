// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, expect, it } from 'vitest';
import { maskTfn, redactAllExcept, redactForAuditLog, REDACTED } from './auditRedaction.js';
import {
  assertSameTenant,
  attemptCrossTenantRead,
  isSameTenant,
  tenantFilter,
  TenantIsolationError,
} from './tenantIsolation.js';
import { checkMfaGate, isMfaPrivilegedAction, MFA_FRESHNESS_MINUTES } from './mfaGate.js';
import { checkPenTestReadiness, rlsPolicies, securityHeaders } from './penTestReady.js';

describe('auditRedaction', () => {
  it('redacts secrets, tokens, TFNs and bank details, structurally', () => {
    const redacted = redactForAuditLog({
      action: 'CONNECTOR_CREATE',
      token: 'sekrit',
      nested: { password: 'hunter2', amount: 100 },
      tags: ['a', 'b'],
    }) as Record<string, unknown>;
    expect(redacted.token).toBe(REDACTED);
    expect((redacted.nested as Record<string, unknown>).password).toBe(REDACTED);
    expect((redacted.nested as Record<string, unknown>).amount).toBe(100);
    expect(redacted.action).toBe('CONNECTOR_CREATE');
    expect(redacted.tags).toEqual(['a', 'b']);
  });

  it('redacts TFN-shaped values even under an innocent field name', () => {
    expect(redactForAuditLog({ note: '123 456 789' })).toEqual({ note: REDACTED });
    expect(redactForAuditLog({ note: '12345678' })).toEqual({ note: '12345678' });
  });

  it('does not mutate its input', () => {
    const input = { token: 'x', keep: 1 };
    redactForAuditLog(input);
    expect(input).toEqual({ token: 'x', keep: 1 });
  });

  it('allowlist mode keeps only named fields', () => {
    expect(redactAllExcept({ event: 'LOGIN', token: 'x', ip: '1.2.3.4' }, ['event'])).toEqual({
      event: 'LOGIN',
      token: REDACTED,
      ip: REDACTED,
    });
  });

  it('masks a TFN to its last 3 digits and refuses a malformed one', () => {
    expect(maskTfn('123456789')).toBe('*** *** 789');
    expect(maskTfn('123')).toBe(REDACTED);
  });
});

describe('tenantIsolation', () => {
  it('same tenant passes; mismatch, missing record org, or missing caller org throw', () => {
    expect(() => assertSameTenant('org-1', 'org-1')).not.toThrow();
    expect(() => assertSameTenant('org-1', 'org-2')).toThrow(TenantIsolationError);
    expect(() => assertSameTenant(null, 'org-1')).toThrow(TenantIsolationError);
    expect(() => assertSameTenant('org-1', undefined)).toThrow(TenantIsolationError);
    expect(isSameTenant('org-1', 'org-2')).toBe(false);
  });

  it('tenantFilter requires a caller organisation', () => {
    expect(tenantFilter('org-1')).toEqual({ organisationId: 'org-1' });
    expect(() => tenantFilter('')).toThrow(TenantIsolationError);
  });

  it('a correct accessor refuses a cross-tenant read (no leak)', async () => {
    const result = await attemptCrossTenantRead({
      recordId: 'rec-1',
      recordOrganisationId: 'org-1',
      callerOrganisationId: 'org-2',
      fetch: async () => null, // correct accessor: cross-tenant id returns nothing
    });
    expect(result.leaked).toBe(false);
  });

  it('a leaky accessor is reported as a leak', async () => {
    const result = await attemptCrossTenantRead({
      recordId: 'rec-1',
      recordOrganisationId: 'org-1',
      callerOrganisationId: 'org-2',
      fetch: async () => ({ id: 'rec-1' }), // leaky: returns another tenant's record
    });
    expect(result.leaked).toBe(true);
  });
});

describe('mfaGate', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  const fresh = { mfaEnabled: true, lastVerifiedAt: '2026-11-29T11:50:00Z' };
  const stale = { mfaEnabled: true, lastVerifiedAt: '2026-11-29T11:00:00Z' };

  it('privileged actions are gated; ordinary reads are not', () => {
    expect(isMfaPrivilegedAction('bas:lodge')).toBe(true);
    expect(isMfaPrivilegedAction('period:lock')).toBe(true);
    expect(isMfaPrivilegedAction('bas:read')).toBe(false);
    expect(checkMfaGate('bas:read', { mfaEnabled: false, lastVerifiedAt: null }, now).allowed).toBe(true);
  });

  it('fresh verification passes; stale, missing, or unenrolled deny', () => {
    expect(checkMfaGate('bas:lodge', fresh, now).allowed).toBe(true);
    expect(checkMfaGate('bas:lodge', stale, now).allowed).toBe(false);
    expect(checkMfaGate('bas:lodge', { mfaEnabled: true, lastVerifiedAt: null }, now).allowed).toBe(false);
    expect(checkMfaGate('bas:lodge', { mfaEnabled: false, lastVerifiedAt: null }, now).allowed).toBe(false);
  });

  it('the freshness window is 15 minutes', () => {
    expect(MFA_FRESHNESS_MINUTES).toBe(15);
  });
});

describe('penTestReady', () => {
  it('security headers include the required minimums', () => {
    const headers = securityHeaders();
    expect(headers['Strict-Transport-Security']).toMatch(/max-age=31536000/);
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Content-Security-Policy']).toMatch(/frame-ancestors 'none'/);
  });

  it('readiness is false until every item passes, and names what is outstanding', () => {
    const report = checkPenTestReadiness({
      headersSent: securityHeaders(),
      simulationModeOn: true,
      auditRedactionWired: true,
      tenantIsolationEnforced: true,
      mfaGateEnforced: false,
      rlsApplied: false,
      secretsOutOfLogs: true,
    });
    expect(report.ready).toBe(false);
    expect(report.outstanding).toEqual(
      expect.arrayContaining(['MFA gate enforced on privileged actions', 'Postgres RLS applied']),
    );
  });

  it('readiness is true when everything passes', () => {
    const report = checkPenTestReadiness({
      headersSent: securityHeaders(),
      simulationModeOn: true,
      auditRedactionWired: true,
      tenantIsolationEnforced: true,
      mfaGateEnforced: true,
      rlsApplied: true,
      secretsOutOfLogs: true,
    });
    expect(report.ready).toBe(true);
    expect(report.outstanding).toEqual([]);
  });

  it('RLS policies are fail-closed and scoped to organisation_id', () => {
    const policies = rlsPolicies();
    expect(policies.length).toBeGreaterThan(0);
    for (const { policy } of policies) {
      expect(policy).toMatch(/FORCE ROW LEVEL SECURITY/);
      expect(policy).toMatch(/organisation_id = current_setting\('app\.current_organisation_id'/);
    }
    // Audit log is append-only: no UPDATE/DELETE policy is offered.
    const audit = policies.find((p) => p.table === 'audit_log');
    expect(audit?.policy).not.toMatch(/FOR UPDATE|FOR DELETE/);
  });
});
