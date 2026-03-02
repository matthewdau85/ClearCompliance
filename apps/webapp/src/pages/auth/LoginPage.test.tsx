// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from './LoginPage';

// Mock useAuth
const mockLogin = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    isAuthenticated: false,
    isDemoMode: false,
    shouldShowWizard: false,
  }),
}));

function renderLogin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/login']}>
        <LoginPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the login form heading', () => {
    const { container } = renderLogin();

    const headings = container.querySelectorAll('h2, h3');
    const signInHeading = Array.from(headings).find((h) => h.textContent === 'Sign In');
    expect(signInHeading).toBeTruthy();
  });

  it('should render email and password inputs', () => {
    const { container } = renderLogin();

    const emailInput = container.querySelector('input[type="email"]');
    const passwordInput = container.querySelector('input[type="password"]');
    expect(emailInput).toBeTruthy();
    expect(passwordInput).toBeTruthy();
  });

  it('should render ClearCompliance branding', () => {
    const { container } = renderLogin();

    const logo = container.querySelector('img[alt="ClearCompliance"]');
    expect(logo).toBeTruthy();
    expect(container.textContent).toContain('Tax obligations. Clearly handled.');
  });

  it('should have a link to signup page', () => {
    const { container } = renderLogin();

    const links = container.querySelectorAll('a[href="/signup"]');
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]?.textContent).toContain('Create one');
  });

  it('should call login on form submit', async () => {
    mockLogin.mockResolvedValue(undefined);
    const { container } = renderLogin();

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passwordInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'mypassword' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('test@example.com', 'mypassword');
    });
  });

  it('should display error on failed login', async () => {
    mockLogin.mockRejectedValue(new Error('Invalid credentials'));
    const { container } = renderLogin();

    const emailInput = container.querySelector('input[type="email"]') as HTMLInputElement;
    const passwordInput = container.querySelector('input[type="password"]') as HTMLInputElement;
    const submitButton = container.querySelector('button[type="submit"]') as HTMLButtonElement;

    fireEvent.change(emailInput, { target: { value: 'bad@test.com' } });
    fireEvent.change(passwordInput, { target: { value: 'wrong' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(container.textContent).toContain('Invalid credentials');
    });
  });

  it('should have a submit button with Sign In text', () => {
    const { container } = renderLogin();

    const submitButton = container.querySelector('button[type="submit"]');
    expect(submitButton).toBeTruthy();
    expect(submitButton?.textContent).toContain('Sign In');
  });
});
