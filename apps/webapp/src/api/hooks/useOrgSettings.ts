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
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: ['orgSettings'] });
      const previous = queryClient.getQueryData<{ settings: OrgSettings }>(['orgSettings']);

      if (previous?.settings) {
        queryClient.setQueryData(['orgSettings'], {
          settings: {
            ...previous.settings,
            ...patch,
          },
        });
      }

      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['orgSettings'], context.previous);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['orgSettings'], data);
      queryClient.invalidateQueries({ queryKey: ['orgSettings'] });
      queryClient.invalidateQueries({ queryKey: ['activeTaxSpecs'] });
    },
  });
}
