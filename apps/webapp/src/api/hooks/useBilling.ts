// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Billing API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useBillingPlans(client: ApiClient) {
  return useQuery({
    queryKey: ['billing', 'plans'],
    queryFn: () => client.getBillingPlans(),
  });
}

export function useSubscription(client: ApiClient) {
  return useQuery({
    queryKey: ['billing', 'subscription'],
    queryFn: () => client.getSubscription(),
  });
}

export function useBillingInvoices(client: ApiClient) {
  return useQuery({
    queryKey: ['billing', 'invoices'],
    queryFn: () => client.getBillingInvoices(),
  });
}

export function useCreateSubscription(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { planSlug: string; billingCycle?: 'MONTHLY' | 'ANNUAL' }) =>
      client.createSubscription(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useUpdateSubscription(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { planSlug?: string; billingCycle?: 'MONTHLY' | 'ANNUAL' }) =>
      client.updateSubscription(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useCancelSubscription(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.cancelSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useReactivateSubscription(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.reactivateSubscription(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing'] });
    },
  });
}

export function useSeedBillingPlans(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.seedBillingPlans(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['billing', 'plans'] });
    },
  });
}
