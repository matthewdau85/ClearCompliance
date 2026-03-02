// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { MfaSetupSection } from './MfaSetupSection';

// ─── Mocks ─────────────────────────────────────────────────────────

let mockIsDemoMode = false;

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isDemoMode: mockIsDemoMode,
  }),
}));

const mockGetMe = vi.fn();
const mockMfaTotpSetup = vi.fn();
const mockMfaTotpVerifySetup = vi.fn();
const mockMfaDisable = vi.fn();

vi.mock('@/api/hooks', () => ({
  useApiClient: () => ({
    getMe: mockGetMe,
    mfaTotpSetup: mockMfaTotpSetup,
    mfaTotpVerifySetup: mockMfaTotpVerifySetup,
    mfaDisable: mockMfaDisable,
  }),
}));

// Mock clipboard API
Object.assign(navigator, {
  clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
});

function renderSetupSection() {
  return render(<MfaSetupSection />);
}

describe('MfaSetupSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDemoMode = false;
    mockGetMe.mockResolvedValue({ user: { mfaEnabled: false, mfaMethod: null } });
  });

  it('shows "Disabled" badge when MFA is not enabled', async () => {
    const { container } = renderSetupSection();
    await waitFor(() => {
      expect(container.textContent).toContain('Disabled');
    });
    expect(container.textContent).toContain('Two-Factor Authentication');
  });

  it('shows "Enabled" badge when MFA is enabled', async () => {
    mockGetMe.mockResolvedValue({ user: { mfaEnabled: true, mfaMethod: 'TOTP' } });
    const { container } = renderSetupSection();
    await waitFor(() => {
      expect(container.textContent).toContain('Enabled');
    });
    expect(container.textContent).toContain('authenticator app');
  });

  it('shows demo mode message in demo mode', () => {
    mockIsDemoMode = true;
    const { container } = renderSetupSection();
    expect(container.textContent).toContain('Demo');
    expect(container.textContent).toContain('not available in demo mode');
  });

  it('shows "Enable TOTP" button when MFA disabled', async () => {
    const { container } = renderSetupSection();
    await waitFor(() => {
      const btn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Enable TOTP'),
      );
      expect(btn).toBeTruthy();
    });
  });

  it('starts setup and shows QR code on "Enable TOTP" click', async () => {
    mockMfaTotpSetup.mockResolvedValue({
      qrCodeDataUrl: 'data:image/png;base64,FAKE_QR',
      secret: 'JBSWY3DPEHPK3PXP',
    });

    const { container } = renderSetupSection();

    // Wait for status to load
    await waitFor(() => {
      expect(container.textContent).toContain('Enable TOTP');
    });

    const enableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Enable TOTP'),
    );
    fireEvent.click(enableBtn!);

    await waitFor(() => {
      const qrImg = container.querySelector('img[alt="TOTP QR Code"]');
      expect(qrImg).toBeTruthy();
      expect((qrImg as HTMLImageElement).src).toContain('FAKE_QR');
    });

    expect(container.textContent).toContain('JBSWY3DPEHPK3PXP');
    expect(container.textContent).toContain('Verification Code');
  });

  it('shows recovery codes after successful verify', async () => {
    mockMfaTotpSetup.mockResolvedValue({
      qrCodeDataUrl: 'data:image/png;base64,QR',
      secret: 'SECRET',
    });
    mockMfaTotpVerifySetup.mockResolvedValue({
      recoveryCodes: ['CODE1111AA', 'CODE2222BB', 'CODE3333CC', 'CODE4444DD'],
    });

    const { container } = renderSetupSection();
    await waitFor(() => expect(container.textContent).toContain('Enable TOTP'));

    // Start setup
    const enableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Enable TOTP'),
    );
    fireEvent.click(enableBtn!);

    await waitFor(() => expect(container.querySelector('input')).toBeTruthy());

    // Enter code and submit
    const input = container.querySelector('input') as HTMLInputElement;
    const submitBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    fireEvent.change(input, { target: { value: '123456' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(container.textContent).toContain('Save Your Recovery Codes');
    });
    expect(container.textContent).toContain('CODE1111AA');
    expect(container.textContent).toContain('CODE4444DD');
    expect(mockMfaTotpVerifySetup).toHaveBeenCalledWith('123456');
  });

  it('copies recovery codes to clipboard', async () => {
    mockMfaTotpSetup.mockResolvedValue({ qrCodeDataUrl: 'qr', secret: 'S' });
    mockMfaTotpVerifySetup.mockResolvedValue({
      recoveryCodes: ['A', 'B'],
    });

    const { container } = renderSetupSection();
    await waitFor(() => expect(container.textContent).toContain('Enable TOTP'));

    // Flow through setup
    const enableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Enable TOTP'),
    );
    fireEvent.click(enableBtn!);
    await waitFor(() => expect(container.querySelector('input')).toBeTruthy());

    const input = container.querySelector('input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '654321' } });
    fireEvent.click(container.querySelector('button[type="submit"]')!);

    await waitFor(() => expect(container.textContent).toContain('Copy All Codes'));

    const copyBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Copy All Codes'),
    );
    fireEvent.click(copyBtn!);

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('A\nB');
    });
  });

  it('shows disable MFA prompt when MFA is enabled', async () => {
    mockGetMe.mockResolvedValue({ user: { mfaEnabled: true, mfaMethod: 'TOTP' } });
    const { container } = renderSetupSection();

    await waitFor(() => {
      const disableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Disable MFA'),
      );
      expect(disableBtn).toBeTruthy();
    });

    const disableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Disable MFA'),
    );
    fireEvent.click(disableBtn!);

    await waitFor(() => {
      expect(container.textContent).toContain('Enter your password to confirm');
    });
    expect(container.querySelector('input[type="password"]')).toBeTruthy();
  });

  it('calls mfaDisable with the entered password', async () => {
    mockGetMe.mockResolvedValue({ user: { mfaEnabled: true, mfaMethod: 'TOTP' } });
    mockMfaDisable.mockResolvedValue(undefined);
    const { container } = renderSetupSection();

    await waitFor(() => expect(container.textContent).toContain('Disable MFA'));

    // Click Disable MFA to show the password form
    const disableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Disable MFA'),
    );
    fireEvent.click(disableBtn!);

    await waitFor(() => expect(container.querySelector('input[type="password"]')).toBeTruthy());

    const pwInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    fireEvent.change(pwInput, { target: { value: 'mypassword' } });

    const confirmBtn = container.querySelector('button[type="submit"]') as HTMLButtonElement;
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockMfaDisable).toHaveBeenCalledWith('mypassword');
    });
  });

  it('cancel returns to idle step from QR step', async () => {
    mockMfaTotpSetup.mockResolvedValue({
      qrCodeDataUrl: 'data:image/png;base64,QR',
      secret: 'SEC',
    });
    const { container } = renderSetupSection();
    await waitFor(() => expect(container.textContent).toContain('Enable TOTP'));

    // Start setup
    const enableBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Enable TOTP'),
    );
    fireEvent.click(enableBtn!);

    await waitFor(() => expect(container.querySelector('img[alt="TOTP QR Code"]')).toBeTruthy());

    // Click Cancel
    const cancelBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cancel'),
    );
    fireEvent.click(cancelBtn!);

    // Back to idle
    await waitFor(() => {
      expect(container.textContent).toContain('Enable TOTP');
    });
    expect(container.querySelector('img[alt="TOTP QR Code"]')).toBeFalsy();
  });
});
