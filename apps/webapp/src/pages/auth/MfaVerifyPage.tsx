// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * MFA Verification Page
 *
 * Shown after login when the user has MFA enabled.
 * Supports TOTP code entry, WebAuthn browser prompt, and recovery codes.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/contexts/AuthContext';
import { ApiClient } from '@/api/client';

type VerifyMode = 'mfa' | 'recovery';

export function MfaVerifyPage() {
  const navigate = useNavigate();
  const { mfaPending, completeMfaLogin, clearMfaPending, isAuthenticated, isDemoMode } = useAuth();
  const [mode, setMode] = useState<VerifyMode>('mfa');
  const [code, setCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [webauthnLoading, setWebauthnLoading] = useState(false);

  const mfaSessionToken = mfaPending?.mfaSessionToken ?? '';
  const mfaMethod = mfaPending?.mfaMethod ?? 'TOTP';

  const handleWebauthn = useCallback(async () => {
    if (!mfaSessionToken) return;
    setError('');
    setWebauthnLoading(true);
    try {
      const client = new ApiClient();
      const challengeResult = await client.mfaChallenge(mfaSessionToken);

      if (challengeResult.mfaMethod !== 'WEBAUTHN' || !challengeResult.challengeData) {
        setError('WebAuthn challenge not available.');
        setWebauthnLoading(false);
        return;
      }

      // Use the Web Authentication API
      const options = challengeResult.challengeData as PublicKeyCredentialRequestOptions;

      // Convert base64url strings to ArrayBuffers for the browser API
      const publicKeyOptions: PublicKeyCredentialRequestOptions = {
        ...options,
        challenge: base64urlToBuffer(options.challenge as unknown as string),
        allowCredentials: (options.allowCredentials ?? []).map(
          (cred: PublicKeyCredentialDescriptor) => ({
            ...cred,
            id: base64urlToBuffer(cred.id as unknown as string),
          }),
        ),
      };

      const credential = (await navigator.credentials.get({
        publicKey: publicKeyOptions,
      })) as PublicKeyCredential | null;

      if (!credential) {
        setError('WebAuthn authentication was cancelled.');
        setWebauthnLoading(false);
        return;
      }

      const assertionResponse = credential.response as AuthenticatorAssertionResponse;

      const webauthnResponse = {
        id: credential.id,
        rawId: bufferToBase64url(credential.rawId),
        response: {
          authenticatorData: bufferToBase64url(assertionResponse.authenticatorData),
          clientDataJSON: bufferToBase64url(assertionResponse.clientDataJSON),
          signature: bufferToBase64url(assertionResponse.signature),
          userHandle: assertionResponse.userHandle
            ? bufferToBase64url(assertionResponse.userHandle)
            : undefined,
        },
        type: credential.type,
        clientExtensionResults: credential.getClientExtensionResults(),
        authenticatorAttachment: (credential as any).authenticatorAttachment,
      };

      const result = await client.mfaVerify({ mfaSessionToken, webauthnResponse });
      completeMfaLogin(result);
      navigate('/');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setError('Authentication was cancelled or timed out.');
      } else {
        setError(err instanceof Error ? err.message : 'WebAuthn verification failed.');
      }
    } finally {
      setWebauthnLoading(false);
    }
  }, [mfaSessionToken, completeMfaLogin, navigate]);

  // Auto-trigger WebAuthn when method is WEBAUTHN
  useEffect(() => {
    if (mfaPending && mfaMethod === 'WEBAUTHN' && mode === 'mfa') {
      handleWebauthn();
    }
  }, []); // intentionally run once on mount

  // Redirect if already authenticated
  if (isAuthenticated || isDemoMode) {
    navigate('/');
    return null;
  }

  // Redirect to login if no MFA pending
  if (!mfaPending) {
    navigate('/login');
    return null;
  }

  const handleTotpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = code.replace(/\s/g, '');
    if (trimmed.length !== 6 || !/^\d{6}$/.test(trimmed)) {
      setError('Please enter a valid 6-digit code.');
      return;
    }

    setLoading(true);
    try {
      const client = new ApiClient();
      const result = await client.mfaVerify({ mfaSessionToken, code: trimmed });
      completeMfaLogin(result);
      navigate('/');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Verification failed. Please check your code and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = recoveryCode.trim();
    if (!trimmed) {
      setError('Please enter a recovery code.');
      return;
    }

    setLoading(true);
    try {
      const client = new ApiClient();
      const result = await client.mfaRecovery({ mfaSessionToken, recoveryCode: trimmed });
      completeMfaLogin(result);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid recovery code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    clearMfaPending();
    navigate('/login');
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
          <CardTitle className="text-center">
            {mode === 'recovery' ? 'Recovery Code' : 'Two-Factor Authentication'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive mb-4">
              {error}
            </div>
          )}

          {mode === 'mfa' && mfaMethod === 'TOTP' && (
            <form onSubmit={handleTotpSubmit} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Enter the 6-digit code from your authenticator app.
              </p>
              <div>
                <label className="block text-sm font-medium mb-1">Verification Code</label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  autoFocus
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background text-center tracking-widest font-mono text-lg"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading} loading={loading}>
                Verify
              </Button>
            </form>
          )}

          {mode === 'mfa' && mfaMethod === 'WEBAUTHN' && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Use your security key or biometric to verify your identity.
              </p>
              <div className="flex items-center justify-center py-6">
                {webauthnLoading ? (
                  <div className="text-center space-y-2">
                    <div className="h-12 w-12 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
                    <p className="text-sm text-muted-foreground">Waiting for security key...</p>
                  </div>
                ) : (
                  <Button onClick={handleWebauthn} className="w-full">
                    Authenticate with Security Key
                  </Button>
                )}
              </div>
            </div>
          )}

          {mode === 'recovery' && (
            <form onSubmit={handleRecoverySubmit} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Enter one of your recovery codes. Each code can only be used once.
              </p>
              <div>
                <label className="block text-sm font-medium mb-1">Recovery Code</label>
                <input
                  type="text"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value)}
                  placeholder="Enter recovery code"
                  autoFocus
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background font-mono"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading} loading={loading}>
                Use Recovery Code
              </Button>
            </form>
          )}

          <div className="mt-4 pt-4 border-t space-y-2">
            {mode === 'mfa' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('recovery');
                  setError('');
                }}
                className="w-full text-center text-sm text-primary hover:underline"
              >
                Use a recovery code instead
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('mfa');
                  setError('');
                }}
                className="w-full text-center text-sm text-primary hover:underline"
              >
                Back to {mfaMethod === 'TOTP' ? 'authenticator code' : 'security key'}
              </button>
            )}
            <button
              type="button"
              onClick={handleCancel}
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground"
            >
              Cancel and return to login
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── WebAuthn helpers ────────────────────────────────────────────

function base64urlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(base64 + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

function bufferToBase64url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
