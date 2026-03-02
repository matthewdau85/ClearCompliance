// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * API Error Boundary Component
 *
 * Catches API and render errors, displaying contextual messages
 * based on error type (network, 401, 403, 500, etc.).
 *
 * @module @clearcompliance/webapp
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, WifiOff, ShieldOff, Lock, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

interface ApiError extends Error {
  status?: number;
}

function isNetworkError(error: Error): boolean {
  const msg = error.message.toLowerCase();
  return (
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('net::') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound')
  );
}

function getStatusCode(error: Error): number | null {
  const apiErr = error as ApiError;
  if (apiErr.status) return apiErr.status;

  // Try to extract status code from message (e.g. "Request failed with status 401")
  const match = error.message.match(/\b(4\d{2}|5\d{2})\b/);
  return match ? parseInt(match[1], 10) : null;
}

export class ApiErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ApiErrorBoundary caught an error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  renderNetworkError() {
    return (
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <WifiOff className="h-5 w-5" aria-hidden="true" />
            Connection lost
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Connection lost &mdash; check your internet and try again.
          </p>
          <Button onClick={this.handleRetry}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  renderUnauthorizedError() {
    return (
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <Lock className="h-5 w-5" aria-hidden="true" />
            Session expired
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">Session expired &mdash; please log in again.</p>
          <Button
            onClick={() => {
              window.location.href = '/login';
            }}
          >
            Log In
          </Button>
        </CardContent>
      </Card>
    );
  }

  renderForbiddenError() {
    return (
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <ShieldOff className="h-5 w-5" aria-hidden="true" />
            Access denied
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">You don't have access to this page.</p>
          <Button
            onClick={() => {
              window.location.href = '/';
            }}
          >
            Go to Dashboard
          </Button>
        </CardContent>
      </Card>
    );
  }

  renderGenericError() {
    return (
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            Something went wrong
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            An unexpected error occurred. Please try again or contact support if the problem
            persists.
          </p>
          {this.state.error && (
            <pre className="p-3 bg-muted rounded-lg text-xs overflow-x-auto">
              {this.state.error.message}
            </pre>
          )}
          <div className="flex gap-2">
            <Button onClick={this.handleRetry}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                window.location.href = '/';
              }}
            >
              Go to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  renderErrorContent() {
    const { error } = this.state;
    if (!error) return this.renderGenericError();

    if (isNetworkError(error)) return this.renderNetworkError();

    const status = getStatusCode(error);
    if (status === 401) return this.renderUnauthorizedError();
    if (status === 403) return this.renderForbiddenError();

    return this.renderGenericError();
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          className="min-h-[400px] flex items-center justify-center p-8"
          role="alert"
          aria-live="assertive"
        >
          {this.renderErrorContent()}
        </div>
      );
    }

    return this.props.children;
  }
}
