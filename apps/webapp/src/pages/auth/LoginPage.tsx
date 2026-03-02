// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Login Page
 *
 * Email + password authentication with ClearCompliance branding.
 */

import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';

export function LoginPage() {
  const { login, isAuthenticated, isDemoMode, shouldShowWizard, mfaPending, startXeroAuth } =
    useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // Redirect if already authenticated
  if (isAuthenticated || isDemoMode) {
    return <Navigate to={shouldShowWizard ? '/wizard' : '/'} replace />;
  }

  // Redirect to MFA verify if MFA is pending
  if (mfaPending) {
    return <Navigate to="/mfa-verify" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const errors: Record<string, string> = {};

    if (!email.trim()) {
      errors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address (e.g. you@company.com).';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    setLoading(true);

    try {
      await login(email, password);
      // If MFA is required, the auth context will set mfaPending
      // and the redirect above will trigger on re-render
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid email or password. Please check your credentials and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="mb-8">
        <img
          src={`${import.meta.env.BASE_URL}ClearCompliance.png`}
          alt="ClearCompliance"
          className="h-48 w-auto mx-auto"
        />
        <p className="text-center text-muted-foreground text-sm mt-2">
          Tax obligations. Clearly handled.
        </p>
      </div>

      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-center">Sign In</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-1">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                }}
                placeholder="you@company.com"
                required
                autoFocus
                aria-invalid={!!fieldErrors.email || undefined}
                aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.email && (
                <p id="login-email-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-1">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                }}
                placeholder="Enter your password"
                required
                aria-invalid={!!fieldErrors.password || undefined}
                aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.password && (
                <p id="login-password-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={loading} loading={loading}>
              Sign In
            </Button>
          </form>

          <div className="relative my-4">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={async () => {
              setLoading(true);
              setError('');
              try {
                await startXeroAuth('login');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to start Xero sign-in');
                setLoading(false);
              }
            }}
            disabled={loading}
          >
            <img
              src={`${import.meta.env.BASE_URL}connectors/xero.svg`}
              alt=""
              className="h-5 w-5 mr-2"
            />
            Sign in with Xero
          </Button>

          <p className="text-center text-sm text-muted-foreground mt-4">
            Don&apos;t have an account?{' '}
            <Link to="/signup" className="text-primary hover:underline font-medium">
              Create one
            </Link>
          </p>

          {import.meta.env.VITE_DEMO_MODE === 'true' && (
            <div className="mt-4 pt-4 border-t">
              <p className="text-center text-xs text-muted-foreground mb-2">
                Demo credentials: owner@demo.clearcompliance.local / Demo123!
              </p>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setEmail('owner@demo.clearcompliance.local');
                  setPassword('Demo123!');
                }}
              >
                Fill Demo Credentials
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
