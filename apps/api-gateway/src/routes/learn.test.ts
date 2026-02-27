import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { learnRoutes } from './learn.js';

const mockListCourses = vi.fn();
const mockGetCourse = vi.fn();
const mockGetLesson = vi.fn();
const mockGetProgress = vi.fn();
const mockUpdateLessonProgress = vi.fn();
const mockCheckAndIssueCertificate = vi.fn();
const mockListCertificates = vi.fn();
const mockSeedCourses = vi.fn();

vi.mock('../services/clearLearnService.js', () => ({
  ClearLearnService: vi.fn().mockImplementation(() => ({
    listCourses: mockListCourses,
    getCourse: mockGetCourse,
    getLesson: mockGetLesson,
    getProgress: mockGetProgress,
    updateLessonProgress: mockUpdateLessonProgress,
    checkAndIssueCertificate: mockCheckAndIssueCertificate,
    listCertificates: mockListCertificates,
    seedCourses: mockSeedCourses,
  })),
}));

vi.mock('../services/auditLogService.js', () => ({
  AuditLogService: vi.fn().mockImplementation(() => ({
    emitAuditEvent: vi.fn().mockResolvedValue(undefined),
  })),
}));

declare module 'fastify' {
  interface FastifyRequest {
    auth?: {
      organisationId: string;
      userId: string;
      role: string;
    };
  }
}

const ORG_ID = 'corg00000000000000001';
const USER_ID = 'cuser0000000000000001';

function createPrismaMock(learnEnabled = true) {
  return {
    organisation: {
      findUnique: vi.fn().mockResolvedValue({ learnModuleEnabled: learnEnabled }),
    },
  };
}

function createApp(
  prismaMock: ReturnType<typeof createPrismaMock>,
  role = 'ADMIN',
): FastifyInstance {
  const app = Fastify();
  app.decorate('prisma', prismaMock);
  app.addHook('preHandler', async (request) => {
    request.auth = {
      organisationId: ORG_ID,
      userId: USER_ID,
      role,
    };
  });
  app.register(learnRoutes);
  return app;
}

describe('Learn Routes', () => {
  let app: FastifyInstance;
  let prismaMock: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    vi.clearAllMocks();
    prismaMock = createPrismaMock();
    app = createApp(prismaMock);
    await app.ready();
  });

  // =========================================================================
  // GET /learn/courses
  // =========================================================================

  describe('GET /learn/courses', () => {
    it('returns list of courses', async () => {
      const courses = [
        { id: 'course-1', title: 'BAS Fundamentals', slug: 'bas-fundamentals' },
        { id: 'course-2', title: 'PAYGW Compliance', slug: 'paygw-compliance' },
      ];
      mockListCourses.mockResolvedValue(courses);

      const res = await app.inject({ method: 'GET', url: '/learn/courses' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.courses).toHaveLength(2);
    });

    it('filters by category', async () => {
      mockListCourses.mockResolvedValue([]);

      await app.inject({ method: 'GET', url: '/learn/courses?category=TAX' });
      expect(mockListCourses).toHaveBeenCalledWith('TAX');
    });

    it('returns 403 when learn module is disabled', async () => {
      const disabledMock = createPrismaMock(false);
      const disabledApp = createApp(disabledMock);
      await disabledApp.ready();

      const res = await disabledApp.inject({ method: 'GET', url: '/learn/courses' });
      expect(res.statusCode).toBe(403);
      expect(JSON.parse(res.body).message).toContain('ClearLearn module is disabled');
    });
  });

  // =========================================================================
  // GET /learn/courses/:slug
  // =========================================================================

  describe('GET /learn/courses/:slug', () => {
    it('returns course with lessons', async () => {
      const course = {
        id: 'course-1',
        title: 'BAS Fundamentals',
        slug: 'bas-fundamentals',
        lessons: [{ id: 'lesson-1', title: 'Introduction' }],
      };
      mockGetCourse.mockResolvedValue(course);

      const res = await app.inject({ method: 'GET', url: '/learn/courses/bas-fundamentals' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.course.slug).toBe('bas-fundamentals');
      expect(body.course.lessons).toHaveLength(1);
    });

    it('returns 403 when learn module is disabled', async () => {
      const disabledMock = createPrismaMock(false);
      const disabledApp = createApp(disabledMock);
      await disabledApp.ready();

      const res = await disabledApp.inject({
        method: 'GET',
        url: '/learn/courses/bas-fundamentals',
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // GET /learn/courses/:courseSlug/:lessonSlug
  // =========================================================================

  describe('GET /learn/courses/:courseSlug/:lessonSlug', () => {
    it('returns lesson content', async () => {
      const lesson = {
        id: 'lesson-1',
        title: 'Introduction',
        content: 'Welcome to BAS fundamentals.',
      };
      mockGetLesson.mockResolvedValue(lesson);

      const res = await app.inject({
        method: 'GET',
        url: '/learn/courses/bas-fundamentals/introduction',
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.title).toBe('Introduction');
    });
  });

  // =========================================================================
  // GET /learn/progress/:courseId
  // =========================================================================

  describe('GET /learn/progress/:courseId', () => {
    it('returns user progress on a course', async () => {
      const progress = {
        courseId: 'course-1',
        completedLessons: 3,
        totalLessons: 10,
        percentComplete: 30,
      };
      mockGetProgress.mockResolvedValue(progress);

      const res = await app.inject({ method: 'GET', url: '/learn/progress/course-1' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.progress.percentComplete).toBe(30);
    });
  });

  // =========================================================================
  // POST /learn/progress
  // =========================================================================

  describe('POST /learn/progress', () => {
    it('updates lesson progress to IN_PROGRESS', async () => {
      const progress = { courseId: 'course-1', lessonId: 'lesson-1', status: 'IN_PROGRESS' };
      mockUpdateLessonProgress.mockResolvedValue(progress);

      const res = await app.inject({
        method: 'POST',
        url: '/learn/progress',
        payload: {
          courseId: 'course-1',
          lessonId: 'lesson-1',
          status: 'IN_PROGRESS',
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.progress.status).toBe('IN_PROGRESS');
      expect(body.certificate).toBeNull();
    });

    it('updates lesson progress to COMPLETED and checks certificate', async () => {
      const progress = { courseId: 'course-1', lessonId: 'lesson-5', status: 'COMPLETED' };
      const certificate = { id: 'cert-1', courseId: 'course-1', issuedAt: '2026-01-15' };
      mockUpdateLessonProgress.mockResolvedValue(progress);
      mockCheckAndIssueCertificate.mockResolvedValue(certificate);

      const res = await app.inject({
        method: 'POST',
        url: '/learn/progress',
        payload: {
          courseId: 'course-1',
          lessonId: 'lesson-5',
          status: 'COMPLETED',
          quizScore: 85,
          timeSpentMinutes: 20,
        },
      });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.progress.status).toBe('COMPLETED');
      expect(body.certificate.id).toBe('cert-1');
    });

    it('returns null certificate when not yet earned', async () => {
      mockUpdateLessonProgress.mockResolvedValue({});
      mockCheckAndIssueCertificate.mockResolvedValue(null);

      const res = await app.inject({
        method: 'POST',
        url: '/learn/progress',
        payload: {
          courseId: 'course-1',
          lessonId: 'lesson-2',
          status: 'COMPLETED',
        },
      });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).certificate).toBeNull();
    });

    it('rejects invalid status', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/learn/progress',
        payload: {
          courseId: 'course-1',
          lessonId: 'lesson-1',
          status: 'INVALID',
        },
      });
      expect(res.statusCode).toBeGreaterThanOrEqual(400);
    });

    it('returns 403 when learn module is disabled', async () => {
      const disabledMock = createPrismaMock(false);
      const disabledApp = createApp(disabledMock);
      await disabledApp.ready();

      const res = await disabledApp.inject({
        method: 'POST',
        url: '/learn/progress',
        payload: {
          courseId: 'course-1',
          lessonId: 'lesson-1',
          status: 'IN_PROGRESS',
        },
      });
      expect(res.statusCode).toBe(403);
    });
  });

  // =========================================================================
  // GET /learn/certificates
  // =========================================================================

  describe('GET /learn/certificates', () => {
    it('returns user certificates', async () => {
      const certificates = [{ id: 'cert-1', courseId: 'course-1', issuedAt: '2026-01-15' }];
      mockListCertificates.mockResolvedValue(certificates);

      const res = await app.inject({ method: 'GET', url: '/learn/certificates' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).certificates).toHaveLength(1);
    });

    it('returns empty list when no certificates', async () => {
      mockListCertificates.mockResolvedValue([]);

      const res = await app.inject({ method: 'GET', url: '/learn/certificates' });
      expect(res.statusCode).toBe(200);
      expect(JSON.parse(res.body).certificates).toEqual([]);
    });
  });

  // =========================================================================
  // POST /learn/seed
  // =========================================================================

  describe('POST /learn/seed', () => {
    it('seeds compliance training courses (requires OWNER for ORG_SETTINGS_MANAGE)', async () => {
      mockSeedCourses.mockResolvedValue({ seeded: 5, total: 5 });
      const ownerApp = createApp(createPrismaMock(), 'OWNER');
      await ownerApp.ready();

      const res = await ownerApp.inject({ method: 'POST', url: '/learn/seed' });
      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.seeded).toBe(5);
    });
  });

  // =========================================================================
  // Auth requirements
  // =========================================================================

  describe('Auth requirements', () => {
    it('MEMBER can access courses (requires PERIOD_READ)', async () => {
      mockListCourses.mockResolvedValue([]);
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'GET', url: '/learn/courses' });
      expect(res.statusCode).toBe(200);
    });

    it('MEMBER cannot seed courses (requires ORG_SETTINGS_MANAGE)', async () => {
      const memberApp = createApp(createPrismaMock(), 'MEMBER');
      await memberApp.ready();

      const res = await memberApp.inject({ method: 'POST', url: '/learn/seed' });
      expect(res.statusCode).toBe(403);
    });
  });
});
