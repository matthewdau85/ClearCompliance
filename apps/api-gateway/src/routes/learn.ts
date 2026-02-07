/**
 * ClearLearn Routes
 *
 * Education module endpoints for compliance training.
 *
 * GET  /learn/courses              — List courses
 * GET  /learn/courses/:slug        — Get course detail
 * GET  /learn/courses/:slug/:lesson — Get lesson
 * GET  /learn/progress/:courseId   — Get user progress
 * POST /learn/progress             — Update lesson progress
 * GET  /learn/certificates         — List user certificates
 * POST /learn/seed                 — Seed course content (admin)
 */

import type { FastifyInstance } from 'fastify';
import { requireRole } from '../middleware/auth.js';
import { Action } from '@clearcompliance/shared';
import { ClearLearnService } from '../services/clearLearnService.js';
import { AuditLogService } from '../services/auditLogService.js';
import { z } from 'zod';

const UpdateProgressSchema = z.object({
  courseId: z.string().min(1),
  lessonId: z.string().min(1),
  status: z.enum(['IN_PROGRESS', 'COMPLETED']),
  quizScore: z.number().int().min(0).max(100).optional(),
  timeSpentMinutes: z.number().int().min(0).optional(),
});

export async function learnRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/learn/courses',
    {
      schema: {
        tags: ['learn'],
        summary: 'List compliance training courses',
        querystring: {
          type: 'object',
          properties: { category: { type: 'string' } },
        },
      },
    },
    async (request) => {
      requireRole(request, Action.PERIOD_READ); // Any authenticated user
      const { category } = request.query as { category?: string };
      const service = new ClearLearnService(fastify.prisma);
      const courses = await service.listCourses(category);
      return { courses };
    },
  );

  fastify.get(
    '/learn/courses/:slug',
    {
      schema: {
        tags: ['learn'],
        summary: 'Get course with lessons',
        params: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'] },
      },
    },
    async (request) => {
      requireRole(request, Action.PERIOD_READ);
      const { slug } = request.params as { slug: string };
      const service = new ClearLearnService(fastify.prisma);
      const course = await service.getCourse(slug);
      return { course };
    },
  );

  fastify.get(
    '/learn/courses/:courseSlug/:lessonSlug',
    {
      schema: {
        tags: ['learn'],
        summary: 'Get lesson content',
        params: {
          type: 'object',
          properties: { courseSlug: { type: 'string' }, lessonSlug: { type: 'string' } },
          required: ['courseSlug', 'lessonSlug'],
        },
      },
    },
    async (request) => {
      requireRole(request, Action.PERIOD_READ);
      const { courseSlug, lessonSlug } = request.params as {
        courseSlug: string;
        lessonSlug: string;
      };
      const service = new ClearLearnService(fastify.prisma);
      const result = await service.getLesson(courseSlug, lessonSlug);
      return result;
    },
  );

  fastify.get(
    '/learn/progress/:courseId',
    {
      schema: {
        tags: ['learn'],
        summary: 'Get user progress on a course',
        params: {
          type: 'object',
          properties: { courseId: { type: 'string' } },
          required: ['courseId'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const { courseId } = request.params as { courseId: string };
      const service = new ClearLearnService(fastify.prisma);
      const progress = await service.getProgress(auth.userId, auth.organisationId, courseId);
      return { progress };
    },
  );

  fastify.post(
    '/learn/progress',
    {
      schema: {
        tags: ['learn'],
        summary: 'Update lesson progress',
        body: {
          type: 'object',
          properties: {
            courseId: { type: 'string' },
            lessonId: { type: 'string' },
            status: { type: 'string', enum: ['IN_PROGRESS', 'COMPLETED'] },
            quizScore: { type: 'number' },
            timeSpentMinutes: { type: 'number' },
          },
          required: ['courseId', 'lessonId', 'status'],
        },
      },
    },
    async (request) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const body = UpdateProgressSchema.parse(request.body);
      const service = new ClearLearnService(fastify.prisma);

      const progress = await service.updateLessonProgress(
        auth.userId,
        auth.organisationId,
        body.courseId,
        body.lessonId,
        body.status,
        body.quizScore,
        body.timeSpentMinutes,
      );

      // Auto-check for certificate on completion
      let certificate = null;
      if (body.status === 'COMPLETED') {
        certificate = await service.checkAndIssueCertificate(
          auth.userId,
          auth.organisationId,
          body.courseId,
        );
      }

      return { progress, certificate };
    },
  );

  fastify.get(
    '/learn/certificates',
    {
      schema: { tags: ['learn'], summary: 'List user certificates' },
    },
    async (request) => {
      const auth = requireRole(request, Action.PERIOD_READ);
      const service = new ClearLearnService(fastify.prisma);
      const certificates = await service.listCertificates(auth.userId, auth.organisationId);
      return { certificates };
    },
  );

  fastify.post(
    '/learn/seed',
    {
      schema: { tags: ['learn'], summary: 'Seed compliance training courses (admin)' },
    },
    async (request) => {
      const auth = requireRole(request, Action.ORG_SETTINGS_MANAGE);
      const service = new ClearLearnService(fastify.prisma);
      const result = await service.seedCourses();

      const auditService = new AuditLogService(fastify.prisma);
      await auditService.emitAuditEvent({
        organisationId: auth.organisationId,
        entityType: 'LearnCourse',
        entityId: 'seed',
        action: 'CREATE',
        actorUserId: auth.userId,
        requestId: request.id,
        metadata: { seeded: result },
      });

      return result;
    },
  );
}
