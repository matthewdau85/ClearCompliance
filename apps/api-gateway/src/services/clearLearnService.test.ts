// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearLearn Service Tests
 */

import { describe, it, expect, vi } from 'vitest';
import { ClearLearnService } from './clearLearnService.js';
import type { PrismaClient } from '@prisma/client';

const mockCourse = {
  id: 'course_001',
  slug: 'paygw-fundamentals',
  title: 'PAYGW Fundamentals',
  description: 'Learn PAYGW',
  category: 'PAYGW',
  difficultyLevel: 'BEGINNER',
  estimatedMinutes: 45,
  isPublished: true,
  sortOrder: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockLesson = {
  id: 'lesson_001',
  courseId: 'course_001',
  slug: 'what-is-paygw',
  title: 'What is PAYGW?',
  content: '# What is PAYGW?',
  sortOrder: 1,
  estimatedMinutes: 10,
  quizQuestions: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockProgress = {
  id: 'progress_001',
  userId: 'user_001',
  organisationId: 'org_001',
  courseId: 'course_001',
  lessonId: 'lesson_001',
  status: 'COMPLETED',
  quizScore: 100,
  completedAt: new Date(),
  timeSpentMinutes: 15,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function createMockPrisma(overrides?: Record<string, unknown>): PrismaClient {
  return {
    learnCourse: {
      findMany: vi.fn().mockResolvedValue([mockCourse]),
      findFirst:
        (overrides as any)?.learnCourse?.findFirst ?? vi.fn().mockResolvedValue(mockCourse),
      create: vi.fn().mockImplementation((args) => ({ id: 'course_new', ...args.data })),
    },
    learnLesson: {
      findMany: vi.fn().mockResolvedValue([mockLesson]),
      findFirst: vi.fn().mockResolvedValue(mockLesson),
    },
    learnProgress: {
      findMany: vi.fn().mockResolvedValue([mockProgress]),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation((args) => ({ id: 'progress_new', ...args.data })),
      update: vi.fn().mockImplementation((args) => ({ id: args.where.id, ...args.data })),
    },
    learnCertificate: {
      findFirst: vi.fn().mockResolvedValue(null),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockImplementation((args) => ({ id: 'cert_001', ...args.data })),
      count: vi.fn().mockResolvedValue(0),
    },
  } as unknown as PrismaClient;
}

describe('ClearLearnService', () => {
  describe('listCourses', () => {
    it('should return published courses', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const courses = await service.listCourses();
      expect(courses).toHaveLength(1);
      expect(courses[0].slug).toBe('paygw-fundamentals');
    });

    it('should filter by category', async () => {
      const findManyMock = vi.fn().mockResolvedValue([mockCourse]);
      const prisma = createMockPrisma();
      (prisma.learnCourse as any).findMany = findManyMock;
      const service = new ClearLearnService(prisma);
      await service.listCourses('PAYGW');
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'PAYGW' }),
        }),
      );
    });
  });

  describe('getCourse', () => {
    it('should return course with lessons', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const course = await service.getCourse('paygw-fundamentals');
      expect(course.slug).toBe('paygw-fundamentals');
    });

    it('should throw for non-existent course', async () => {
      const prisma = createMockPrisma({
        learnCourse: { findFirst: vi.fn().mockResolvedValue(null) },
      });
      const service = new ClearLearnService(prisma);
      await expect(service.getCourse('nonexistent')).rejects.toThrow('Course not found');
    });
  });

  describe('getLesson', () => {
    it('should return course and lesson', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const result = await service.getLesson('paygw-fundamentals', 'what-is-paygw');
      expect(result.course.slug).toBe('paygw-fundamentals');
      expect(result.lesson.slug).toBe('what-is-paygw');
    });
  });

  describe('getProgress', () => {
    it('should return progress summary', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const progress = await service.getProgress('user_001', 'org_001', 'course_001');
      expect(progress.courseId).toBe('course_001');
      expect(progress.totalLessons).toBe(1);
      expect(progress.completedLessons).toBe(1);
      expect(progress.percentComplete).toBe(100);
    });
  });

  describe('updateLessonProgress', () => {
    it('should create new progress entry', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const result = await service.updateLessonProgress(
        'user_001',
        'org_001',
        'course_001',
        'lesson_001',
        'COMPLETED',
        90,
        10,
      );
      expect(result).toBeDefined();
    });

    it('should update existing progress', async () => {
      const prisma = createMockPrisma();
      (prisma.learnProgress as any).findFirst = vi.fn().mockResolvedValue(mockProgress);
      const service = new ClearLearnService(prisma);
      const result = await service.updateLessonProgress(
        'user_001',
        'org_001',
        'course_001',
        'lesson_001',
        'COMPLETED',
        95,
      );
      expect(result).toBeDefined();
    });
  });

  describe('checkAndIssueCertificate', () => {
    it('should issue certificate when all lessons complete', async () => {
      const prisma = createMockPrisma();
      const service = new ClearLearnService(prisma);
      const cert = await service.checkAndIssueCertificate('user_001', 'org_001', 'course_001');
      expect(cert).toBeDefined();
      expect(cert!.certificateNumber).toContain('CC-CERT');
    });

    it('should return null when not all lessons complete', async () => {
      const prisma = createMockPrisma();
      (prisma.learnProgress as any).findMany = vi.fn().mockResolvedValue([]); // No completions
      const service = new ClearLearnService(prisma);
      const cert = await service.checkAndIssueCertificate('user_001', 'org_001', 'course_001');
      expect(cert).toBeNull();
    });

    it('should return existing certificate if already issued', async () => {
      const existingCert = { id: 'cert_existing', certificateNumber: 'CC-CERT-2026-00001' };
      const prisma = createMockPrisma();
      (prisma.learnCertificate as any).findFirst = vi.fn().mockResolvedValue(existingCert);
      const service = new ClearLearnService(prisma);
      const cert = await service.checkAndIssueCertificate('user_001', 'org_001', 'course_001');
      expect(cert!.id).toBe('cert_existing');
    });
  });
});
