// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Auth API Hooks
 *
 * React Query hooks for authentication endpoints.
 */

import { useMutation } from '@tanstack/react-query';
import type { ApiClient, AuthResponse } from '../client';

export function useLogin(client: ApiClient) {
  return useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      client.login(data.email, data.password),
  });
}

export function useSignup(client: ApiClient) {
  return useMutation({
    mutationFn: (data: { orgName: string; email: string; password: string }) =>
      client.signup(data.orgName, data.email, data.password),
  });
}

export function useLogout(client: ApiClient) {
  return useMutation({
    mutationFn: (refreshToken: string) => client.logout(refreshToken),
  });
}

export type { AuthResponse };
