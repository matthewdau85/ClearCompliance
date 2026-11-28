// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StartupWizard } from './StartupWizard';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    organisation: { id: 'org-1', name: 'Test Org Pty Ltd' },
    user: { id: 'user-1', email: 'admin@test.com', role: 'ADMIN', organisationId: 'org-1' },
    isAuthenticated: true,
    isDemoMode: false,
  }),
}));

const mockMutateAsync = vi.fn().mockResolvedValue({});
const mockCreateMutateAsync = vi.fn().mockResolvedValue({ integration: { id: 'int-1' } });
const mockAuthorizeMutateAsync = vi.fn().mockResolvedValue({});

vi.mock('@/api/context', () => ({
  useApiClient: () => ({}),
}));

vi.mock('@/api/hooks/useIntegrations', () => ({
  useConnectors: () => ({
    data: {
      connectors: [
        {
          type: 'xero',
          name: 'Xero',
          description: 'Accounting',
          category: 'ACCOUNTING_SOFTWARE',
          authMethod: 'OAUTH2',
        },
        {
          type: 'keypay',
          name: 'KeyPay',
          description: 'Payroll',
          category: 'PAYROLL_SYSTEM',
          authMethod: 'API_KEY',
        },
      ],
    },
  }),
  useIntegrations: () => ({
    data: { integrations: [] },
    refetch: vi.fn(),
  }),
  useCreateIntegration: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useAuthorizeIntegration: () => ({
    mutateAsync: mockAuthorizeMutateAsync,
    isPending: false,
  }),
}));

vi.mock('@/api/hooks/useOrgSettings', () => ({
  useUpdateOrgSettings: () => ({
    mutateAsync: mockMutateAsync,
    isPending: false,
  }),
}));

function renderWizard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/wizard']}>
        <StartupWizard />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Find a button by its text content */
function findButton(container: HTMLElement, text: string): HTMLButtonElement | null {
  const buttons = Array.from(container.querySelectorAll('button'));
  return (buttons.find((b) => b.textContent?.includes(text)) as HTMLButtonElement) || null;
}

/** Click a button and advance fake timers to complete the step transition */
async function clickAndAdvance(container: HTMLElement, buttonText: string) {
  await act(async () => {
    fireEvent.click(findButton(container, buttonText)!);
  });
  await act(async () => {
    vi.advanceTimersByTime(200);
  });
}

/** Navigate to a specific step (0-indexed) from Welcome */
async function navigateToStep(container: HTMLElement, targetStep: number) {
  // Step 0: Welcome — click "Get Started"
  if (targetStep >= 1) {
    await clickAndAdvance(container, 'Get Started');
  }
  // Step 1: Business Identity — enter valid ABN and click Continue
  if (targetStep >= 2) {
    await act(async () => {
      const abnInput = container.querySelector('#abn') as HTMLInputElement;
      fireEvent.change(abnInput, { target: { value: '51824753556' } });
    });
    await act(async () => {
      vi.advanceTimersByTime(10);
    });
    await act(async () => {
      fireEvent.click(findButton(container, 'Continue')!);
    });
    await act(async () => {
      vi.advanceTimersByTime(200);
    });
  }
  // Step 2: Connect — click Continue
  if (targetStep >= 3) {
    await clickAndAdvance(container, 'Continue');
  }
  // Step 3: Auto-Ingest — click Continue
  if (targetStep >= 4) {
    await clickAndAdvance(container, 'Continue');
  }
  // Step 4: PayTo — click Continue
  if (targetStep >= 5) {
    await clickAndAdvance(container, 'Continue');
  }
  // Step 5: Terms — check both checkboxes, click Continue
  if (targetStep >= 6) {
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    for (const cb of checkboxes) {
      await act(async () => {
        fireEvent.click(cb);
      });
    }
    await clickAndAdvance(container, 'Continue');
  }
  // Step 6: Education — click Continue
  if (targetStep >= 7) {
    await clickAndAdvance(container, 'Continue');
  }
}

describe('StartupWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('should render the welcome step initially', () => {
    const { container } = renderWizard();

    expect(container.textContent).toContain('Welcome to ClearCompliance');
    expect(container.textContent).toContain('Test Org Pty Ltd');
  });

  it('should render step indicators 1-8', () => {
    const { container } = renderWizard();

    const stepNumbers = container.querySelectorAll('.rounded-full');
    expect(stepNumbers.length).toBeGreaterThanOrEqual(8);
  });

  it('should navigate to business identity step on Get Started click', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');

    expect(container.textContent).toContain('Business Identity');
    expect(container.textContent).toContain('ABN');
  });

  it('should validate ABN with checksum', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');

    // ABN input should be present
    const abnInput = container.querySelector('#abn') as HTMLInputElement;
    expect(abnInput).toBeTruthy();

    // Enter invalid ABN
    await act(async () => {
      fireEvent.change(abnInput, { target: { value: '12345678901' } });
      fireEvent.blur(abnInput);
    });

    expect(container.textContent).toContain('checksum');
  });

  it('should accept valid ABN', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');

    const abnInput = container.querySelector('#abn') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(abnInput, { target: { value: '51824753556' } });
      fireEvent.blur(abnInput);
    });

    // No error message should appear
    expect(container.textContent).not.toContain('checksum');
  });

  it('should navigate to connect step from business identity', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 2);

    expect(container.textContent).toContain('Connect Your Software');
  });

  it('should show connectors grouped by category on connect step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 2);

    expect(container.textContent).toContain('Xero');
    expect(container.textContent).toContain('KeyPay');
    expect(container.textContent).toContain('Accounting Software');
    expect(container.textContent).toContain('Payroll Systems');
  });

  it('should show Connect buttons for each connector', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 2);

    const connectButtons = Array.from(container.querySelectorAll('button')).filter(
      (b) => b.textContent === 'Connect',
    );
    expect(connectButtons.length).toBeGreaterThanOrEqual(2);
  });

  it('should navigate to auto-ingest step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 3);

    expect(container.textContent).toContain('Automatic Import');
  });

  it('should navigate to PayTo setup step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 4);

    // Heading differs in simulation mode ('Set up automatic payments (preview)') vs live ('PayTo Automatic Payments')
    expect(container.textContent).toMatch(/Set up automatic payments|PayTo Automatic Payments/);
  });

  it('should navigate to terms step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 5);

    expect(container.textContent).toContain('Terms');
    expect(container.textContent).toContain('Privacy Policy');
  });

  it('should require both checkboxes on terms step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 5);

    // Continue button should be disabled without checking boxes
    const continueBtn = findButton(container, 'Continue');
    expect(continueBtn?.disabled).toBe(true);

    // Check first checkbox only
    const checkboxes = container.querySelectorAll('input[type="checkbox"]');
    await act(async () => {
      fireEvent.click(checkboxes[0]);
    });

    // Still disabled
    expect(findButton(container, 'Continue')?.disabled).toBe(true);

    // Check second checkbox
    await act(async () => {
      fireEvent.click(checkboxes[1]);
    });

    // Now enabled
    expect(findButton(container, 'Continue')?.disabled).toBe(false);
  });

  it('should navigate to education step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 6);

    expect(container.textContent).toContain('ClearLearn Education Module');
  });

  it('should toggle ClearLearn enabled state', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 6);

    // Initially enabled
    const enabledBtn = findButton(container, 'Enabled');
    expect(enabledBtn).toBeTruthy();

    // Toggle to disabled
    fireEvent.click(enabledBtn!);
    expect(findButton(container, 'Disabled')).toBeTruthy();
  });

  it('should show all 5 course badges on education step', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 6);

    expect(container.textContent).toContain('PAYGW Fundamentals');
    expect(container.textContent).toContain('GST Compliance');
    expect(container.textContent).toContain('Super Guarantee');
    expect(container.textContent).toContain('Evidence Packs');
    expect(container.textContent).toContain('FBT Overview');
  });

  it('should navigate to ready step and show summary', async () => {
    const { container } = renderWizard();

    await navigateToStep(container, 7);

    expect(container.textContent).toContain("You're All Set!");
    expect(container.textContent).toContain('Test Org Pty Ltd');
    expect(findButton(container, 'Go to Dashboard')).toBeTruthy();
  });

  it('should navigate back from business identity to welcome', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    expect(container.textContent).toContain('Business Identity');

    await clickAndAdvance(container, 'Back');
    expect(container.textContent).toContain('Welcome to ClearCompliance');
  });

  it('should render ClearCompliance logo', () => {
    const { container } = renderWizard();

    // SVG lockup (BrandLogo), not the old raster PNG.
    const logo = container.querySelector('[role="img"][aria-label="ClearCompliance"] svg');
    expect(logo).toBeTruthy();
    expect(container.querySelector('img[alt="ClearCompliance"]')).toBeNull();
  });

  it('should block skip without ABN and terms', async () => {
    const { container } = renderWizard();

    // Go to step 1 (Business Identity) without entering ABN
    await clickAndAdvance(container, 'Get Started');

    // Try skip
    const skipBtn = findButton(container, 'Skip Setup');
    if (skipBtn) {
      await act(async () => {
        fireEvent.click(skipBtn);
      });
      expect(container.textContent).toContain(
        'Please complete Business Identity and Terms acceptance',
      );
    }
  });
});
