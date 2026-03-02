// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for Team Management API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

/**
 * Hook to list team members
 */
export function useTeamMembers(client: ApiClient) {
  return useQuery({
    queryKey: ['team', 'members'],
    queryFn: () => client.getTeamMembers(),
  });
}

/**
 * Hook to invite a team member
 */
export function useInviteTeamMember(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      email: string;
      name: string;
      role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
    }) => client.inviteTeamMember(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'members'] });
    },
  });
}

/**
 * Hook to update a team member's role
 */
export function useUpdateTeamMemberRole(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      role,
    }: {
      userId: string;
      role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
    }) => client.updateTeamMemberRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'members'] });
    },
  });
}

/**
 * Hook to update a team member (name, role, etc.)
 */
export function useUpdateTeamMember(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: string;
      data: {
        name?: string;
        role?: 'OWNER' | 'ADMIN' | 'MEMBER' | 'AGENT' | 'REGULATOR_READONLY';
        isActive?: boolean;
        mfaRequired?: boolean;
      };
    }) => client.updateTeamMember(userId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'members'] });
    },
  });
}

/**
 * Hook to remove a team member
 */
export function useRemoveTeamMember(client: ApiClient) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => client.removeTeamMember(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['team', 'members'] });
    },
  });
}
