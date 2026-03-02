// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * MFA Setup Section
 *
 * Displayed within the Settings page. Allows users to enable/disable
 * TOTP-based MFA and view recovery codes after setup.
 */

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { useApiClient } from '@/api/hooks';
import { useAuth } from '@/contexts/AuthContext';

type SetupStep = 'idle' | 'qr' | 'verify' | 'done' | 'disable';

export function MfaSetupSection() {
  const client = useApiClient();
  const { isDemoMode } = useAuth();

  const [step, setStep] = useState<SetupStep>('idle');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaMethod, setMfaMethod] = useState<string | null>(null);
  const [disablePassword, setDisablePassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [copiedCodes, setCopiedCodes] = useState(false);

  // Fetch MFA status from /auth/me on mount
  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const me = await client.getMe();
        // The getMe response may include mfaEnabled on user object
        const userData = me.user as Record<string, unknown>;
        if ('mfaEnabled' in userData) {
          setMfaEnabled(!!userData.mfaEnabled);
          setMfaMethod((userData.mfaMethod as string) || null);
        }
      } catch {
        // Ignore - user may not have MFA fields exposed
      } finally {
        setStatusLoading(false);
      }
    };
    fetchStatus();
  }, [client]);

  const handleStartSetup = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await client.mfaTotpSetup();
      setQrCodeDataUrl(result.qrCodeDataUrl);
      setSecret(result.secret);
      setStep('qr');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start MFA setup.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = verifyCode.replace(/\s/g, '');
    if (trimmed.length !== 6 || !/^\d{6}$/.test(trimmed)) {
      setError('Please enter a valid 6-digit code from your authenticator app.');
      return;
    }

    setLoading(true);
    try {
      const result = await client.mfaTotpVerifySetup(trimmed);
      setRecoveryCodes(result.recoveryCodes);
      setMfaEnabled(true);
      setMfaMethod('TOTP');
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!disablePassword) {
      setError('Please enter your password to confirm.');
      return;
    }

    setLoading(true);
    try {
      await client.mfaDisable(disablePassword);
      setMfaEnabled(false);
      setMfaMethod(null);
      setStep('idle');
      setDisablePassword('');
      setQrCodeDataUrl('');
      setSecret('');
      setRecoveryCodes([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable MFA.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyRecoveryCodes = async () => {
    const text = recoveryCodes.join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCodes(true);
      setTimeout(() => setCopiedCodes(false), 2000);
    } catch {
      // Fallback: select text for manual copy
    }
  };

  const handleCancel = () => {
    setStep('idle');
    setError('');
    setVerifyCode('');
    setDisablePassword('');
    setQrCodeDataUrl('');
    setSecret('');
  };

  if (isDemoMode) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Two-Factor Authentication
            <Badge variant="secondary">Demo</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            MFA setup is not available in demo mode. Sign up for an account to enable two-factor
            authentication.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            Two-Factor Authentication
            {!statusLoading && (
              <Badge variant={mfaEnabled ? 'success' : 'secondary'}>
                {mfaEnabled ? 'Enabled' : 'Disabled'}
              </Badge>
            )}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* ─── Idle state ─── */}
        {step === 'idle' && (
          <>
            <p className="text-sm text-muted-foreground">
              {mfaEnabled
                ? `MFA is enabled using ${mfaMethod === 'WEBAUTHN' ? 'a security key' : 'an authenticator app'}. You will be prompted for a second factor each time you sign in.`
                : 'Add an extra layer of security to your account. When enabled, you will need to enter a code from your authenticator app in addition to your password.'}
            </p>
            {mfaEnabled ? (
              <div className="flex gap-2">
                <Button variant="destructive" size="sm" onClick={() => setStep('disable')}>
                  Disable MFA
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={handleStartSetup} disabled={loading} loading={loading}>
                Enable TOTP
              </Button>
            )}
          </>
        )}

        {/* ─── QR code step ─── */}
        {step === 'qr' && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password,
              etc.), then enter the 6-digit code to verify.
            </p>
            <div className="flex justify-center">
              <img
                src={qrCodeDataUrl}
                alt="TOTP QR Code"
                className="w-48 h-48 rounded-lg border bg-white p-2"
              />
            </div>
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground mb-1">Or enter this secret manually:</p>
              <code className="text-xs font-mono break-all select-all">{secret}</code>
            </div>
            <form onSubmit={handleVerifySetup} className="space-y-3">
              <div>
                <label htmlFor="mfa-verify-code" className="block text-sm font-medium mb-1">
                  Verification Code
                </label>
                <input
                  id="mfa-verify-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  autoFocus
                  className="w-full rounded-md border px-3 py-2 text-sm bg-background text-center tracking-widest font-mono text-lg"
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={loading} loading={loading}>
                  Verify and Enable
                </Button>
                <Button type="button" variant="outline" onClick={handleCancel}>
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        )}

        {/* ─── Recovery codes step ─── */}
        {step === 'done' && recoveryCodes.length > 0 && (
          <div className="space-y-4">
            <div className="rounded-md bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-4">
              <h4 className="text-sm font-semibold text-yellow-800 dark:text-yellow-200 mb-2">
                Save Your Recovery Codes
              </h4>
              <p className="text-xs text-yellow-700 dark:text-yellow-300 mb-3">
                These recovery codes can be used to access your account if you lose your
                authenticator device. Each code can only be used once. Store them in a safe place.
              </p>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {recoveryCodes.map((code, i) => (
                  <code
                    key={i}
                    className="text-xs font-mono bg-white dark:bg-gray-900 rounded px-2 py-1 text-center border"
                  >
                    {code}
                  </code>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={handleCopyRecoveryCodes}>
                {copiedCodes ? 'Copied!' : 'Copy All Codes'}
              </Button>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setStep('idle');
                setRecoveryCodes([]);
              }}
            >
              I have saved my recovery codes
            </Button>
          </div>
        )}

        {/* ─── Disable confirmation ─── */}
        {step === 'disable' && (
          <form onSubmit={handleDisable} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter your password to confirm disabling MFA. This will remove your authenticator and
              all recovery codes.
            </p>
            <div>
              <label htmlFor="mfa-disable-password" className="block text-sm font-medium mb-1">
                Current Password
              </label>
              <input
                id="mfa-disable-password"
                type="password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder="Enter your password"
                autoFocus
                className="w-full rounded-md border px-3 py-2 text-sm bg-background"
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" variant="destructive" disabled={loading} loading={loading}>
                Disable MFA
              </Button>
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
