// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MfaVerifyPage } from './MfaVerifyPage';

// ─── Mocks ─────────────────────────────────────────────────────────

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

const mockCompleteMfaLogin = vi.fn();
const mockClearMfaPending = vi.fn();
let mockMfaPending: { mfaSessionToken: string; mfaMethod: string } | null = {
  mfaSessionToken: 'mfa-jwt-token',
  mfaMethod: 'TOTP',
};
let mockIsAuthenticated = false;
let mockIsDemoMode = false;

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    mfaPending: mockMfaPending,
    completeMfaLogin: mockCompleteMfaLogin,
    clearMfaPending: mockClearMfaPending,
    isAuthenticated: mockIsAuthenticated,
    isDemoMode: mockIsDemoMode,
  }),
}));

const mockMfaVerify = vi.fn();
const mockMfaChallenge = vi.fn();
const mockMfaRecovery = vi.fn();
vi.mock('@/api/client', () => ({
  ApiClient: vi.fn().mockImplementation(function () {
    return {
      mfaVerify: mockMfaVerify,
      mfaChallenge: mockMfaChallenge,
      mfaRecovery: mockMfaRecovery,
    };
  }),
}));

function renderMfaVerify() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/mfa-verify']}>
        <MfaVerifyPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MfaVerifyPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockMfaPending = { mfaSessionToken: 'mfa-jwt-token', mfaMethod: 'TOTP' };
    mockIsAuthenticated = false;
    mockIsDemoMode = false;
  });

  it('renders Two-Factor Authentication heading for TOTP', () => {
    const { container } = renderMfaVerify();
    expect(container.textContent).toContain('Two-Factor Authentication');
  });

  it('renders TOTP code input with numeric inputMode', () => {
    const { container } = renderMfaVerify();
    const input = container.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.maxLength).toBe(6);
  });

  it('renders Verify submit button', () => {
    const { container } = renderMfaVerify();
    const btn = container.querySelector('button[type="submit"]');
    expect(btn).toBeTruthy();
    expect(btn?.textContent).toContain('Verify');
  });

  it('validates 6-digit code before submitting', async () => {
    const { container } = renderMfaVerify();
    const input = container.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
    const btn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(input, { target: { value: '12' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(container.textContent).toContain('valid 6-digit code');
    });
    expect(mockMfaVerify).not.toHaveBeenCalled();
  });

  it('calls mfaVerify on valid 6-digit code and navigates home', async () => {
    mockMfaVerify.mockResolvedValue({ tokens: { accessToken: 'at' }, user: {} });
    const { container } = renderMfaVerify();
    const input = container.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
    const btn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockMfaVerify).toHaveBeenCalledWith({
        mfaSessionToken: 'mfa-jwt-token',
        code: '123456',
      });
    });
    expect(mockCompleteMfaLogin).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('displays error on failed TOTP verify', async () => {
    mockMfaVerify.mockRejectedValue(new Error('Invalid code'));
    const { container } = renderMfaVerify();
    const input = container.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
    const btn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(input, { target: { value: '000000' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(container.textContent).toContain('Invalid code');
    });
  });

  it('switches to recovery code mode and back', () => {
    const { container } = renderMfaVerify();

    // Click "Use a recovery code instead"
    const recoveryLink = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('recovery code'),
    );
    expect(recoveryLink).toBeTruthy();
    fireEvent.click(recoveryLink!);

    expect(container.textContent).toContain('Recovery Code');
    expect(container.textContent).toContain('Each code can only be used once');

    // Click "Back to authenticator code"
    const backLink = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Back to'),
    );
    expect(backLink).toBeTruthy();
    fireEvent.click(backLink!);

    expect(container.textContent).toContain('Two-Factor Authentication');
  });

  it('submits recovery code and completes MFA login', async () => {
    mockMfaRecovery.mockResolvedValue({ tokens: { accessToken: 'at' }, user: {} });
    const { container } = renderMfaVerify();

    // Switch to recovery mode
    const recoveryLink = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('recovery code'),
    );
    fireEvent.click(recoveryLink!);

    const input = container.querySelector('input[type="text"]') as HTMLInputElement;
    const btn = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(input, { target: { value: 'ABCD1234EF' } });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(mockMfaRecovery).toHaveBeenCalledWith({
        mfaSessionToken: 'mfa-jwt-token',
        recoveryCode: 'ABCD1234EF',
      });
    });
    expect(mockCompleteMfaLogin).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('navigates to /login on cancel', () => {
    const { container } = renderMfaVerify();

    const cancelBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cancel'),
    );
    expect(cancelBtn).toBeTruthy();
    fireEvent.click(cancelBtn!);

    expect(mockClearMfaPending).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('redirects to /login when no MFA pending', () => {
    mockMfaPending = null;
    renderMfaVerify();

    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('redirects to / when already authenticated', () => {
    mockIsAuthenticated = true;
    renderMfaVerify();

    expect(mockNavigate).toHaveBeenCalledWith('/');
  });
});
