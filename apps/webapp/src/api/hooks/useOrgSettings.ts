/**
 * Organisation Settings Hooks
 *
 * React Query hooks for org settings endpoints.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient, OrgSettings } from '../client';

export function useOrgSettings(client: ApiClient) {
  return useQuery({
    queryKey: ['orgSettings'],
    queryFn: () => client.getOrgSettings(),
  });
}

export function useUpdateOrgSettings(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      data: Partial<
        Pick<
          OrgSettings,
          | 'learnModuleEnabled'
          | 'wizardCompletedAt'
          | 'payToEnabled'
          | 'trustAccountBSB'
          | 'trustAccountNumber'
          | 'trustAccountName'
          | 'activeTaxSpecIds'
          | 'autoSweepEnabled'
          | 'sweepFrequency'
          | 'enabledTaxTypes'
          | 'autoIngestEnabled'
        >
      >,
    ) => client.updateOrgSettings(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orgSettings'] });
      queryClient.invalidateQueries({ queryKey: ['activeTaxSpecs'] });
    },
  });
}
