// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for RoleGuard component
 *
 * Verifies that children render for allowed roles and access-denied
 * card renders for disallowed roles.
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

let mockRole = 'ADMIN';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 'u1',
      email: 'test@test.com',
      role: mockRole,
      organisationId: 'org-1',
    },
    organisation: { id: 'org-1', name: 'Test Org' },
  }),
}));

import { RoleGuard } from './RoleGuard';

function renderWithRouter(ui: ReactNode) {
  return render(createElement(MemoryRouter, null, ui));
}

describe('RoleGuard', () => {
  beforeEach(() => {
    mockRole = 'ADMIN';
  });

  it('renders children when user has an allowed role', () => {
    mockRole = 'OWNER';
    const { container } = renderWithRouter(
      createElement(
        RoleGuard,
        { roles: ['OWNER', 'ADMIN'] },
        createElement('div', { 'data-testid': 'protected' }, 'Protected content'),
      ),
    );

    expect(container.querySelector('[data-testid="protected"]')).toBeTruthy();
    expect(container.textContent).toContain('Protected content');
  });

  it('renders children for ADMIN when ADMIN is in the allowed list', () => {
    mockRole = 'ADMIN';
    const { container } = renderWithRouter(
      createElement(
        RoleGuard,
        { roles: ['OWNER', 'ADMIN'] },
        createElement('div', null, 'Admin content'),
      ),
    );

    expect(container.textContent).toContain('Admin content');
  });

  it('renders access-denied card when user role is not allowed', () => {
    mockRole = 'MEMBER';
    const { container } = renderWithRouter(
      createElement(
        RoleGuard,
        { roles: ['OWNER'] },
        createElement('div', null, 'Should not appear'),
      ),
    );

    expect(container.textContent).not.toContain('Should not appear');
    expect(container.textContent).toContain('Access Denied');
    expect(container.textContent).toContain('Go to Dashboard');
  });

  it('renders access-denied for AGENT accessing owner-only page', () => {
    mockRole = 'AGENT';
    const { container } = renderWithRouter(
      createElement(RoleGuard, { roles: ['OWNER'] }, createElement('div', null, 'Owner content')),
    );

    expect(container.textContent).not.toContain('Owner content');
    expect(container.textContent).toContain('Access Denied');
  });

  it('renders access-denied for REGULATOR_READONLY accessing restricted page', () => {
    mockRole = 'REGULATOR_READONLY';
    const { container } = renderWithRouter(
      createElement(
        RoleGuard,
        { roles: ['OWNER', 'ADMIN'] },
        createElement('div', null, 'Admin content'),
      ),
    );

    expect(container.textContent).not.toContain('Admin content');
    expect(container.textContent).toContain('Access Denied');
  });

  it('renders children for AGENT when AGENT is in the allowed list', () => {
    mockRole = 'AGENT';
    const { container } = renderWithRouter(
      createElement(RoleGuard, { roles: ['AGENT'] }, createElement('div', null, 'Agent content')),
    );

    expect(container.textContent).toContain('Agent content');
  });

  it('access-denied card contains a link to Dashboard', () => {
    mockRole = 'MEMBER';
    const { container } = renderWithRouter(
      createElement(RoleGuard, { roles: ['OWNER'] }, createElement('div', null, 'Hidden')),
    );

    const link = container.querySelector('a[href="/"]');
    expect(link).toBeTruthy();
    expect(link?.textContent).toContain('Go to Dashboard');
  });
});
