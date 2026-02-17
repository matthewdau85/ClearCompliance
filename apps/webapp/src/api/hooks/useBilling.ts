/**
 * React Query hooks for Billing API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery } from '@tanstack/react-query';
import type { ApiClient } from '../client';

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
