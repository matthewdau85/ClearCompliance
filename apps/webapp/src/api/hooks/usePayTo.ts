// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * PayTo Agreement & Payment Hooks
 *
 * React Query hooks for PayTo endpoints.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function usePayToAgreements(client: ApiClient) {
  return useQuery({
    queryKey: ['paytoAgreements'],
    queryFn: () => client.listPayToAgreements(),
  });
}

export function useCreatePayToAgreement(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      provider: string;
      debtorName: string;
      debtorBSB: string;
      debtorAccountNumber: string;
      maxAmountCents: number;
      frequency?: string;
    }) => client.createPayToAgreement(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paytoAgreements'] });
    },
  });
}

export function useUpdatePayToAgreement(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { status: string } }) =>
      client.updatePayToAgreement(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paytoAgreements'] });
    },
  });
}

export function useSubmitPayToPayment(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      agreementId,
      data,
    }: {
      agreementId: string;
      data: { basReturnId: string; amountCents: number };
    }) => client.submitPayToPayment(agreementId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['paytoPayments'] });
      queryClient.invalidateQueries({ queryKey: ['paytoAgreements'] });
      queryClient.invalidateQueries({ queryKey: ['ledger'] });
      queryClient.invalidateQueries({ queryKey: ['taxBalances'] });
      queryClient.invalidateQueries({ queryKey: ['bas'] });
      queryClient.invalidateQueries({ queryKey: ['obligations'] });
    },
  });
}

export function usePayToPayments(client: ApiClient) {
  return useQuery({
    queryKey: ['paytoPayments'],
    queryFn: () => client.listPayToPayments(),
  });
}
