// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * React Query hooks for ClearLearn API
 *
 * @module @clearcompliance/webapp
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiClient } from '../client';

export function useCourses(client: ApiClient) {
  return useQuery({
    queryKey: ['learn', 'courses'],
    queryFn: () => client.listCourses(),
  });
}

export function useCourse(client: ApiClient, slug: string) {
  return useQuery({
    queryKey: ['learn', 'courses', slug],
    queryFn: () => client.getCourse(slug),
    enabled: !!slug,
  });
}

export function useLesson(client: ApiClient, courseSlug: string, lessonSlug: string) {
  return useQuery({
    queryKey: ['learn', 'lessons', courseSlug, lessonSlug],
    queryFn: () => client.getLesson(courseSlug, lessonSlug),
    enabled: !!courseSlug && !!lessonSlug,
  });
}

export function useCourseProgress(client: ApiClient, courseId: string) {
  return useQuery({
    queryKey: ['learn', 'progress', courseId],
    queryFn: () => client.getCourseProgress(courseId),
    enabled: !!courseId,
  });
}

export function useUpdateLessonProgress(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      courseId: string;
      lessonId: string;
      status: 'IN_PROGRESS' | 'COMPLETED';
      quizScore?: number;
      timeSpentMinutes?: number;
    }) => client.updateLessonProgress(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['learn', 'progress', variables.courseId] });
      queryClient.invalidateQueries({ queryKey: ['learn', 'certificates'] });
    },
  });
}

export function useCertificates(client: ApiClient) {
  return useQuery({
    queryKey: ['learn', 'certificates'],
    queryFn: () => client.listCertificates(),
  });
}

export function useSeedCourses(client: ApiClient) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.seedCourses(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learn'] });
    },
  });
}
