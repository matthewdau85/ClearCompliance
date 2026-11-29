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

      // Seed data holds 21 courses and 66 lessons (20 + Payday Super,
      // 62 + 3 Payday Super lessons + 1 'What Changes in 2026-27' lesson)
      expect(result).toEqual({
        coursesCreated: 0,
        coursesUpdated: 21,
        lessonsCreated: 0,
        lessonsUpdated: 66,
      });
      expect(courseUpdate).toHaveBeenCalledTimes(21);
      expect(lessonUpdate).toHaveBeenCalledTimes(66);
    });

    it('writes the corrected 2025-26 content into existing lessons', async () => {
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

      // Stale FTL penalty figures are gone from every lesson
      for (const data of updateCalls) {
        if (typeof data.content === 'string') {
          expect(data.content).not.toContain('$313');
          expect(data.content).not.toContain('$1,565');
        }
      }
      const costOfDebt = updateCalls.find((d: any) =>
        d.content?.startsWith('# The Cost of Tax Debt'),
      );
      expect(costOfDebt.content).toContain('$330 per 28-day period');
    });

    it('creates courses and lessons that do not exist yet', async () => {
      const { prisma } = createRefreshMockPrisma({
        missingCourseSlugs: ['wet-lct'],
      });
      const service = new ClearLearnService(prisma);

      const result = await service.refreshSeededContent();

      expect(result.coursesCreated).toBe(1);
      expect(result.coursesUpdated).toBe(20);
      // The missing course is created with all its lessons; the rest update
      expect(result.lessonsCreated).toBeGreaterThan(0);
      expect(result.lessonsUpdated).toBeLessThan(66);
      expect(result.lessonsCreated + result.lessonsUpdated).toBe(66);
    });

    it('creates a missing lesson inside an existing course', async () => {
      const { prisma, lessonCreate } = createRefreshMockPrisma({
        missingLessonSlugs: ['what-is-paygw'],
      });
      const service = new ClearLearnService(prisma);

      const result = await service.refreshSeededContent();

      expect(result.lessonsCreated).toBe(1);
      expect(result.lessonsUpdated).toBe(65);
      expect(lessonCreate).toHaveBeenCalledTimes(1);
    });
  });
});

describe('quiz score integrity (no 100 for unassessed lessons)', () => {
  const quizLesson = {
    ...mockLesson,
    quizQuestions: JSON.stringify([
      { question: 'Q?', options: ['a', 'b'], correctIndex: 0, explanation: 'e' },
    ]),
  };

  it('stores null when the lesson has no quiz, even if the client sends 100', async () => {
    const prisma = createMockPrisma();
    const service = new ClearLearnService(prisma);
    // Default mock lesson has quizQuestions: null (no quiz).
    const result = await service.updateLessonProgress(
      'user_001',
      'org_001',
      'course_001',
      'lesson_001',
      'COMPLETED',
      100,
      10,
    );
    expect(result.quizScore).toBeNull();
  });

  it('keeps the score when the lesson has a quiz', async () => {
    const prisma = createMockPrisma();
    (prisma.learnLesson as any).findFirst = vi.fn().mockResolvedValue(quizLesson);
    const service = new ClearLearnService(prisma);
    const result = await service.updateLessonProgress(
      'user_001',
      'org_001',
      'course_001',
      'lesson_001',
      'COMPLETED',
      80,
      10,
    );
    expect(result.quizScore).toBe(80);
  });

  it('issues a certificate with a null average when no lesson was assessed', async () => {
    const prisma = createMockPrisma();
    (prisma.learnProgress as any).findMany = vi
      .fn()
      .mockResolvedValue([{ ...mockProgress, quizScore: null }]);
    const service = new ClearLearnService(prisma);
    const cert = await service.checkAndIssueCertificate('user_001', 'org_001', 'course_001');
    expect(cert).toBeDefined();
    expect(cert!.averageQuizScore).toBeNull();
  });

  it('averages only the scored lessons', async () => {
    const prisma = createMockPrisma();
    (prisma.learnLesson as any).findMany = vi
      .fn()
      .mockResolvedValue([mockLesson, { ...mockLesson, id: 'lesson_002' }]);
    (prisma.learnProgress as any).findMany = vi.fn().mockResolvedValue([
      { ...mockProgress, lessonId: 'lesson_001', quizScore: 80 },
      { ...mockProgress, id: 'progress_002', lessonId: 'lesson_002', quizScore: null },
    ]);
    const service = new ClearLearnService(prisma);
    const cert = await service.checkAndIssueCertificate('user_001', 'org_001', 'course_001');
    expect(cert!.averageQuizScore).toBe(80);
  });
});

describe('listCertificates with course title', () => {
  it('attaches the course title instead of leaving the raw course id', async () => {
    const prisma = createMockPrisma();
    const cert = {
      id: 'cert_001',
      userId: 'user_001',
      organisationId: 'org_001',
      courseId: 'course_001',
      certificateNumber: 'CC-CERT-2026-00001',
      averageQuizScore: 90,
      totalTimeMinutes: 45,
      issuedAt: new Date(),
      expiresAt: null,
    };
    (prisma.learnCertificate as any).findMany = vi.fn().mockResolvedValue([cert]);
    const service = new ClearLearnService(prisma);
    const result = await service.listCertificates('user_001', 'org_001');
    expect(result).toHaveLength(1);
    expect((result[0] as any).courseTitle).toBe('PAYGW Fundamentals');
  });

  it('returns [] without querying courses when there are no certificates', async () => {
    const prisma = createMockPrisma();
    const courseFindMany = vi.fn().mockResolvedValue([mockCourse]);
    (prisma.learnCourse as any).findMany = courseFindMany;
    const service = new ClearLearnService(prisma);
    expect(await service.listCertificates('user_001', 'org_001')).toEqual([]);
    expect(courseFindMany).not.toHaveBeenCalled();
  });
});

describe('verifyCertificate / getCertificateForDownload', () => {
  const certRow = {
    id: 'cert_001',
    userId: 'user_001',
    organisationId: 'org_001',
    courseId: 'course_001',
    certificateNumber: 'CC-CERT-2026-00001',
    averageQuizScore: null,
    totalTimeMinutes: 20,
    issuedAt: new Date('2026-11-29T00:00:00.000Z'),
    expiresAt: new Date('2027-11-29T00:00:00.000Z'),
  };

  it('verifies a valid certificate with its course title and no user data', async () => {
    const prisma = createMockPrisma();
    (prisma.learnCertificate as any).findFirst = vi.fn().mockResolvedValue(certRow);
    const service = new ClearLearnService(prisma);
    const result = await service.verifyCertificate('CC-CERT-2026-00001');
    expect(result).toBeDefined();
    expect(result!.status).toBe('VALID');
    expect(result!.courseTitle).toBe('PAYGW Fundamentals');
    expect(result as any).not.toHaveProperty('userId');
    expect(result as any).not.toHaveProperty('organisationId');
  });

  it('reports EXPIRED when the expiry date has passed', async () => {
    const prisma = createMockPrisma();
    (prisma.learnCertificate as any).findFirst = vi
      .fn()
      .mockResolvedValue({ ...certRow, expiresAt: new Date('2020-01-01T00:00:00.000Z') });
    const service = new ClearLearnService(prisma);
    const result = await service.verifyCertificate('CC-CERT-2026-00001');
    expect(result!.status).toBe('EXPIRED');
  });

  it('returns null for an unknown certificate number', async () => {
    const prisma = createMockPrisma();
    (prisma.learnCertificate as any).findFirst = vi.fn().mockResolvedValue(null);
    const service = new ClearLearnService(prisma);
    expect(await service.verifyCertificate('CC-CERT-1999-99999')).toBeNull();
  });

  it('refuses a download for a certificate owned by another user', async () => {
    const prisma = createMockPrisma();
    (prisma.learnCertificate as any).findFirst = vi.fn().mockResolvedValue(null);
    const service = new ClearLearnService(prisma);
    expect(await service.getCertificateForDownload('user_999', 'cert_001')).toBeNull();
  });

  it('returns the certificate with its course title for the owner', async () => {
    const prisma = createMockPrisma();
    (prisma.learnCertificate as any).findFirst = vi.fn().mockResolvedValue(certRow);
    const service = new ClearLearnService(prisma);
    const result = await service.getCertificateForDownload('user_001', 'cert_001');
    expect(result).toBeDefined();
    expect((result as any).courseTitle).toBe('PAYGW Fundamentals');
  });
});
describe('seed catalogue counts and review metadata', () => {
  function refreshAll() {
    const courseUpdate = vi.fn().mockResolvedValue({});
    const lessonUpdate = vi.fn().mockResolvedValue({});
    const prisma = {
      learnCourse: {
        findFirst: vi
          .fn()
          .mockImplementation((args: any) =>
            Promise.resolve({ id: `course_${args.where.slug}`, slug: args.where.slug }),
          ),
        create: vi.fn().mockImplementation((args: any) => ({
          id: `course_${args.data.slug}`,
          ...args.data,
        })),
        update: courseUpdate,
      },
      learnLesson: {
        findFirst: vi.fn().mockImplementation((args: any) =>
          Promise.resolve({
            id: `lesson_${args.where.slug}`,
            courseId: args.where.courseId,
            slug: args.where.slug,
          }),
        ),
        create: vi.fn().mockImplementation((args: any) => ({
          id: `lesson_${args.data.slug}`,
          ...args.data,
        })),
        update: lessonUpdate,
      },
    } as unknown as PrismaClient;
    return { prisma, courseUpdate, lessonUpdate };
  }

  it('seeds 21 courses and 66 lessons', async () => {
    const { prisma } = refreshAll();
    const service = new ClearLearnService(prisma);
    const result = await service.refreshSeededContent();
    expect(result.coursesUpdated).toBe(21);
    expect(result.lessonsUpdated).toBe(66);
  });

  it('writes reviewedAt and appliesToTaxYear for every course', async () => {
    const { prisma, courseUpdate } = refreshAll();
    const service = new ClearLearnService(prisma);
    await service.refreshSeededContent();
    const updates = courseUpdate.mock.calls.map((c) => c[0].data);
    expect(updates).toHaveLength(21);
    for (const data of updates) {
      expect(data.reviewedAt).toBeInstanceOf(Date);
      expect(typeof data.appliesToTaxYear).toBe('string');
    }
    const payday = updates.find((d: any) => d.title?.includes('Payday Super'));
    expect(payday).toBeDefined();
    expect(payday.appliesToTaxYear).toBe('2026-27');
    const paygw = updates.find((d: any) => d.title === 'PAYGW Fundamentals');
    expect(paygw.appliesToTaxYear).toBe('2025-26');
  });

  it('teaches Payday Super from 1 July 2026', async () => {
    const { prisma, lessonUpdate } = refreshAll();
    const service = new ClearLearnService(prisma);
    await service.refreshSeededContent();
    const contents = lessonUpdate.mock.calls.map((c) => c[0].data.content as string);
    const payday = contents.find((c) => c.startsWith('# Payday Super — What Changes'));
    expect(payday).toBeDefined();
    expect(payday).toContain('7 business days');
    expect(payday).toContain('Qualifying Earnings');
    expect(payday).toContain('12%');
    expect(payday).toContain('Small Business Superannuation Clearing House');
    const deadlines = contents.find((c) => c.startsWith('# Super Guarantee Deadlines'));
    expect(deadlines).toContain('Payday Super');
  });

  it('teaches the 2026-27 changes with verified figures', async () => {
    const { prisma, lessonUpdate } = refreshAll();
    const service = new ClearLearnService(prisma);
    await service.refreshSeededContent();
    const contents = lessonUpdate.mock.calls.map((c) => c[0].data.content as string);
    const changes = contents.find((c) => c.startsWith('# What Changes in 2026-27'));
    expect(changes).toBeDefined();
    expect(changes).toContain('15%');
    expect(changes).toContain('$32,500');
    expect(changes).toContain('$130,000');
    expect(changes).toContain('$91,661');
    expect(changes).toContain('$80,809');
    expect(changes).toContain('12%');
  });
});
