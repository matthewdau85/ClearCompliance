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
  describe('refreshSeededContent', () => {
    function createRefreshMockPrisma(overrides?: {
      missingCourseSlugs?: string[];
      missingLessonSlugs?: string[];
    }) {
      const courseUpdate = vi.fn().mockResolvedValue({});
      const courseCreate = vi.fn().mockImplementation((args: any) => ({
        id: `course_${args.data.slug}`,
        ...args.data,
      }));
      const lessonUpdate = vi.fn().mockResolvedValue({});
      const lessonCreate = vi.fn().mockImplementation((args: any) => ({
        id: `lesson_${args.data.slug}`,
        ...args.data,
      }));
      const prisma = {
        learnCourse: {
          findFirst: vi.fn().mockImplementation((args: any) => {
            const slug = args.where.slug as string;
            if (overrides?.missingCourseSlugs?.includes(slug)) return null;
            return Promise.resolve({ id: `course_${slug}`, slug });
          }),
          create: courseCreate,
          update: courseUpdate,
        },
        learnLesson: {
          findFirst: vi.fn().mockImplementation((args: any) => {
            const slug = args.where.slug as string;
            if (overrides?.missingLessonSlugs?.includes(slug)) return null;
            return Promise.resolve({ id: `lesson_${slug}`, courseId: args.where.courseId, slug });
          }),
          create: lessonCreate,
          update: lessonUpdate,
        },
      } as unknown as PrismaClient;
      return { prisma, courseUpdate, courseCreate, lessonUpdate, lessonCreate };
    }

    it('updates all seeded courses and lessons when everything already exists', async () => {
      const { prisma, courseUpdate, lessonUpdate } = createRefreshMockPrisma();
      const service = new ClearLearnService(prisma);

      const result = await service.refreshSeededContent();

      // Seed data holds 20 courses and 62 lessons
      expect(result).toEqual({
        coursesCreated: 0,
        coursesUpdated: 20,
        lessonsCreated: 0,
        lessonsUpdated: 62,
      });
      expect(courseUpdate).toHaveBeenCalledTimes(20);
      expect(lessonUpdate).toHaveBeenCalledTimes(62);
    });

    it('writes the corrected 2026-27 content into existing lessons', async () => {
      const { prisma, lessonUpdate } = createRefreshMockPrisma();
      const service = new ClearLearnService(prisma);

      await service.refreshSeededContent();

      const updateCalls = lessonUpdate.mock.calls.map((c) => c[0].data);
      const paygw = updateCalls.find((d: any) => d.content?.startsWith('# What is PAYGW?'));
      expect(paygw).toBeDefined();
      expect(paygw.content).toContain('**Tax-free threshold**: $18,200 per year (2025-26)');
      expect(paygw.content).not.toContain('(2024-25)');

      // The FBT lesson is identified by its quiz question (another lesson
      // also mentions fringe benefits tax in passing).
      const fbt = updateCalls.find((d: any) =>
        d.quizQuestions?.includes('What is the FBT rate for 2025-26?'),
      );
      expect(fbt).toBeDefined();
      expect(fbt.content).toContain('**FBT Rate**: 47% (2025-26)');

      const lct = updateCalls.find((d: any) => d.content?.startsWith('# Luxury Car Tax'));
      expect(lct).toBeDefined();
      expect(lct.content).toContain('Key Facts (2025-26)');

      // Stale FTL penalty figures are gone from every lesson:
      // $313/$1,565 was the pre-1-Jul-2025 unit, $330/$1,650 the
      // 2025-26 unit. The current unit is $364 from 1 Jul 2026
      // (small-entity max $1,820). See ftlPenalty.ts — the year
      // plugin's penaltyConfig is the source of truth for computed
      // penalties; these lessons quote it in prose.
      for (const data of updateCalls) {
        if (typeof data.content === 'string') {
          expect(data.content).not.toContain('$313');
          expect(data.content).not.toContain('$1,565');
          expect(data.content).not.toContain('$330');
          // NOTE: '$1,650' still appears in the Cost of Tax Debt lesson's
          // GIC worked example ($15,000 + $1,650 GIC) — that example's
          // figures are stale in a different way (correct 1-year GIC is
          // $1,830) and belong to the tax-debt PR3, not this change.
          // Guard only the FTL phrasings here:
          expect(data.content).not.toContain('($1,650 max for small entities)');
          expect(data.content).not.toContain('= $1,650 for small entities');
        }
      }
      const costOfDebt = updateCalls.find((d: any) => d.content?.startsWith('# The Cost of Tax Debt'));
      expect(costOfDebt.content).toContain('$364 per 28-day period');
      expect(costOfDebt.content).toContain('$1,820 max for small entities');
      const missedDeadline = updateCalls.find((d: any) =>
        d.content?.startsWith('# What Happens When You Miss a Deadline'),
      );
      expect(missedDeadline.content).toContain('$364 per 28-day period');
    });

    it('creates courses and lessons that do not exist yet', async () => {
      const { prisma } = createRefreshMockPrisma({
        missingCourseSlugs: ['wet-lct'],
      });
      const service = new ClearLearnService(prisma);

      const result = await service.refreshSeededContent();

      expect(result.coursesCreated).toBe(1);
      expect(result.coursesUpdated).toBe(19);
      // The missing course is created with all its lessons; the rest update
      expect(result.lessonsCreated).toBeGreaterThan(0);
      expect(result.lessonsUpdated).toBeLessThan(62);
      expect(result.lessonsCreated + result.lessonsUpdated).toBe(62);
    });

    it('creates a missing lesson inside an existing course', async () => {
      const { prisma, lessonCreate } = createRefreshMockPrisma({
        missingLessonSlugs: ['what-is-paygw'],
      });
      const service = new ClearLearnService(prisma);

      const result = await service.refreshSeededContent();

      expect(result.lessonsCreated).toBe(1);
      expect(result.lessonsUpdated).toBe(61);
      expect(lessonCreate).toHaveBeenCalledTimes(1);
    });
  });
});
