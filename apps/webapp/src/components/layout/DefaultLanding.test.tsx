// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Tests for DefaultLanding (gap: App.tsx landed everyone on Dashboard)
 *
 * @module @clearcompliance/webapp
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { DefaultLanding } from './DefaultLanding';

let mockRole = 'AGENT';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1', email: 'a@test.com', role: mockRole, organisationId: 'org-1' },
  }),
}));

function renderLanding() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<DefaultLanding />} />
        <Route path="/workflow" element={<div>Workflow page</div>} />
        <Route path="/dashboard" element={<div>Dashboard page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('DefaultLanding', () => {
  afterEach(cleanup);

  it('redirects AGENT to /workflow', () => {
    mockRole = 'AGENT';
    renderLanding();
    expect(screen.getByText('Workflow page')).toBeTruthy();
  });

  it('redirects OWNER to /workflow', () => {
    mockRole = 'OWNER';
    renderLanding();
    expect(screen.getByText('Workflow page')).toBeTruthy();
  });

  it('redirects MEMBER to /dashboard', () => {
    mockRole = 'MEMBER';
    renderLanding();
    expect(screen.getByText('Dashboard page')).toBeTruthy();
  });
});
