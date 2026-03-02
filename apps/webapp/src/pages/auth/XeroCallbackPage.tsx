// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Xero OAuth Callback Page
 *
 * Handles the redirect back from Xero after SSO authorization.
 */

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiClient } from '@/api/client';
import type { AuthResponse } from '@/api/client';

export function XeroCallbackPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, isDemoMode } = useAuth();
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(true);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated || isDemoMode) {
      navigate('/');
    }
  }, [isAuthenticated, isDemoMode, navigate]);

  useEffect(() => {
    const processCallback = async () => {
      const code = searchParams.get('code');
      const state = searchParams.get('state');
      const errorParam = searchParams.get('error');

      if (errorParam) {
        setError(`Xero authorization failed: ${decodeURIComponent(errorParam)}`);
        setProcessing(false);
        return;
      }

      if (!code || !state) {
        setError('Missing authorization code or state parameter.');
        setProcessing(false);
        return;
      }

      // Validate state matches what we stored
      const expectedState = sessionStorage.getItem('xero_auth_state');
      const mode = sessionStorage.getItem('xero_auth_mode') as 'login' | 'signup' | null;

      if (state !== expectedState) {
        setError('Invalid state parameter. Please try again.');
        setProcessing(false);
        return;
      }

      // Clean up session storage
      sessionStorage.removeItem('xero_auth_state');
      sessionStorage.removeItem('xero_auth_mode');

      try {
        const client = new ApiClient();

        // For signup, read orgName from session storage
        let orgName: string | undefined;
        if (mode === 'signup') {
          orgName = sessionStorage.getItem('xero_signup_org') || undefined;
          sessionStorage.removeItem('xero_signup_org');
          if (!orgName) {
            setError('Organisation name is required. Please try signing up again.');
            setProcessing(false);
            return;
          }
        }

        const result: AuthResponse = await client.completeXeroAuth(code, state, orgName);

        // Store tokens
        localStorage.setItem('cc_access_token', result.tokens.accessToken);
        localStorage.setItem('cc_refresh_token', result.tokens.refreshToken);

        // Navigate — the AuthContext will pick up tokens on next mount
        navigate(mode === 'signup' ? '/wizard' : '/');
        // Force a page reload so AuthContext restores the session from localStorage
        window.location.reload();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
        setProcessing(false);
      }
    };

    processCallback();
  }, [searchParams, navigate]);

  if (processing && !error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="text-center">Completing Xero Sign In...</CardTitle>
          </CardHeader>
          <CardContent className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-center text-destructive">Authentication Error</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</div>
          <Button variant="outline" className="w-full" onClick={() => navigate('/login')}>
            Back to Login
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
