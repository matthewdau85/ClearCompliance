// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Signup Page
 *
 * Create a new organisation and admin user account.
 */

import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';

function getPasswordStrength(password: string): {
  level: number;
  label: string;
  color: string;
  widthPct: string;
} {
  if (password.length < 8) {
    return { level: 0, label: 'Too short', color: 'bg-red-500', widthPct: '20%' };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumbers = /[0-9]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);

  const mixedCase = hasLower && hasUpper;

  if (mixedCase && hasNumbers && hasSpecial) {
    return { level: 4, label: 'Strong', color: 'bg-green-500', widthPct: '100%' };
  }
  if (mixedCase && hasNumbers) {
    return { level: 3, label: 'Good', color: 'bg-lime-500', widthPct: '80%' };
  }
  if (mixedCase) {
    return { level: 2, label: 'Fair', color: 'bg-yellow-500', widthPct: '60%' };
  }

  return { level: 1, label: 'Weak', color: 'bg-orange-500', widthPct: '40%' };
}

export function SignupPage() {
  const navigate = useNavigate();
  const { signup, isAuthenticated, isDemoMode, startXeroAuth } = useAuth();
  const [orgName, setOrgName] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  if (isAuthenticated || isDemoMode) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const errors: Record<string, string> = {};

    if (!orgName.trim()) {
      errors.orgName = 'Please enter your organisation name.';
    }

    if (!name.trim()) {
      errors.name = 'Please enter your full name.';
    }

    if (!email.trim()) {
      errors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address (e.g. you@company.com).';
    }

    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    if (password !== confirmPassword) {
      errors.confirmPassword =
        'Passwords do not match. Please re-enter your confirmation password.';
    }

    if (!acceptTerms) {
      errors.acceptTerms = 'You must accept the Terms of Service to create an account.';
    }

    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    setLoading(true);

    try {
      await signup(orgName, email, password, name, acceptTerms);
      navigate('/wizard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create account');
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
          className="h-28 sm:h-48 w-auto mx-auto"
        />
        <p className="text-center text-muted-foreground text-sm mt-2">
          Tax obligations. Clearly handled.
        </p>
      </div>

      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-center">Create Account</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="orgName" className="block text-sm font-medium mb-1">
                Organisation Name
              </label>
              <input
                id="orgName"
                type="text"
                value={orgName}
                onChange={(e) => {
                  setOrgName(e.target.value);
                  if (fieldErrors.orgName) setFieldErrors((prev) => ({ ...prev, orgName: '' }));
                }}
                placeholder="Your Company Pty Ltd"
                required
                autoFocus
                aria-invalid={!!fieldErrors.orgName || undefined}
                aria-describedby={fieldErrors.orgName ? 'orgName-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.orgName && (
                <p id="orgName-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.orgName}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="name" className="block text-sm font-medium mb-1">
                Your Full Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: '' }));
                }}
                placeholder="Jane Smith"
                required
                aria-invalid={!!fieldErrors.name || undefined}
                aria-describedby={fieldErrors.name ? 'name-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.name && (
                <p id="name-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.name}
                </p>
              )}
            </div>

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
                aria-invalid={!!fieldErrors.email || undefined}
                aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.email && (
                <p id="email-error" role="alert" className="text-xs text-red-500 mt-1">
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
                placeholder="At least 8 characters"
                required
                minLength={8}
                aria-invalid={!!fieldErrors.password || undefined}
                aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.password && (
                <p id="password-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.password}
                </p>
              )}
              {password.length > 0 && (
                <div className="mt-1.5 space-y-1">
                  <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${getPasswordStrength(password).color}`}
                      style={{ width: getPasswordStrength(password).widthPct }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {getPasswordStrength(password).label}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium mb-1">
                Confirm Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword)
                    setFieldErrors((prev) => ({ ...prev, confirmPassword: '' }));
                }}
                placeholder="Re-enter your password"
                required
                aria-invalid={!!fieldErrors.confirmPassword || undefined}
                aria-describedby={fieldErrors.confirmPassword ? 'confirmPassword-error' : undefined}
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
              {fieldErrors.confirmPassword && (
                <p id="confirmPassword-error" role="alert" className="text-xs text-red-500 mt-1">
                  {fieldErrors.confirmPassword}
                </p>
              )}
            </div>

            <div className="flex items-start gap-2">
              <input
                id="acceptTerms"
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border"
              />
              <label htmlFor="acceptTerms" className="text-sm text-muted-foreground">
                I agree to the{' '}
                <Link
                  to="/legal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline font-medium"
                >
                  Terms of Use
                </Link>
                ,{' '}
                <Link
                  to="/legal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline font-medium"
                >
                  Privacy Policy
                </Link>{' '}
                and{' '}
                <Link
                  to="/legal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline font-medium"
                >
                  Trial Participation Agreement
                </Link>
              </label>
            </div>

            <Button type="submit" className="w-full" disabled={loading} loading={loading}>
              Create Account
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
              if (!orgName.trim()) {
                setError('Please enter your organisation name before signing up with Xero.');
                return;
              }
              setLoading(true);
              setError('');
              // Store org name for the callback page
              sessionStorage.setItem('xero_signup_org', orgName.trim());
              try {
                await startXeroAuth('signup');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to start Xero sign-up');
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
            Sign up with Xero
          </Button>

          <p className="text-center text-sm text-muted-foreground mt-4">
            Already have an account?{' '}
            <Link to="/login" className="text-primary hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
