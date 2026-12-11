// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearLearn Education Page
 *
 * Compliance training courses with progress tracking and certificates.
 *
 * @module @clearcompliance/webapp
 */

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import {
  useCourses,
  useCourse,
  useCourseProgress,
  useUpdateLessonProgress,
  useCertificates,
  useSeedCourses,
  useApiClient,
} from '@/api/hooks';
import { useToast, HelpPanel, DetailPanel, DetailRow } from '@/components/shared';
import { QuizPanel } from '@/components/learn/QuizPanel';
import { LessonMarkdown } from '@/components/learn/LessonMarkdown';
import { useAuth } from '@/contexts/AuthContext';
import type { LearnLesson, LearnCourse } from '@/api/client';

const difficultyColors: Record<string, 'default' | 'success' | 'warning' | 'destructive'> = {
  BEGINNER: 'success',
  INTERMEDIATE: 'warning',
  ADVANCED: 'destructive',
};

export function LearnPage() {
  const client = useApiClient();
  // POST /learn/seed requires ORG_SETTINGS_MANAGE, which is OWNER-only
  // (see packages/shared/src/rbac/capabilities.ts). Showing the button
  // to anyone else only buys them a 403 toast, so hide it. The server
  // still enforces the role — this gate is presentation only.
  const { user } = useAuth();
  const canSeed = user.role === 'OWNER';
  const { success: showSuccess, error: showError } = useToast();
  const [selectedCourse, setSelectedCourse] = useState<string>('');
  const [selectedLesson, setSelectedLesson] = useState<LearnLesson | null>(null);
  const [detailCourse, setDetailCourse] = useState<LearnCourse | null>(null);

  const { data: coursesData, isLoading: coursesLoading } = useCourses(client);
  const { data: courseData } = useCourse(client, selectedCourse);
  const { data: progressData } = useCourseProgress(client, courseData?.course?.id || '');
  const { data: certsData } = useCertificates(client);
  const updateProgress = useUpdateLessonProgress(client);
  const seedCourses = useSeedCourses(client);

  const courses = coursesData?.courses || [];
  const course = courseData?.course;
  const lessonProgress = progressData?.progress?.lessonProgress || [];
  const certificates = certsData?.certificates || [];

  // No auto-select: the course grid is the landing state.
  // Users pick a course via the card → detail panel → "Open Course" button.

  const handleSeed = async () => {
    try {
      const result = await seedCourses.mutateAsync();
      showSuccess('Courses Seeded', `${result.seeded} courses loaded.`);
    } catch (err) {
      showError('Seed Failed', err instanceof Error ? err.message : 'Failed to seed courses');
    }
  };

  const handleCompleteLesson = async (lesson: LearnLesson, quizScore?: number) => {
    if (!course) return;
    try {
      const result = await updateProgress.mutateAsync({
        courseId: course.id,
        lessonId: lesson.id,
        status: 'COMPLETED',
        quizScore,
      });
      showSuccess('Lesson Completed', `"${lesson.title}" marked as complete.`);
      if (result.certificate) {
        showSuccess('Certificate Earned!', `You earned a certificate for "${course.title}".`);
      }
    } catch (err) {
      showError('Update Failed', err instanceof Error ? err.message : 'Failed to update progress');
    }
  };

  const isLessonCompleted = (lessonId: string) =>
    lessonProgress.some((p) => p.lessonId === lessonId && p.status === 'COMPLETED');

  const hasCertificate = (courseId: string) => certificates.some((c) => c.courseId === courseId);

  // Certificates carry the course title from the API; fall back to the
  // raw id only if the course is no longer in the published list.
  const courseTitleFor = (courseId: string) =>
    courses.find((c) => c.id === courseId)?.title ?? courseId;

  const handleDownloadCertificate = async (cert: (typeof certificates)[number]) => {
    try {
      await client.downloadCertificatePdf(cert.id, cert.certificateNumber);
      showSuccess('Download Started', `Certificate ${cert.certificateNumber} is downloading.`);
    } catch (err) {
      showError(
        'Download Failed',
        err instanceof Error ? err.message : 'Could not download the certificate.',
      );
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">ClearLearn</h1>
          <p className="text-muted-foreground">
            Compliance training courses for PAYGW, GST, Super, and more.
          </p>
          <p className="text-xs text-muted-foreground max-w-2xl">
            ClearLearn is general education about Australian tax obligations, not tax advice. Rates,
            thresholds and ATO rules change — check the current figures on ato.gov.au, and talk to a
            registered tax agent or accountant before acting on anything here.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpPanel pageId="learn" />
          {courses.length === 0 && canSeed && (
            <Button
              onClick={handleSeed}
              disabled={seedCourses.isPending}
              loading={seedCourses.isPending}
            >
              Load Courses
            </Button>
          )}
        </div>
      </div>

      {/* Certificates */}
      {certificates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your Certificates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {certificates.map((cert) => (
                <div key={cert.id} className="rounded-lg border p-3 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-lg font-bold">
                    ✓
                  </div>
                  <div>
                    <p className="font-medium text-sm">{courseTitleFor(cert.courseId)}</p>
                    <p className="text-xs text-muted-foreground">
                      {cert.averageQuizScore === null
                        ? 'No quiz — read only'
                        : `Score: ${cert.averageQuizScore}%`}{' '}
                      — {new Date(cert.issuedAt).toLocaleDateString()}
                    </p>
                    <p className="text-[10px] font-mono text-muted-foreground">
                      {cert.certificateNumber}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDownloadCertificate(cert)}
                    aria-label={`Download certificate for ${courseTitleFor(cert.courseId)} as PDF`}
                  >
                    Download PDF
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {selectedLesson && course ? (
        /* Lesson Viewer */
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedLesson(null)}
                  className="mb-2"
                  aria-label={`Back to ${course.title}`}
                >
                  &larr; Back to {course.title}
                </Button>
                <CardTitle>{selectedLesson.title}</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">~{selectedLesson.estimatedMinutes} min</Badge>
                {isLessonCompleted(selectedLesson.id) && <Badge variant="success">Completed</Badge>}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-0">
            <div className="prose prose-sm max-w-none">
              <LessonMarkdown content={selectedLesson.content} />
            </div>
            <QuizPanel
              quizQuestionsJson={selectedLesson.quizQuestions}
              onComplete={(score) => handleCompleteLesson(selectedLesson, score)}
              isCompleted={isLessonCompleted(selectedLesson.id)}
              isPending={updateProgress.isPending}
            />
          </CardContent>
        </Card>
      ) : selectedCourse && course ? (
        /* Course Detail */
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedCourse('')}
                  className="mb-2"
                  aria-label="Back to courses"
                >
                  &larr; Back to courses
                </Button>
                <CardTitle>{course.title}</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">{course.description}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant={difficultyColors[course.difficultyLevel] || 'default'}>
                  {course.difficultyLevel}
                </Badge>
                {hasCertificate(course.id) && <Badge variant="success">Certified</Badge>}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(course.lessons || [])
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((lesson, index) => {
                  const completed = isLessonCompleted(lesson.id);
                  return (
                    <button
                      key={lesson.id}
                      onClick={() => setSelectedLesson(lesson)}
                      className="w-full text-left rounded-lg border p-4 hover:bg-muted/50 transition-colors flex items-center justify-between"
                      aria-label={`${completed ? 'Completed: ' : ''}${lesson.title}, approximately ${lesson.estimatedMinutes} minutes`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-medium ${
                            completed
                              ? 'bg-green-100 text-green-700'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {completed ? '✓' : index + 1}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{lesson.title}</p>
                          <p className="text-xs text-muted-foreground">
                            ~{lesson.estimatedMinutes} min
                          </p>
                        </div>
                      </div>
                      {completed && <Badge variant="success">Done</Badge>}
                    </button>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Course List */
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3" data-tour="learn-courses">
          {coursesLoading ? (
            <p className="text-muted-foreground col-span-full" role="status" aria-busy="true">
              Loading courses...
            </p>
          ) : courses.length === 0 ? (
            <p className="text-muted-foreground col-span-full">
              {canSeed
                ? 'No courses available. Click "Load Courses" to seed the built-in training content.'
                : 'No courses available. Ask your organisation owner to load the built-in training content.'}
            </p>
          ) : (
            courses.map((c) => (
              <Card
                key={c.id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => setDetailCourse(c)}
                role="button"
                aria-label={`View course details: ${c.title}`}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setDetailCourse(c);
                }}
              >
                <CardHeader>
                  <div className="flex items-center justify-between mb-2">
                    <Badge variant={difficultyColors[c.difficultyLevel] || 'default'}>
                      {c.difficultyLevel}
                    </Badge>
                    {hasCertificate(c.id) && <Badge variant="success">Certified</Badge>}
                  </div>
                  <CardTitle className="text-lg">{c.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">{c.description}</p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span>{c.lessons?.length || 0} lessons</span>
                    <span>~{c.estimatedMinutes} min</span>
                    <span>{c.category}</span>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Course Detail Panel */}
      <DetailPanel
        open={!!detailCourse}
        onClose={() => setDetailCourse(null)}
        title={detailCourse?.title || 'Course Detail'}
      >
        {detailCourse && (
          <dl>
            <DetailRow label="Title" value={detailCourse.title} />
            <DetailRow label="Description" value={detailCourse.description} />
            <DetailRow
              label="Difficulty"
              value={
                <Badge variant={difficultyColors[detailCourse.difficultyLevel] || 'default'}>
                  {detailCourse.difficultyLevel}
                </Badge>
              }
            />
            <DetailRow label="Category" value={detailCourse.category} />
            <DetailRow label="Lessons" value={`${detailCourse.lessons?.length || 0} lessons`} />
            <DetailRow label="Estimated Time" value={`~${detailCourse.estimatedMinutes} min`} />
            <DetailRow
              label="Published"
              value={
                <Badge variant={detailCourse.isPublished ? 'success' : 'secondary'}>
                  {detailCourse.isPublished ? 'Yes' : 'No'}
                </Badge>
              }
            />
            <DetailRow
              label="Certificate"
              value={
                hasCertificate(detailCourse.id) ? (
                  <Badge variant="success">Earned</Badge>
                ) : (
                  <Badge variant="secondary">Not yet</Badge>
                )
              }
            />
            {(detailCourse.reviewedAt || detailCourse.appliesToTaxYear) && (
              <DetailRow
                label="Content Review"
                value={`Reviewed ${detailCourse.reviewedAt ? new Date(detailCourse.reviewedAt).toLocaleDateString('en-AU') : '—'} · Applies to ${detailCourse.appliesToTaxYear ?? '—'}`}
              />
            )}
            <DetailRow label="Course ID" value={detailCourse.id} mono />
            <div className="pt-4">
              <Button
                className="w-full"
                onClick={() => {
                  setSelectedCourse(detailCourse.slug);
                  setDetailCourse(null);
                }}
              >
                Open Course
              </Button>
            </div>
          </dl>
        )}
      </DetailPanel>
    </div>
  );
}
