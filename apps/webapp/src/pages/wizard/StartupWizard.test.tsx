import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, act } from '@testing-library/react';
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

describe('StartupWizard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should render the welcome step initially', () => {
    const { container } = renderWizard();

    expect(container.textContent).toContain('Welcome to ClearCompliance');
    expect(container.textContent).toContain('Test Org Pty Ltd');
  });

  it('should render step indicators 1-6', () => {
    const { container } = renderWizard();

    // Step indicators are circular divs with numbers
    const stepNumbers = container.querySelectorAll('.rounded-full');
    expect(stepNumbers.length).toBeGreaterThanOrEqual(6);
  });

  it('should navigate to connect step on Get Started click', async () => {
    const { container } = renderWizard();

    const getStarted = findButton(container, 'Get Started');
    expect(getStarted).toBeTruthy();
    await clickAndAdvance(container, 'Get Started');

    expect(container.textContent).toContain('Connect Your Software');
  });

  it('should show connectors grouped by category on connect step', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');

    expect(container.textContent).toContain('Xero');
    expect(container.textContent).toContain('KeyPay');
    expect(container.textContent).toContain('Accounting Software');
    expect(container.textContent).toContain('Payroll Systems');
  });

  it('should show auth method badges', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');

    expect(container.textContent).toContain('OAuth');
    expect(container.textContent).toContain('API Key');
  });

  it('should navigate to auto-ingest step', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue');

    expect(container.textContent).toContain('Automated Ingestion');
  });

  it('should navigate to PayTo setup step', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue'); // Connect -> Auto-Ingest
    await clickAndAdvance(container, 'Continue'); // Auto-Ingest -> PayTo

    expect(container.textContent).toContain('PayTo Automatic Payments');
  });

  it('should navigate to education step', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue'); // Connect -> Auto-Ingest
    await clickAndAdvance(container, 'Continue'); // Auto-Ingest -> PayTo
    await clickAndAdvance(container, 'Continue'); // PayTo -> Education

    expect(container.textContent).toContain('ClearLearn Education Module');
  });

  it('should toggle ClearLearn enabled state', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue'); // Connect -> Auto-Ingest
    await clickAndAdvance(container, 'Continue'); // Auto-Ingest -> PayTo
    await clickAndAdvance(container, 'Continue'); // PayTo -> Education

    // Initially enabled
    const enabledBtn = findButton(container, 'Enabled');
    expect(enabledBtn).toBeTruthy();

    // Toggle to disabled
    fireEvent.click(enabledBtn!);
    expect(findButton(container, 'Disabled')).toBeTruthy();
  });

  it('should show all 5 course badges on education step', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue'); // Connect -> Auto-Ingest
    await clickAndAdvance(container, 'Continue'); // Auto-Ingest -> PayTo
    await clickAndAdvance(container, 'Continue'); // PayTo -> Education

    expect(container.textContent).toContain('PAYGW Fundamentals');
    expect(container.textContent).toContain('GST Compliance');
    expect(container.textContent).toContain('Super Guarantee');
    expect(container.textContent).toContain('Evidence Packs');
    expect(container.textContent).toContain('FBT Overview');
  });

  it('should navigate to ready step and show summary', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    await clickAndAdvance(container, 'Continue'); // Connect -> Auto-Ingest
    await clickAndAdvance(container, 'Continue'); // Auto-Ingest -> PayTo
    await clickAndAdvance(container, 'Continue'); // PayTo -> Education
    await clickAndAdvance(container, 'Continue'); // Education -> Ready

    expect(container.textContent).toContain("You're All Set!");
    expect(container.textContent).toContain('Test Org Pty Ltd');
    expect(findButton(container, 'Go to Dashboard')).toBeTruthy();
  });

  it('should navigate back from connect to welcome', async () => {
    const { container } = renderWizard();

    await clickAndAdvance(container, 'Get Started');
    expect(container.textContent).toContain('Connect Your Software');

    await clickAndAdvance(container, 'Back');
    expect(container.textContent).toContain('Welcome to ClearCompliance');
  });

  it('should render ClearCompliance logo', () => {
    const { container } = renderWizard();

    const logo = container.querySelector('img[alt="ClearCompliance"]');
    expect(logo).toBeTruthy();
  });
});
