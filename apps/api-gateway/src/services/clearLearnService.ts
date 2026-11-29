// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * ClearLearn Service
 *
 * Education module providing compliance training courses,
 * progress tracking, and completion certificates.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

/**
 * A lesson only has a quiz when its stored quizQuestions hold at least
 * one question. quizQuestions is a Json column fed with JSON.stringify()
 * by the seed data, so in practice it arrives as a JSON string; tolerate
 * an array, a string, or null.
 */
function lessonHasQuiz(quizQuestions: unknown): boolean {
  if (Array.isArray(quizQuestions)) return quizQuestions.length > 0;
  if (typeof quizQuestions === 'string') {
    const trimmed = quizQuestions.trim();
    return trimmed !== '' && trimmed !== '[]' && trimmed !== 'null';
  }
  return false;
}

export class ClearLearnService {
  constructor(private prisma: PrismaClient) {}

  /**
   * List all published courses, optionally filtered by category
   */
  async listCourses(category?: string) {
    const where: { isPublished: boolean; category?: string } = { isPublished: true };
    if (category) where.category = category;

    return this.prisma.learnCourse.findMany({
      where,
      include: {
        lessons: {
          orderBy: { sortOrder: 'asc' },
          select: { id: true, title: true, slug: true, sortOrder: true, estimatedMinutes: true },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  /**
   * Get a single course with all lessons
   */
  async getCourse(courseSlug: string) {
    const course = await this.prisma.learnCourse.findFirst({
      where: { slug: courseSlug, isPublished: true },
      include: { lessons: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!course) throw new Error('Course not found');
    return course;
  }

  /**
   * Get a single lesson
   */
  async getLesson(courseSlug: string, lessonSlug: string) {
    const course = await this.prisma.learnCourse.findFirst({
      where: { slug: courseSlug, isPublished: true },
    });
    if (!course) throw new Error('Course not found');

    const lesson = await this.prisma.learnLesson.findFirst({
      where: { courseId: course.id, slug: lessonSlug },
    });
    if (!lesson) throw new Error('Lesson not found');

    return { course, lesson };
  }

  /**
   * Get or create progress for a user on a course/lesson
   */
  async getProgress(userId: string, organisationId: string, courseId: string) {
    const progress = await this.prisma.learnProgress.findMany({
      where: { userId, organisationId, courseId },
      include: { lesson: { select: { id: true, title: true, slug: true } } },
    });

    const lessons = await this.prisma.learnLesson.findMany({
      where: { courseId },
      orderBy: { sortOrder: 'asc' },
    });

    const completedLessons = progress.filter((p) => p.lessonId && p.status === 'COMPLETED');
    const totalLessons = lessons.length;
    const percentComplete =
      totalLessons > 0 ? Math.round((completedLessons.length / totalLessons) * 100) : 0;

    return {
      courseId,
      totalLessons,
      completedLessons: completedLessons.length,
      percentComplete,
      lessonProgress: progress.filter((p) => p.lessonId),
    };
  }

  /**
   * Mark a lesson as started or completed
   */
  async updateLessonProgress(
    userId: string,
    organisationId: string,
    courseId: string,
    lessonId: string,
    status: 'IN_PROGRESS' | 'COMPLETED',
    quizScore?: number,
    timeSpentMinutes?: number,
  ) {
    const existing = await this.prisma.learnProgress.findFirst({
      where: { userId, courseId, lessonId },
    });

    // A score is only meaningful when the lesson actually has a quiz.
    // "Mark Complete" on a quiz-less lesson must not store a 100 — the
    // client still sends one (QuizPanel onComplete(100)); discard it here
    // so no caller can mint a perfect score by clicking through.
    const lesson = await this.prisma.learnLesson.findFirst({
      where: { id: lessonId },
    });
    const hasQuiz = lessonHasQuiz(lesson?.quizQuestions);
    const effectiveQuizScore = hasQuiz ? quizScore : null;

    if (existing) {
      return this.prisma.learnProgress.update({
        where: { id: existing.id },
        data: {
          status,
          quizScore: hasQuiz ? (quizScore ?? existing.quizScore) : null,
          completedAt: status === 'COMPLETED' ? new Date() : existing.completedAt,
          timeSpentMinutes: (existing.timeSpentMinutes || 0) + (timeSpentMinutes || 0),
        },
      });
    }

    return this.prisma.learnProgress.create({
      data: {
        userId,
        organisationId,
        courseId,
        lessonId,
        status,
        quizScore: effectiveQuizScore,
        completedAt: status === 'COMPLETED' ? new Date() : null,
        timeSpentMinutes: timeSpentMinutes || 0,
      },
    });
  }

  /**
   * Check if user has completed all lessons in a course and issue certificate
   */
  async checkAndIssueCertificate(userId: string, organisationId: string, courseId: string) {
    const lessons = await this.prisma.learnLesson.findMany({
      where: { courseId },
    });

    const progress = await this.prisma.learnProgress.findMany({
      where: { userId, courseId, status: 'COMPLETED', lessonId: { not: null } },
    });

    if (progress.length < lessons.length) {
      return null; // Not all lessons completed
    }

    // Check if certificate already issued
    const existing = await this.prisma.learnCertificate.findFirst({
      where: { userId, courseId },
    });
    if (existing) return existing;

    // Calculate stats. Only lessons that actually had a quiz contribute
    // a score. A course whose lessons have no quiz reports no score at
    // all (null) — the old `: 100` default awarded a perfect score for
    // merely reading, and the certificate displayed it as "Score: 100%".
    const quizScores = progress
      .filter((p) => p.quizScore !== null && p.quizScore !== undefined)
      .map((p) => p.quizScore!);
    const averageQuizScore =
      quizScores.length > 0
        ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)
        : null;
    const totalTimeMinutes = progress.reduce((sum, p) => sum + (p.timeSpentMinutes || 0), 0);

    // Generate certificate number
    const year = new Date().getFullYear();
    const count = await this.prisma.learnCertificate.count();
    const certificateNumber = `CC-CERT-${year}-${String(count + 1).padStart(5, '0')}`;

    return this.prisma.learnCertificate.create({
      data: {
        userId,
        organisationId,
        courseId,
        certificateNumber,
        averageQuizScore,
        totalTimeMinutes,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), // 1 year
      },
    });
  }

  /**
   * List certificates for a user, with the course title attached.
   *
   * The certificate row only stores the course cuid, and the UI used to
   * render that raw id. Join the title here so no client ever has to
   * display a database id to a learner.
   */
  async listCertificates(userId: string, organisationId: string) {
    const certificates = await this.prisma.learnCertificate.findMany({
      where: { userId, organisationId },
      orderBy: { issuedAt: 'desc' },
    });
    if (certificates.length === 0) return [];
    const courseIds = [...new Set(certificates.map((c) => c.courseId))];
    const courses = await this.prisma.learnCourse.findMany({
      where: { id: { in: courseIds } },
      select: { id: true, title: true },
    });
    const titles = new Map(courses.map((c) => [c.id, c.title]));
    return certificates.map((c) => ({
      ...c,
      courseTitle: titles.get(c.courseId) ?? null,
    }));
  }

  /**
   * Public verification lookup for one certificate number.
   *
   * Returns only what a third party needs to check a certificate is
   * real — never the user id, organisation, or any personal data.
   * Returns null when the number does not exist.
   */
  async verifyCertificate(certificateNumber: string) {
    const cert = await this.prisma.learnCertificate.findFirst({
      where: { certificateNumber },
    });
    if (!cert) return null;
    const course = await this.prisma.learnCourse.findFirst({
      where: { id: cert.courseId },
      select: { title: true },
    });
    const now = new Date();
    return {
      certificateNumber: cert.certificateNumber,
      courseTitle: course?.title ?? null,
      issuedAt: cert.issuedAt,
      expiresAt: cert.expiresAt,
      status: cert.expiresAt && cert.expiresAt < now ? 'EXPIRED' : 'VALID',
    };
  }

  /**
   * One certificate for PDF download, scoped to its owner. Returns null
   * when the id does not exist or belongs to another user (same 404
   * either way, so ids cannot be enumerated by response).
   */
  async getCertificateForDownload(userId: string, certificateId: string) {
    const cert = await this.prisma.learnCertificate.findFirst({
      where: { id: certificateId, userId },
    });
    if (!cert) return null;
    const course = await this.prisma.learnCourse.findFirst({
      where: { id: cert.courseId },
      select: { title: true },
    });
    return { ...cert, courseTitle: course?.title ?? null };
  }

  /**
   * Seed compliance training courses
   */
  async seedCourses() {
    const courses = getClearLearnCourseData();
    const created: string[] = [];

    for (const courseData of courses) {
      const { lessons, ...course } = courseData;
      const existing = await this.prisma.learnCourse.findFirst({ where: { slug: course.slug } });
      if (existing) continue;

      const created_ = await this.prisma.learnCourse.create({
        data: {
          ...course,
          lessons: {
            create: lessons,
          },
        },
      });
      created.push(created_.id);
    }

    return { coursesCreated: created.length };
  }

  /**
   * Refresh seeded content in an already-seeded database.
   *
   * seedCourses() is insert-only: it skips courses that already exist,
   * so corrections to the seed data (e.g. the 2025-26 rate fixes) never
   * reach a database that was seeded earlier. This method upserts every
   * seeded course and lesson by slug: existing rows get their content
   * fields updated from the seed, missing rows are created. It is a
   * superset of seedCourses() and is what POST /learn/seed calls.
   *
   * Idempotent — safe to run repeatedly. The seed is the source of
   * truth: a local edit to a seeded lesson is overwritten by this.
   * Content is maintained in code, not in the database.
   */
  async refreshSeededContent() {
    const courses = getClearLearnCourseData();
    let coursesCreated = 0;
    let coursesUpdated = 0;
    let lessonsCreated = 0;
    let lessonsUpdated = 0;

    for (const courseData of courses) {
      const { lessons, ...course } = courseData;
      const existing = await this.prisma.learnCourse.findFirst({ where: { slug: course.slug } });

      let courseId: string;
      if (existing) {
        await this.prisma.learnCourse.update({
          where: { id: existing.id },
          data: {
            title: course.title,
            description: course.description,
            category: course.category,
            difficultyLevel: course.difficultyLevel,
            estimatedMinutes: course.estimatedMinutes,
            sortOrder: course.sortOrder,
            isPublished: course.isPublished,
            reviewedAt: course.reviewedAt ? new Date(course.reviewedAt) : null,
            appliesToTaxYear: course.appliesToTaxYear,
          },
        });
        courseId = existing.id;
        coursesUpdated += 1;
      } else {
        const created = await this.prisma.learnCourse.create({
          data: {
            ...course,
            lessons: {
              create: lessons,
            },
          },
        });
        courseId = created.id;
        coursesCreated += 1;
        lessonsCreated += lessons.length;
        continue;
      }

      for (const lesson of lessons) {
        const existingLesson = await this.prisma.learnLesson.findFirst({
          where: { courseId, slug: lesson.slug },
        });
        if (existingLesson) {
          await this.prisma.learnLesson.update({
            where: { id: existingLesson.id },
            data: {
              title: lesson.title,
              content: lesson.content,
              sortOrder: lesson.sortOrder,
              estimatedMinutes: lesson.estimatedMinutes,
              quizQuestions: lesson.quizQuestions,
            },
          });
          lessonsUpdated += 1;
        } else {
          await this.prisma.learnLesson.create({
            data: { ...lesson, courseId },
          });
          lessonsCreated += 1;
        }
      }
    }

    return { coursesCreated, coursesUpdated, lessonsCreated, lessonsUpdated };
  }
}

/**
 * Built-in compliance training course content — 21 courses
 *
 * Module A (sortOrder 1-4): Tax Debt Prevention & Management (PROMINENT)
 * Module B (sortOrder 5-9): Platform Mastery
 * Module C (sortOrder 10-16): Tax Fundamentals
 * Module D (sortOrder 17-20): Compliance & Best Practices
 */
function getClearLearnCourseData() {
  return [
    // ══════════════════════════════════════════════════
    // MODULE A: TAX DEBT PREVENTION & MANAGEMENT (1-4)
    // ══════════════════════════════════════════════════
    {
      slug: 'understanding-ato-tax-debt',
      title: 'Understanding ATO Tax Debt',
      description:
        'How tax debts arise, what they cost, and how director penalty notices work. Essential reading for every business owner.',
      category: 'DEBT_PREVENTION',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 30,
      sortOrder: 1,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'what-is-tax-debt',
          title: 'What Is Tax Debt?',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            "# What Is Tax Debt?\n\nTax debt is money owed to the ATO for unpaid tax obligations. It is the single biggest financial risk for Australian SMEs.\n\n## How Tax Debts Arise\n\n- **PAYGW not remitted**: You withheld tax from employee wages but didn't send it to the ATO on time\n- **GST not paid**: You collected GST from customers but didn't pay the net amount by the BAS due date\n- **Super not paid on time**: Missing the 28-day deadline after quarter end triggers SG Charge\n- **FBT instalments missed**: Quarterly FBT instalments not paid\n- **PAYG instalments missed**: Income tax pre-payments not made\n\n## Types of Tax Debt\n\n| Type | What It Is | Typical Amount |\n|------|-----------|----------------|\n| PAYGW | Withheld but not remitted | $2,000-$50,000/quarter |\n| GST | Net GST collected | $1,000-$30,000/quarter |\n| Super | SG shortfall | $500-$20,000/quarter |\n| FBT | Fringe benefits tax | Varies widely |\n| Income tax | PAYG instalments | Based on prior year |\n\n## The Debt Spiral\n\nTax debt compounds rapidly through General Interest Charge (GIC). A $10,000 debt can become $11,100 within a year — and penalties can multiply the original amount 2-3x.",
          quizQuestions: JSON.stringify([
            {
              question: 'Which tax obligation creates the most common ATO debt for SMEs?',
              options: ['Income tax', 'PAYGW', 'FBT', 'Luxury car tax'],
              correctIndex: 1,
              explanation:
                'PAYGW (withheld but not remitted) is the most common cause of ATO debt for employers.',
            },
          ]),
        },
        {
          slug: 'cost-of-tax-debt',
          title: 'The Cost of Tax Debt',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            "# The Cost of Tax Debt\n\n## General Interest Charge (GIC)\n\nThe ATO charges GIC on all late tax payments:\n- **Rate**: ~11% per annum (updated quarterly, base rate + 7%)\n- **Compounds daily**: Not simple interest\n- **Not tax-deductible**: Unlike normal business interest\n\n## Penalties\n\nOn top of GIC, the ATO can impose administrative penalties:\n\n| Offence | Penalty |\n|---------|--------|\n| Failure to lodge on time | $330 per 28-day period, up to 5 periods ($1,650 max for small entities) |\n| Shortfall — lack of reasonable care | 25% of shortfall |\n| Shortfall — recklessness | 50% of shortfall |\n| Shortfall — intentional disregard | 75% of shortfall |\n| SG Charge (late super) | Shortfall + 10% interest + $20/employee/quarter |\n\n## Real-World Example\n\nA cafe with 5 employees owes $15,000 PAYGW for one quarter:\n- After 1 year: $15,000 + $1,650 GIC = **$16,650**\n- After 2 years: $15,000 + $3,630 GIC = **$18,630**\n- With 25% penalty: + $3,750 = **$22,380**\n\nThat's 49% more than the original debt in just 2 years.",
          quizQuestions: JSON.stringify([
            {
              question: 'What is the approximate annual rate of ATO General Interest Charge?',
              options: ['5%', '8%', '11%', '15%'],
              correctIndex: 2,
              explanation:
                'GIC is approximately 11% per annum (base rate + 7%), compounding daily.',
            },
          ]),
        },
        {
          slug: 'director-penalty-notices',
          title: 'Director Penalty Notices (DPNs)',
          sortOrder: 3,
          estimatedMinutes: 7,
          content:
            "# Director Penalty Notices\n\nA Director Penalty Notice (DPN) makes company directors personally liable for the company's unpaid PAYGW and Super.\n\n## How DPNs Work\n\n1. Company fails to pay PAYGW or Super by the due date\n2. ATO issues a DPN to each director\n3. Directors have **21 days** to respond\n4. If no action taken, directors become personally liable\n\n## Two Types of DPN\n\n### Non-Lockdown DPN\nIssued when BAS was lodged on time but not paid. Directors can escape liability by:\n- Paying the debt in full\n- Placing the company into voluntary administration\n- Beginning to wind up the company\n\n### Lockdown DPN\nIssued when BAS was lodged more than 3 months late, or not at all. Directors **cannot** escape liability — they must pay personally. The only defence is that they took reasonable steps.\n\n## Key Takeaway\n\n**Lodge on time, even if you can't pay.** A lockdown DPN is far worse than a non-lockdown DPN. Late lodgment removes your options.",
          quizQuestions: JSON.stringify([
            {
              question: 'How many days do directors have to respond to a DPN?',
              options: ['7 days', '14 days', '21 days', '30 days'],
              correctIndex: 2,
              explanation: 'Directors have 21 days from the date of the DPN to take action.',
            },
          ]),
        },
        {
          slug: 'how-clearcompliance-prevents-debt',
          title: 'How ClearCompliance Prevents Debt',
          sortOrder: 4,
          estimatedMinutes: 7,
          content:
            "# How ClearCompliance Prevents Debt\n\nClearCompliance was built specifically to prevent tax debt through automated set-aside.\n\n## The Core Mechanism: Real-Time Tax Set-Aside\n\nEvery time transactions are imported, ClearCompliance:\n1. **Calculates** the tax obligation (PAYGW, GST, Super, etc.) using ATO-published rates\n2. **Allocates** the calculated amount to designated trust accounts\n3. **Enforces** one-way rules — money can only leave tax accounts via BAS payments\n\n## Why This Works\n\nThe fundamental cause of tax debt is that businesses **spend the money that belongs to the ATO**. By sweeping tax obligations into separate accounts immediately, the money is never available to spend.\n\n## Platform Features That Prevent Debt\n\n- **Auto-sweep on import**: Tax set aside the moment transactions arrive\n- **Obligation dashboard**: See exactly what you owe, when it's due, and whether it's funded\n- **Deadline alerts**: Notifications before BAS and Super due dates\n- **Trust account holds**: 72-hour holds before ATO payment release\n- **Reconciliation**: Verify expected vs allocated before each BAS\n- **Evidence packs**: Prove compliance to auditors instantly",
        },
      ],
    },
    {
      slug: 'setting-aside-tax',
      title: 'Setting Aside Tax — Best Practices',
      description:
        'Why you should set aside tax immediately, how to configure auto-sweep, and reconciliation techniques.',
      category: 'DEBT_PREVENTION',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 25,
      sortOrder: 2,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'why-set-aside-immediately',
          title: 'Why Set Aside Immediately',
          sortOrder: 1,
          estimatedMinutes: 7,
          content:
            '# Why Set Aside Immediately\n\n## The Psychology of Tax Debt\n\nWhen tax money sits in your operating account, it looks like available cash. Businesses routinely spend it on:\n- Supplier payments\n- Equipment purchases\n- Marketing\n- Covering shortfalls from slow-paying customers\n\nBy the time BAS is due, the money is gone.\n\n## Real-Time vs End-of-Quarter\n\n| Approach | Risk | Outcome |\n|----------|------|--------|\n| Set aside at quarter end | High — money may be spent | 40% of SMEs miss deadlines |\n| Set aside weekly | Medium — weekly discipline needed | Better but still manual |\n| Set aside on every transaction import | Low — automated, immediate | ClearCompliance approach |\n\n## The Rule: If You Earn It, Set It Aside\n\nEvery dollar of gross wages creates a PAYGW obligation. Every GST-inclusive sale creates a GST obligation. Every payroll run creates a super obligation.\n\nThe moment you know about the obligation is the moment to fund it.',
        },
        {
          slug: 'using-designated-tax-accounts',
          title: 'Using Designated Tax Accounts',
          sortOrder: 2,
          estimatedMinutes: 6,
          content:
            "# Using Designated Tax Accounts\n\n## What Is a Designated Tax Account?\n\nA designated tax account is a ring-fenced account in ClearCompliance where tax money is held until it's paid to the ATO.\n\n## One-Way Rule\n\nDesignated tax accounts enforce a critical rule:\n- **Deposits**: Always allowed (allocations, manual top-ups)\n- **Withdrawals**: Only via BAS_PAYMENT entries (when paying the ATO)\n\nThis prevents accidental or intentional use of tax money for business expenses.\n\n## Recommended Account Structure\n\n| Account Code | Purpose | Tax Types |\n|-------------|---------|----------|\n| TAX-PAYGW | PAYGW withholding | PAYGW |\n| TAX-GST | GST collected | GST |\n| TAX-SUPER | Super guarantee | SUPER |\n| TAX-FBT | Fringe benefits tax | FBT |\n| TAX-PAYGI | PAYG instalments | PAYGI |\n\n## Bank Account Mapping\n\nFor maximum protection, map each designated tax account to a separate bank account. This provides both system-level and bank-level separation.",
        },
        {
          slug: 'configuring-auto-sweep',
          title: 'Configuring Auto-Sweep',
          sortOrder: 3,
          estimatedMinutes: 6,
          content:
            '# Configuring Auto-Sweep\n\n## Enabling Real-Time Sweep\n\nIn Organisation Settings:\n1. Enable **Auto-Sweep** (autoSweepEnabled)\n2. Select which tax types to sweep (enabledTaxTypes)\n3. Set up designated tax accounts for each type\n\n## What Happens on Import\n\nWhen transactions are imported (manual or scheduled):\n1. Entries are created in the ledger\n2. System identifies affected periods\n3. AllocationService calculates obligations per tax type\n4. Gap formula: `recommended = max(0, expected - currentAllocated)`\n5. Positive gaps are allocated to designated accounts\n6. Import result includes sweep summary\n\n## Reviewing Allocations\n\nThe Allocations page shows:\n- Expected obligations per tax type\n- Currently allocated amounts\n- Funding gaps (if any)\n- Allocation history with audit trail',
        },
        {
          slug: 'reconciling-set-aside',
          title: 'Reconciling Set-Aside Amounts',
          sortOrder: 4,
          estimatedMinutes: 6,
          content:
            '# Reconciling Set-Aside Amounts\n\n## Why Reconcile?\n\nAuto-sweep calculates obligations based on imported transactions. But obligations can change:\n- Employee tax rates change mid-quarter\n- GST adjustments from credit notes\n- Super rate changes (annual)\n- Manual adjustments posted\n\n## How to Reconcile\n\n1. Go to the **Allocations** page\n2. Review the **Gap Analysis** for each tax type\n3. If Expected > Allocated: fund the shortfall (manual top-up or wait for next import sweep)\n4. If Allocated > Expected: no action needed (over-allocation is safe)\n\n## Before Locking a Period\n\nAlways review the allocation summary before locking. The reconciliation check on the BAS workflow page shows:\n- Total expected per tax type\n- Total allocated per tax type\n- Net position (funded / shortfall)\n\n## Manual Top-Up\n\nIf auto-sweep underfunds (e.g. manual payroll not imported), use the manual allocation endpoint to add funds to designated accounts.',
        },
      ],
    },
    {
      slug: 'ato-deadlines',
      title: 'ATO Payment & Lodgment Deadlines',
      description:
        'Every deadline that matters — BAS, Super, FBT, and PAYGI — and what happens when you miss them.',
      category: 'DEBT_PREVENTION',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 25,
      sortOrder: 3,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'bas-due-dates',
          title: 'BAS Lodgment Due Dates',
          sortOrder: 1,
          estimatedMinutes: 7,
          content:
            "# BAS Lodgment Due Dates\n\n## Quarterly BAS\n\n| Quarter | Period | Due Date |\n|---------|--------|----------|\n| Q1 | July-September | 28 October |\n| Q2 | October-December | 28 February |\n| Q3 | January-March | 28 April |\n| Q4 | April-June | 28 July |\n\nIf a due date falls on a weekend or public holiday, the due date is the next business day.\n\n## Monthly BAS\n\nDue on the 21st of the following month (e.g. January BAS due 21 February).\n\n## Tax Agent Extension\n\nRegistered BAS agents get extended lodgment deadlines. ClearCompliance tracks both standard and agent deadlines.\n\n## Key Rule: Lodge Even If You Can't Pay\n\nLodging on time but paying late = GIC only.\nNot lodging on time = Failure to lodge penalty + GIC + lockdown DPN risk.",
        },
        {
          slug: 'super-deadlines',
          title: 'Super Guarantee Deadlines',
          sortOrder: 2,
          estimatedMinutes: 6,
          content:
            "# Super Guarantee Deadlines\n\n## Quarterly Payment Dates\n\n| Quarter | Period | Due Date |\n|---------|--------|----------|\n| Q1 | July-September | 28 October |\n| Q2 | October-December | 28 January |\n| Q3 | January-March | 28 April |\n| Q4 | April-June | 28 July |\n\n## What Happens If You're Late\n\n1. **SG Charge applies**: Calculated on total salary (not just OTE)\n2. **Nominal interest**: 10% per annum from original due date\n3. **Admin fee**: $20 per employee per quarter\n4. **Not tax-deductible**: Unlike timely super payments\n5. **Must lodge SG Charge statement**: Additional ATO reporting\n\n## Super Guarantee Charge vs Regular Super\n\n| | Regular SG | SG Charge |\n|---|-----------|----------|\n| Base | OTE | Total salary |\n| Tax deductible | Yes | No |\n| Paid to | Super fund | ATO |\n| Interest | None | 10% p.a. |\n\n## From 1 July 2026: Payday Super\n\nFrom 1 July 2026, super is paid each payday instead of quarterly — see the 'Payday Super' course. The quarterly dates above apply to 2025-26 only.",
        },
        {
          slug: 'fbt-paygi-dates',
          title: 'FBT & PAYGI Due Dates',
          sortOrder: 3,
          estimatedMinutes: 6,
          content:
            '# FBT & PAYGI Due Dates\n\n## Fringe Benefits Tax\n\nFBT operates on its own year: 1 April to 31 March.\n\n| Instalment | Period | Due Date |\n|-----------|--------|----------|\n| Q1 | Apr-Jun | 28 July |\n| Q2 | Jul-Sep | 28 October |\n| Q3 | Oct-Dec | 28 February |\n| Q4 | Jan-Mar | 28 April |\n| Annual return | Full year | 21 May (25 June via agent) |\n\n## PAYG Instalments\n\nPAYGI is a pre-payment of income tax. The ATO notifies you of your instalment amount or rate.\n\n| Quarter | Due Date |\n|---------|----------|\n| Q1 (Jul-Sep) | 28 October |\n| Q2 (Oct-Dec) | 28 February |\n| Q3 (Jan-Mar) | 28 April |\n| Q4 (Apr-Jun) | 28 July |\n\nPAYGI is reported on the BAS (fields T1-T9). ClearCompliance auto-populates these from PAYG_INSTALMENT entries.',
        },
        {
          slug: 'missed-deadline-consequences',
          title: 'What Happens When You Miss a Deadline',
          sortOrder: 4,
          estimatedMinutes: 6,
          content:
            "# What Happens When You Miss a Deadline\n\n## Escalation Path\n\n1. **Day 1 late**: GIC starts accruing\n2. **1 month late**: Failure to lodge penalty ($330 per 28-day period, up to 5 periods = $1,650 for small entities)\n3. **3 months late**: ATO may issue default assessment (they estimate your BAS — usually high)\n4. **3+ months late**: Lockdown DPN territory — directors personally liable with no escape\n5. **Ongoing**: ATO may garnishee bank accounts, register liens, initiate wind-up proceedings\n\n## Default Assessments\n\nIf you don't lodge, the ATO will lodge for you — and they won't be generous:\n- They estimate based on prior periods, industry benchmarks, and third-party data\n- You must lodge the correct BAS to displace the default\n- GIC and penalties apply from the original due date\n\n## Prevention Checklist\n\n- [ ] Auto-sweep enabled for all tax types\n- [ ] Deadline alerts configured (14-day and 7-day reminders)\n- [ ] BAS prepared and reviewed before due date\n- [ ] Super paid within 28 days of quarter end\n- [ ] Evidence packs generated for each lodged period",
        },
      ],
    },
    {
      slug: 'managing-existing-debt',
      title: 'Managing Existing ATO Debt',
      description:
        'Payment plans, activity statement defaults, communicating with the ATO, and when to get professional help.',
      category: 'DEBT_PREVENTION',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 30,
      sortOrder: 4,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'payment-plans',
          title: 'ATO Payment Plans',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# ATO Payment Plans\n\n## Automated Payment Plans\n\nFor debts under $200,000, you can set up a payment plan online through the ATO Business Portal or myGov:\n- No application needed\n- Automatic approval for eligible taxpayers\n- Choose your instalment amount and frequency\n- GIC continues to accrue on the unpaid balance\n\n## Negotiated Payment Plans\n\nFor larger debts or complex situations:\n- Phone the ATO (13 11 42)\n- Provide financial information (income, expenses, assets)\n- ATO assesses capacity to pay\n- May require security or conditions\n\n## Key Points\n\n- Payment plans do NOT stop GIC accruing\n- You must continue meeting current obligations (lodge and pay on time)\n- Defaulting on a plan can trigger enforcement action\n- Plans can be renegotiated if circumstances change\n\n## Prevention Is Cheaper Than Cure\n\nA $20,000 debt on a 12-month plan costs ~$2,200 in GIC alone. Setting aside $6,700/month from the start costs nothing extra.',
        },
        {
          slug: 'activity-statement-defaults',
          title: 'Activity Statement Defaults',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            '# Activity Statement Defaults\n\n## What Is a Default Assessment?\n\nWhen you fail to lodge a BAS, the ATO creates one for you. This is a \"default assessment\" and it\'s almost always higher than your actual liability.\n\n## How the ATO Estimates\n\n- Previous BAS amounts (usually the highest recent quarter)\n- Industry benchmarks from ATO data matching\n- Third-party reports (bank data, STP data, property records)\n- They round up, not down\n\n## How to Fix a Default Assessment\n\n1. Lodge the correct BAS as soon as possible\n2. The correct BAS replaces the default\n3. GIC and penalties are recalculated on the correct amount\n4. Any excess payment is credited to your account\n\n## Why This Matters for ClearCompliance Users\n\nThe platform tracks whether BAS has been lodged for each period. Unlodged periods show as warnings on the dashboard. The BAS workflow ensures you prepare and lodge before deadlines.',
        },
        {
          slug: 'communicating-with-ato',
          title: 'Communicating with the ATO',
          sortOrder: 3,
          estimatedMinutes: 7,
          content:
            "# Communicating with the ATO\n\n## Communication Channels\n\n| Channel | Best For |\n|---------|----------|\n| ATO Online (Business Portal) | Lodging, payments, account review |\n| Phone (13 11 42) | Payment plans, disputes, complex queries |\n| Registered agent | Everything — agents have priority phone lines |\n| Written correspondence | Formal objections, ruling requests |\n\n## Tips\n\n- **Always get a reference number** for phone calls\n- **Keep records** of all ATO correspondence\n- **Respond promptly** to ATO letters — ignoring them makes things worse\n- **Be honest** about your financial situation\n- **Lodge on time** even if you can't pay — this is the single most important thing\n\n## Registered Agent Authority\n\nIf you use a BAS agent, they can communicate with the ATO on your behalf. They need an authority form (usually set up when you engage them).",
        },
        {
          slug: 'when-to-get-help',
          title: 'When to Get Professional Help',
          sortOrder: 4,
          estimatedMinutes: 7,
          content:
            "# When to Get Professional Help\n\n## Warning Signs\n\nSeek professional help immediately if:\n- You've received a DPN (Director Penalty Notice)\n- Tax debt exceeds one quarter's revenue\n- You can't meet current obligations AND repay debt\n- The ATO has issued a garnishee notice\n- You're considering voluntary administration\n\n## Who to Engage\n\n| Professional | When |\n|-------------|------|\n| **BAS Agent** | BAS preparation, lodgment, routine ATO dealings |\n| **Tax Accountant** | Complex tax matters, annual returns, restructuring |\n| **Tax Lawyer** | Disputes, DPNs, ATO litigation, formal objections |\n| **Insolvency practitioner** | When the business may not be viable |\n\n## Voluntary Disclosure\n\nIf you've made errors, a voluntary disclosure to the ATO before they find out can reduce penalties by up to 80%. This is always worth considering before an audit.",
        },
      ],
    },
    // ══════════════════════════════════════════
    // MODULE B: PLATFORM MASTERY (5-9)
    // ══════════════════════════════════════════
    {
      slug: 'quick-start',
      title: 'ClearCompliance Quick Start',
      description:
        'Set up your organisation, connect accounting software, and prepare your first BAS.',
      category: 'PLATFORM',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 20,
      sortOrder: 5,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'setup-organisation',
          title: 'Setting Up Your Organisation',
          sortOrder: 1,
          estimatedMinutes: 5,
          content:
            '# Setting Up Your Organisation\n\n## Initial Setup Wizard\n\nWhen you first log in, the setup wizard guides you through:\n1. **Business details**: Name, ABN, address\n2. **Tax registrations**: Which taxes apply (PAYGW, GST, Super, FBT, PAYGI)\n3. **Period configuration**: Quarterly or monthly BAS reporting\n4. **Account structure**: Operating and designated tax accounts\n\n## ABN Validation\n\nYour ABN is validated against the Australian Business Register. This ensures your business details match ATO records.\n\n## Tax Type Selection\n\nSelect the tax types relevant to your business. This controls which allocations are calculated and which BAS fields are populated.',
        },
        {
          slug: 'connecting-accounting',
          title: 'Connecting Your Accounting Software',
          sortOrder: 2,
          estimatedMinutes: 5,
          content:
            "# Connecting Your Accounting Software\n\n## Supported Integrations\n\n- **Xero**: Full transaction sync via OAuth2\n- **MYOB**: AccountRight and Essentials\n- **QuickBooks**: Online edition\n- **Reckon**: One and Hosted\n- **KeyPay**: Payroll data sync\n- **Employment Hero**: Payroll data sync\n\n## Connection Process\n\n1. Go to **Integrations** in the sidebar\n2. Select your accounting software\n3. Authorise via OAuth (you'll be redirected to their login)\n4. Map external accounts to ClearCompliance accounts\n5. Set sync preferences (auto-ingest schedule)\n\n## What Syncs\n\nTransactions are imported and classified into ledger entry types (PAYROLL_GROSS, GST_COLLECTED, etc.). Account mappings control which internal account receives each transaction.",
        },
        {
          slug: 'first-bas',
          title: 'Your First BAS Preparation',
          sortOrder: 3,
          estimatedMinutes: 5,
          content:
            '# Your First BAS Preparation\n\n## The BAS Workflow (5 Steps)\n\n1. **Review Dashboard**: Check obligation status and deadline\n2. **Lock Period**: Freeze the period to prevent new entries\n3. **Prepare BAS**: System aggregates entries into BAS fields\n4. **Review Fields**: Verify W1, W2, 1A, 1B, and Label 9\n5. **Lodge**: Mark as lodged (external lodgment until DSP registration)\n\n## Key Fields to Verify\n\n- **W1**: Total wages — should match your payroll total\n- **W2**: Tax withheld — should match PAYGW calculations\n- **1A**: GST on sales — should match your sales GST\n- **1B**: GST on purchases — should match your purchase GST\n- **Label 9**: Total payable — the bottom line\n\n## After Lodgment\n\nOnce lodged, an evidence pack is generated automatically. This contains the complete audit trail from source entries to BAS fields.',
        },
        {
          slug: 'reading-dashboard',
          title: 'Reading Your Dashboard',
          sortOrder: 4,
          estimatedMinutes: 5,
          content:
            '# Reading Your Dashboard\n\n## Stat Cards\n\nThe dashboard shows four key metrics:\n1. **Tax Holdings**: Total across all designated tax accounts\n2. **Next Deadline**: Days until your next BAS or Super due date\n3. **Open Obligations**: Number of unfunded or partially-funded obligations\n4. **Compliance Score**: Overall health indicator\n\n## Obligation Table\n\nThe main table shows each obligation with:\n- Tax type and period\n- Expected amount\n- Allocated amount\n- Status (Funded / Shortfall / Overdue)\n\n## Actions Needed\n\nThe \"Do Now\" section in the sidebar highlights:\n- Upcoming deadlines (< 14 days)\n- Unreconciled periods\n- Integration sync errors\n- Unfunded obligations',
        },
      ],
    },
    {
      slug: 'trust-accounts',
      title: 'Trust Accounts & Tax Holds',
      description:
        'How trust accounts work, the one-way rule, holds for payments, and reconciliation.',
      category: 'PLATFORM',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 25,
      sortOrder: 6,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'how-trust-accounts-work',
          title: 'How Trust Accounts Work',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# How Trust Accounts Work\n\n## Designated Tax Accounts\n\nIn ClearCompliance, designated tax accounts are special accounts that hold tax money separately from operating funds.\n\n## The One-Way Rule\n\nDesignated tax accounts enforce a critical constraint:\n- **Deposits (positive entries)**: Always allowed\n- **Withdrawals (negative entries)**: Only BAS_PAYMENT type allowed\n\nThis is enforced at the database level via AllocationService.validateTaxAccountWithdrawal().\n\n## Account Types\n\n| Type | Purpose | One-Way Rule |\n|------|---------|-------------|\n| OPERATING | Day-to-day business | No restriction |\n| TAX_PAYGW | PAYGW set-aside | Yes |\n| TAX_GST | GST set-aside | Yes |\n| TAX_SUPER | Super set-aside | Yes |\n| TAX_OTHER | FBT/PAYGI/etc | Yes |',
        },
        {
          slug: 'trust-holds',
          title: 'Trust Holds for Payments',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            '# Trust Holds for Payments\n\n## What Is a Trust Hold?\n\nBefore an outbound payment to the ATO is released, a 72-hour hold is placed on the funds in the designated tax account.\n\n## Hold Lifecycle\n\n1. **PENDING**: Hold created, funds reserved\n2. **ACTIVE**: 72-hour countdown begins\n3. **RELEASED**: Hold expires, payment proceeds to gateway\n4. **EXPIRED**: Hold timed out without payment (funds returned)\n5. **CANCELLED**: Manually cancelled by admin\n\n## Why 72 Hours?\n\nThe hold period provides:\n- Time to verify the payment amount is correct\n- Protection against accidental or fraudulent payments\n- Opportunity for the agent/client to review before funds leave\n\n## Reviewing Holds\n\nActive holds appear on the Outbound Payments page with countdown timers. Agents can cancel a hold if they spot an error.',
        },
        {
          slug: 'funding-reconciliation',
          title: 'Funding & Reconciliation',
          sortOrder: 3,
          estimatedMinutes: 9,
          content:
            '# Funding & Reconciliation\n\n## How Accounts Get Funded\n\n1. **Auto-sweep**: Automatic allocation on transaction import\n2. **Manual allocation**: Via the allocations API endpoint\n3. **Direct funding**: Manual ledger entry to the tax account\n\n## Reconciliation Process\n\nBefore each BAS lodgment:\n1. Review the **Allocation Summary** for the period\n2. Verify Expected = Allocated for each tax type\n3. Fund any shortfalls via manual top-up\n4. Lock the period\n5. Prepare and review BAS\n\n## Balance Verification\n\nThe Trust Account Summary shows:\n- Current balance per tax account\n- Expected obligations for the current period\n- Net position (surplus or shortfall)\n- Historical funding pattern\n\n## Common Issues\n\n- **Under-allocation**: Manual payroll entries not imported — top up manually\n- **Over-allocation**: Rate changes mid-quarter — surplus carries forward\n- **Timing mismatch**: Entries posted after period lock — appear in next period',
        },
      ],
    },
    {
      slug: 'bas-deep-dive',
      title: 'BAS Deep Dive',
      description:
        'Every BAS field explained — W1-W5, GST labels, PAYG instalments, and the Label 9 formula.',
      category: 'PLATFORM',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 35,
      sortOrder: 7,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'bas-field-reference',
          title: 'BAS Field Reference',
          sortOrder: 1,
          estimatedMinutes: 9,
          content:
            '# BAS Field Reference\n\n## PAYGW Section\n\n| Field | Description | Source |\n|-------|-----------|--------|\n| W1 | Total salary, wages, other payments | PAYROLL_GROSS + NON_CASH_BENEFIT |\n| W2 | Amounts withheld from W1 | PAYGW_WITHHELD |\n| W3 | Amounts withheld from investments/ABN | ABN_WITHHOLDING |\n| W4 | Total PAYGW withheld (W2 + W3) | Calculated |\n| W5 | Voluntary agreement amounts | VOLUNTARY_WITHHOLDING |\n\n## GST Section\n\n| Field | Description |\n|-------|------------|\n| 1A | GST on sales |\n| 1B | GST on purchases |\n| 1C | Wine equalisation tax |\n| G1 | Total sales (inc GST) = 1A x 11 |\n| G11 | Non-capital purchases = 1B x 11 |\n\n## Other\n\n| Field | Description |\n|-------|------------|\n| T1-T9 | PAYG instalment fields |\n| F1-F4 | FBT instalment fields |\n| 7A/7B | Luxury car tax payable/refundable |\n| 7D | Fuel tax credits |\n| Label 9 | Total payable/refundable |',
        },
        {
          slug: 'gst-full-bas',
          title: 'GST Classification (Full BAS)',
          sortOrder: 2,
          estimatedMinutes: 9,
          content:
            '# GST Classification (Full BAS)\n\n## Sales Chain\n\n```\nG1 = Total sales (GST-inclusive)\nG2 = Export sales\nG3 = Other GST-free sales\nG4 = Input-taxed sales\nG5 = G2 + G3 + G4\nG6 = G1 - G5 (taxable sales)\nG7 = Adjustments (increasing)\nG8 = G6 + G7\nG9 = 1A (GST on sales) = round(G8 / 11)\n```\n\n## Purchases Chain\n\n```\nG10 = Capital purchases\nG11 = Non-capital purchases\nG12 = G10 + G11\nG13 = Purchases for input-taxed sales\nG14 = Purchases without GST in price\nG15 = Private/non-deductible purchases\nG16 = G13 + G14 + G15\nG17 = G12 - G16 (purchases with GST)\nG18 = Adjustments (reducing)\nG19 = G17 + G18\nG20 = 1B (GST on purchases) = round(G19 / 11)\n```\n\n## Simpler BAS\n\nMicro-businesses (<$10M turnover) can use Simpler BAS, which only requires G1, 1A, and 1B. All G2-G20 fields are zero.',
        },
        {
          slug: 'payg-instalments',
          title: 'PAYG Instalments on BAS',
          sortOrder: 3,
          estimatedMinutes: 8,
          content:
            '# PAYG Instalments on BAS\n\n## What Are PAYG Instalments?\n\nPAYGI is a pre-payment of income tax. The ATO tells you your instalment amount or rate based on your prior year income.\n\n## BAS Fields\n\n| Field | Description |\n|-------|------------|\n| T1 | Instalment income for the quarter |\n| T2 | ATO-notified instalment rate (basis points) |\n| T4 | Calculated instalment = round(T1 x T2 / 10000) |\n| T7 | Varied instalment amount (if you choose to vary) |\n| T9 | PAYG instalment payable = T4 or T7 |\n\n## Variation\n\nIf your income has changed significantly, you can vary your instalment (T7) instead of using the calculated amount (T4). But if you under-estimate by more than 15%, penalties apply.',
        },
        {
          slug: 'label-9-formula',
          title: 'Label 9 — The Bottom Line',
          sortOrder: 4,
          estimatedMinutes: 9,
          content:
            '# Label 9 — The Bottom Line\n\nLabel 9 is the total amount you owe the ATO (or the ATO owes you if negative).\n\n## Full Formula\n\n```\nLabel 9 = GST payable (1A - 1B)\n        + W4 (PAYGW)\n        + W5 (voluntary withholding)\n        + T9 (PAYG instalment)\n        + FBT effective (F1 or varied)\n        + 1C (WET)\n        + 7A (LCT payable)\n        - Label 4 (PAYG credit)\n        - 5A, 5B (instalment credits)\n        - 6A, 6B (deferred credits)\n        - 7B (LCT refundable)\n        - 7D (fuel tax credit)\n```\n\n## Positive vs Negative Label 9\n\n- **Positive**: You owe the ATO — payment due by BAS due date\n- **Negative**: ATO owes you — refund processed (usually 2-4 weeks)\n\n## Verification\n\nClearCompliance calculates Label 9 from source entries and shows the breakdown. Always verify the total matches your expectation before lodging.',
        },
      ],
    },
    {
      slug: 'connectors-ingestion',
      title: 'Connectors & Data Ingestion',
      description: 'Supported integrations, transaction classification, and sync configuration.',
      category: 'PLATFORM',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 20,
      sortOrder: 8,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'supported-integrations',
          title: 'Supported Integrations',
          sortOrder: 1,
          estimatedMinutes: 7,
          content:
            "# Supported Integrations\n\n## Connector Types\n\n| Type | Examples | Data |\n|------|---------|------|\n| ACCOUNTING_SOFTWARE | Xero, MYOB, QuickBooks, Reckon | Invoices, bills, journals |\n| PAYROLL_SYSTEM | KeyPay, Employment Hero | Pay runs, super, STP |\n| BANK_FEED | Basiq | Bank transactions |\n| PAYMENT_GATEWAY | PayTo (mock) | Payment instructions |\n\n## OAuth Connection Flow\n\n1. User clicks \"Connect\" on the integration page\n2. Redirected to the provider's auth page\n3. User authorises ClearCompliance\n4. Tokens stored encrypted (AES-256-GCM)\n5. Account mapping configured\n6. First sync triggered\n\n## Token Management\n\nOAuth tokens are refreshed automatically. If a token expires and can't be refreshed, the integration status changes to EXPIRED and you'll be prompted to re-authorise.",
        },
        {
          slug: 'transaction-classification',
          title: 'Transaction Classification',
          sortOrder: 2,
          estimatedMinutes: 7,
          content:
            "# Transaction Classification\n\n## Automatic Classification\n\nWhen transactions are imported, they're automatically classified based on category and description:\n\n| Category Pattern | Entry Type |\n|-----------------|------------|\n| payroll, salary, wages | PAYROLL_GROSS |\n| gst (positive) | GST_COLLECTED |\n| gst (negative) | GST_PAID |\n| super, superannuation | SUPER_CONTRIBUTED |\n| tax, withhold, paygw | PAYGW_WITHHELD |\n| fringe benefit, fbt | FBT_INSTALMENT |\n| fuel tax, ftc | FUEL_TAX_CREDIT |\n| (unmatched) | UNCLASSIFIED |\n\n## UNCLASSIFIED Review Queue\n\nTransactions that don't match any pattern appear in the review queue. You can manually reclassify them. This training data improves future classification.\n\n## GST Line-Item Decomposition\n\nFor Xero invoices with line items, the system extracts GST amounts from individual lines and creates separate GST_COLLECTED/GST_PAID entries.",
        },
        {
          slug: 'sync-configuration',
          title: 'Scheduled vs Manual Sync',
          sortOrder: 3,
          estimatedMinutes: 6,
          content:
            '# Scheduled vs Manual Sync\n\n## Auto-Ingest Schedule\n\nConfigure how often ClearCompliance syncs with your connectors:\n\n| Frequency | Interval | Best For |\n|-----------|----------|----------|\n| WEEKLY | 7 days | Low-volume businesses |\n| FORTNIGHTLY | 14 days | Standard |\n| MONTHLY | 30 days | Minimal transactions |\n\n## Manual Sync\n\nTrigger a sync at any time from the Integrations page. Useful:\n- Before preparing a BAS\n- After a large batch of invoices\n- To verify new transactions are classified correctly\n\n## Overlap Buffer\n\nEach sync fetches transactions with a 3-day overlap buffer. Idempotency keys prevent duplicates — the same transaction is never imported twice.\n\n## Real-Time Sweep\n\nWhen auto-sweep is enabled, every import (manual or scheduled) triggers an immediate tax allocation. No need to wait for a separate sweep cycle.',
        },
      ],
    },
    {
      slug: 'evidence-packs',
      title: 'Evidence Packs & Audit Trail',
      description:
        'How ClearCompliance creates tamper-evident record-keeping evidence to support ATO audits.',
      category: 'COMPLIANCE',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 35,
      sortOrder: 9,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'hash-chains',
          title: 'Hash Chains & Immutability',
          sortOrder: 1,
          estimatedMinutes: 12,
          content:
            "# Hash Chains & Immutability\n\n## Why Immutability Matters\n\nIn compliance, you need to prove that records haven't been altered after the fact. ClearCompliance achieves this through:\n\n1. **Append-only ledger**: No edits, no deletions\n2. **SHA-256 hash chains**: Each entry is cryptographically linked to the previous\n3. **Ed25519 digital signatures**: Evidence packs are signed\n\n## How Hash Chains Work\n\nEach audit log entry contains:\n- **previousHash**: The hash of the previous entry\n- **currentHash**: SHA-256(canonical(eventFields + previousHash))\n\nIf any entry is modified, its hash changes, breaking the chain for all subsequent entries. This makes tampering detectable.\n\n## Canonical JSON\n\nTo ensure deterministic hashing, all JSON is serialized in canonical form (sorted keys, no whitespace). Same inputs always produce the same hash.",
          quizQuestions: JSON.stringify([
            {
              question: 'What hashing algorithm does ClearCompliance use?',
              options: ['MD5', 'SHA-1', 'SHA-256', 'SHA-512'],
              correctIndex: 2,
              explanation: 'SHA-256 is used for all hash chain computations.',
            },
          ]),
        },
        {
          slug: 'evidence-generation',
          title: 'Generating Evidence Packs',
          sortOrder: 2,
          estimatedMinutes: 12,
          content:
            "# Evidence Pack Generation\n\n## What's Included\n\nAn evidence pack contains:\n1. **manifest.json**: File listing with SHA-256 checksums\n2. **period.json**: Period metadata and status\n3. **ledger_snapshot.json**: All ledger entries for the period\n4. **audit_chain.json**: Audit trail with hash chain\n5. **run_metadata.json**: Generation timestamp, actor, system info\n\n## Verification\n\nEach file is independently checksummed. The manifest contains the root hash (Merkle-style). The entire pack can be verified by:\n1. Recomputing file hashes\n2. Verifying they match the manifest\n3. Checking the Ed25519 signature\n4. Walking the audit chain to verify integrity",
          quizQuestions: JSON.stringify([
            {
              question: 'What signing algorithm is used for evidence packs?',
              options: ['RSA-2048', 'ECDSA P-256', 'Ed25519', 'HMAC-SHA256'],
              correctIndex: 2,
              explanation: 'Ed25519 is used for digital signatures on evidence packs.',
            },
          ]),
        },
        {
          slug: 'audit-readiness',
          title: 'Audit Readiness',
          sortOrder: 3,
          estimatedMinutes: 11,
          content:
            "# Audit Readiness\n\n## What the ATO Expects\n\nWhen the ATO audits your PAYGW or GST, they want:\n1. **Source records**: What was paid and to whom\n2. **Calculation basis**: How withholding was determined\n3. **Reconciliation**: Expected vs actual amounts\n4. **Timeliness**: Were obligations met on time?\n\n## How ClearCompliance Helps\n\n- **Evidence packs** provide all four in a single, verifiable bundle\n- **Field mapping** links every BAS field to source ledger entries\n- **Immutable ledger** proves records haven't been altered\n- **Obligation tracking** shows deadlines were met\n- **Hash chains** make tampering mathematically detectable\n\n## Regulator Portal\n\nEnterprise tier includes read-only regulator tokens. Auditors can access your data directly through time-limited, scoped tokens without needing user credentials.",
          quizQuestions: JSON.stringify([
            {
              question: 'What prevents modifying ledger entries after an audit?',
              options: [
                'Passwords',
                'File permissions',
                'Hash chains + immutability middleware',
                'Database backups',
              ],
              correctIndex: 2,
              explanation:
                'Prisma immutability middleware blocks updates/deletes, and SHA-256 hash chains make modification detectable.',
            },
          ]),
        },
      ],
    },
    // ══════════════════════════════════════════
    // MODULE C: TAX FUNDAMENTALS (10-16)
    // ══════════════════════════════════════════
    {
      slug: 'paygw-fundamentals',
      title: 'PAYGW Fundamentals',
      description:
        'Learn how Pay As You Go Withholding works in Australia — from the ATO coefficient formula to BAS reporting.',
      category: 'PAYGW',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 45,
      sortOrder: 10,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'what-is-paygw',
          title: 'What is PAYGW?',
          sortOrder: 1,
          estimatedMinutes: 10,
          content:
            '# What is PAYGW?\n\nPay As You Go Withholding (PAYGW) is the system by which employers withhold tax from payments to employees and send it to the ATO.\n\n## Key Concepts\n\n- **Employer obligation**: If you have employees, you must withhold tax\n- **ATO coefficient formula**: y = ax - b (NAT 1004)\n- **Pay period types**: Weekly, fortnightly, monthly, quarterly\n- **Tax-free threshold**: $18,200 per year (2025-26)\n\n## How ClearCompliance Handles PAYGW\n\nEvery PAYROLL_GROSS entry triggers a withholding calculation using the ATO-published coefficient formula. The result creates a PAYGW_WITHHELD entry on the designated tax account.\n\n## BAS Reporting\n\n- **W1**: Total salary and wages paid\n- **W2**: Amount withheld from salary and wages\n- **W4**: Total PAYGW withheld',
          quizQuestions: JSON.stringify([
            {
              question: 'What formula does the ATO use for PAYGW calculation?',
              options: ['y = mx + c', 'y = ax - b', 'y = a/x + b', 'y = ax^2'],
              correctIndex: 1,
              explanation:
                'The ATO uses y = ax - b where a and b are coefficients from NAT 1004 Schedule 1.',
            },
            {
              question: 'Which BAS field reports total salary and wages?',
              options: ['W1', 'W2', 'W4', '1A'],
              correctIndex: 0,
              explanation: 'W1 reports total salary, wages and other payments.',
            },
          ]),
        },
        {
          slug: 'coefficient-tables',
          title: 'Understanding Coefficient Tables',
          sortOrder: 2,
          estimatedMinutes: 15,
          content:
            "# ATO Coefficient Tables (NAT 1004)\n\nThe ATO publishes coefficient tables in Schedule 1 of NAT 1004.\n\n## How It Works\n\n1. Determine the employee's gross payment for the pay period\n2. Find the correct bracket based on gross amount and pay period type\n3. Apply: **withholding = a x gross - b**\n4. Round to the nearest dollar\n\n## Scale Types\n\n- **Scale 1**: Resident with tax file number\n- **Scale 2**: Foreign resident\n- **No TFN**: Flat 47% withholding rate\n\n## Debt Loading\n\nExtra withholding for HELP/HECS debt, SFSS, and STSL based on annualised income brackets.",
          quizQuestions: JSON.stringify([
            {
              question: 'What rate applies when no TFN is provided?',
              options: ['0%', '32.5%', '45%', '47%'],
              correctIndex: 3,
              explanation: 'Without a TFN, the top marginal rate of 47% applies.',
            },
          ]),
        },
        {
          slug: 'reconciliation',
          title: 'PAYGW Reconciliation',
          sortOrder: 3,
          estimatedMinutes: 20,
          content:
            '# PAYGW Reconciliation\n\nReconciliation ensures that the amount withheld matches what was expected.\n\n## ClearCompliance Reconciliation\n\n1. **Expected**: Calculated from PAYROLL_GROSS entries using ATO coefficients\n2. **Actual**: Sum of PAYGW_WITHHELD entries on designated tax accounts\n3. **Variance**: |Expected - Actual| / Expected\n\n## Threshold Rules\n\n- < 1%: Pass (green)\n- 1-2%: Warning (yellow)\n- 2-5%: Error (orange)\n- > 5%: Critical (red) — period locking blocked\n\n## Resolution\n\nPost an ADJUSTMENT entry to correct the variance before locking the period.',
          quizQuestions: JSON.stringify([
            {
              question: 'What variance threshold blocks period locking?',
              options: ['1%', '2%', '5%', '10%'],
              correctIndex: 2,
              explanation: 'Variances above 5% are CRITICAL and block period locking.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'gst-compliance',
      title: 'GST Compliance Essentials',
      description: 'Master Goods and Services Tax reporting — from collection to BAS lodgment.',
      category: 'GST',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 40,
      sortOrder: 11,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'gst-basics',
          title: 'GST Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content:
            '# GST Basics\n\nGoods and Services Tax (GST) is a 10% broad-based tax on most goods, services and other items sold or consumed in Australia.\n\n## Key Rules\n\n- **Rate**: 10% (1/11th of GST-inclusive price)\n- **Registration threshold**: $75,000 turnover\n- **Reporting**: Monthly or quarterly via BAS\n- **Input tax credits**: Claim GST on business purchases\n\n## BAS Fields\n\n- **1A**: GST on sales\n- **1B**: GST on purchases\n- **Net GST**: 1A - 1B',
          quizQuestions: JSON.stringify([
            {
              question: 'What is the GST rate in Australia?',
              options: ['5%', '10%', '15%', '20%'],
              correctIndex: 1,
              explanation: 'The GST rate is 10%.',
            },
          ]),
        },
        {
          slug: 'gst-free-supplies',
          title: 'GST-Free and Input-Taxed Supplies',
          sortOrder: 2,
          estimatedMinutes: 15,
          content:
            "# GST-Free and Input-Taxed Supplies\n\n## GST-Free Supplies\n\nNo GST charged: basic food, health services, education, exports.\n\n## Input-Taxed Supplies\n\nNo GST charged and no input credits: financial services, residential rent.\n\n## Impact on BAS\n\n- GST-free sales: Report at G3\n- Input-taxed sales: Don't include in GST calculations\n- You can still claim input credits for GST-free supply purchases",
          quizQuestions: JSON.stringify([
            {
              question: 'Can you claim input credits on purchases for GST-free supplies?',
              options: ['Yes', 'No', 'Only for food', 'Only for exports'],
              correctIndex: 0,
              explanation: 'Yes, you can claim input tax credits for GST-free supply purchases.',
            },
          ]),
        },
        {
          slug: 'bas-lodgment',
          title: 'BAS Lodgment Process',
          sortOrder: 3,
          estimatedMinutes: 15,
          content:
            '# BAS Lodgment\n\n## ClearCompliance BAS Workflow\n\n1. **Lock the period** — freeze entries\n2. **Prepare BAS** — aggregate entries into fields\n3. **Review field mapping** — verify all values\n4. **Lodge** — submit to ATO\n5. **Auto-pay** — BAS_PAYMENT entries on tax accounts\n\n## Field Mapping Traceability\n\nEvery BAS field links back to specific ledger entry IDs, creating a complete audit trail.',
          quizQuestions: JSON.stringify([
            {
              question: 'What entry type can withdraw from designated tax accounts?',
              options: ['ADJUSTMENT', 'REVERSAL', 'BAS_PAYMENT', 'Any type'],
              correctIndex: 2,
              explanation: 'Only BAS_PAYMENT entries can withdraw from designated tax accounts.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'super-guarantee',
      title: 'Superannuation Guarantee',
      description:
        'Employer super obligations — SG rates, maximum contribution base, and quarterly deadlines.',
      category: 'SUPER',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 30,
      sortOrder: 12,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'sg-basics',
          title: 'SG Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content:
            '# Superannuation Guarantee\n\nEmployers must pay super for eligible employees at the SG rate.\n\n## Key Facts (current — from 1 July 2025)\n\n- **SG Rate**: 12% (from 1 July 2025; was 11.5% in 2024-25)\n- **OTE Base**: Ordinary Time Earnings\n- **Maximum contribution base**: indexed each financial year — check the current ATO figure\n- **Payment deadline**: 28 days after quarter end\n- **SG Charge**: Penalty for late/underpaid super\n- **Concessional contributions cap**: $30,000 for 2025-26 ($32,500 from 2026-27)\n\n*Rates change on 1 July. Always confirm the current rate on ato.gov.au.*\n\n## Eligibility\n\n- All employees aged 18+ (no minimum earnings threshold from 2022)\n- Under-18s who work 30+ hours per week',
          quizQuestions: JSON.stringify([
            {
              question: 'What is the current SG rate (from 1 July 2025)?',
              options: ['10.5%', '11%', '11.5%', '12%'],
              correctIndex: 3,
              explanation:
                'The SG rate is 12% from 1 July 2025 (it was 11.5% in the 2024-25 financial year).',
            },
          ]),
        },
        {
          slug: 'sg-calculation',
          title: 'Calculating SG',
          sortOrder: 2,
          estimatedMinutes: 10,
          content:
            '# Calculating Super Guarantee\n\n## Formula\n\nSG = min(OTE, Maximum Contribution Base) x SG Rate\n\n## What Counts as OTE\n\n**Included**: Base salary, shift loadings, commissions, bonuses, allowances\n**Excluded**: Overtime, reimbursements, workers comp',
          quizQuestions: JSON.stringify([
            {
              question: 'Is overtime included in OTE for SG purposes?',
              options: ['Yes', 'No', 'Only for casuals', 'Only over 38 hours'],
              correctIndex: 1,
              explanation: 'Overtime is excluded from OTE.',
            },
          ]),
        },
        {
          slug: 'sg-charge',
          title: 'SG Charge and Penalties',
          sortOrder: 3,
          estimatedMinutes: 10,
          content:
            "# SG Charge\n\nIf you don't pay enough super by the deadline, the SG Charge applies.\n\n## Components\n\n1. **Shortfall amount**: SG calculated on total salary (not just OTE)\n2. **Nominal interest**: 10% per annum on the shortfall\n3. **Administration fee**: $20 per employee per quarter\n\n## Key: SG Charge is NOT tax-deductible\n\nUnlike regular super contributions, the SG Charge cannot be claimed as a deduction.",
          quizQuestions: JSON.stringify([
            {
              question: 'Is the SG Charge tax-deductible?',
              options: ['Yes', 'No', 'Partially', 'Only for small business'],
              correctIndex: 1,
              explanation: 'The SG Charge is NOT tax-deductible.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'fbt-overview',
      title: 'Fringe Benefits Tax',
      description: 'FBT obligations, exemptions, gross-up types, and the BAS interaction.',
      category: 'FBT',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 25,
      sortOrder: 13,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'fbt-basics',
          title: 'FBT Basics',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# Fringe Benefits Tax\n\nFBT is a tax paid by employers on non-cash benefits provided to employees.\n\n## Key Facts\n\n- **FBT Rate**: 47% (2025-26)\n- **FBT Year**: 1 April - 31 March\n- **Lodgment deadline**: 21 May (or 25 June via tax agent)\n\n## Common Fringe Benefits\n\n- Company cars / car parking\n- Entertainment and meals\n- Living-away-from-home allowances\n\n## Gross-Up\n\n- **Type 1**: Employer can claim GST credits (gross-up rate: 2.0802)\n- **Type 2**: Employer cannot claim GST credits (gross-up rate: 1.8868)',
          quizQuestions: JSON.stringify([
            {
              question: 'What is the FBT rate for 2025-26?',
              options: ['30%', '37%', '45%', '47%'],
              correctIndex: 3,
              explanation: 'The FBT rate is 47%.',
            },
          ]),
        },
        {
          slug: 'fbt-exemptions',
          title: 'Common FBT Exemptions',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            '# Common FBT Exemptions\n\n## Key Exemptions\n\n| Exemption | Limit | Details |\n|-----------|-------|---------|\n| Minor benefits | <$300 per benefit | Each benefit assessed individually |\n| Work-related items | No limit | Laptops, tools, protective clothing |\n| Remote area concessions | Varies | Housing, transport in remote areas |\n| Electric vehicles | Up to LCT threshold | Zero-emission vehicles below luxury car tax threshold |\n| Employee contributions | Reduces taxable value | Employee pays part of the benefit cost |\n\n## Minor Benefits (<$300)\n\nBenefits valued at less than $300 are exempt if they are provided infrequently and irregularly. The $300 limit applies to each individual benefit, not the total per employee.\n\n## Work-Related Items\n\nItems primarily for work use are generally exempt: portable electronic devices (one per year), protective clothing, tools of trade, briefcases.',
        },
        {
          slug: 'fbt-bas-interaction',
          title: 'FBT & BAS Interaction',
          sortOrder: 3,
          estimatedMinutes: 9,
          content:
            '# FBT & BAS Interaction\n\n## FBT on the BAS\n\n| Field | Description |\n|-------|------------|\n| F1 | ATO instalment amount (or varied amount) |\n| F2 | Instalment amount from ATO notice |\n| F3 | Varied instalment amount |\n| F4 | Reason for variation |\n\n## How It Works\n\nQuarterly FBT instalments are reported on the BAS. The ATO notifies you of your instalment amount (F2). You can vary it (F3) if your FBT liability has changed.\n\n## NON_CASH_BENEFIT Entries\n\nIn ClearCompliance, vehicle fringe benefits and other non-cash items are recorded as NON_CASH_BENEFIT entries. These are added to W1 (total salary and wages) for PAYGW purposes, as employees must include reportable fringe benefits on their income.\n\n## FBT Gross-Up in W1\n\nIf the grossed-up taxable value of fringe benefits exceeds $2,000 for an employee, the grossed-up amount must be reported on their payment summary and included in W1.',
        },
      ],
    },
    {
      slug: 'paygi-fundamentals',
      title: 'PAYG Instalments',
      description:
        'What PAYG instalments are, calculation methods, and how to vary your instalment.',
      category: 'PAYGI',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 25,
      sortOrder: 14,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'paygi-intro',
          title: 'What Are PAYG Instalments',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# What Are PAYG Instalments\n\nPAYG Instalments (PAYGI) are regular pre-payments of your expected income tax liability.\n\n## Who Must Pay\n\nYou enter the PAYG instalment system when:\n- Your business income exceeds the threshold\n- The ATO sends you a PAYG instalment notice\n\n## How It Works\n\n1. ATO calculates your expected tax based on prior year income\n2. You pay quarterly instalments via your BAS\n3. At year end, instalments are credited against your actual tax bill\n4. Overpayment = refund; underpayment = top-up\n\n## BAS Fields\n\n- T1: Instalment income for the quarter\n- T2: ATO-notified instalment rate\n- T4: Calculated instalment (T1 x T2 / 10000)\n- T7: Varied instalment amount (if varying)\n- T9: PAYG instalment payable',
        },
        {
          slug: 'paygi-calculation',
          title: 'Instalment Calculation Methods',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            '# Instalment Calculation Methods\n\n## Method 1: Rate Method\n\nUse the ATO-notified rate:\n- T4 = round(T1 x T2 / 10000)\n- T1 is your actual instalment income for the quarter\n- T2 is the rate from your ATO notice\n\n## Method 2: Amount Method\n\nPay the ATO-notified amount:\n- Fixed amount per quarter from your notice\n- No need to report income each quarter\n\n## GDP Uplift\n\nThe ATO applies a GDP adjustment factor to prior year amounts. This means your instalment may be slightly higher than your actual prior year quarterly tax.\n\n## ClearCompliance\n\nPAYG_INSTALMENT entries track your instalment obligations. The BAS preparation engine populates T9 from these entries.',
        },
        {
          slug: 'paygi-variation',
          title: 'Varying Your Instalment',
          sortOrder: 3,
          estimatedMinutes: 9,
          content:
            "# Varying Your Instalment\n\n## When to Vary\n\nYou can vary your PAYG instalment if:\n- Your income has decreased significantly\n- You've incurred large deductible expenses\n- Business circumstances have changed\n\n## How to Vary\n\nOn the BAS, use T7 instead of T4:\n- Enter your estimated instalment at T7\n- Provide a reason at T4 (code 1-6)\n\n## Penalty for Under-Variation\n\nIf you vary your instalment and the actual tax is more than 15% above what you estimated, the ATO may impose a penalty (GIC on the shortfall).\n\n## Safe Harbour\n\nNo penalty applies if your varied amount is at least 85% of your actual tax liability for the period.",
        },
      ],
    },
    {
      slug: 'wet-lct',
      title: 'Wine Equalisation Tax & Luxury Car Tax',
      description: 'WET and LCT basics — rates, thresholds, and BAS fields.',
      category: 'OTHER_TAX',
      difficultyLevel: 'ADVANCED',
      estimatedMinutes: 20,
      sortOrder: 15,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'wet-basics',
          title: 'WET Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content:
            '# Wine Equalisation Tax\n\nWET is a tax on wine (including grape wine, cider, perry, mead, and sake) at the wholesale level.\n\n## Key Facts\n\n- **Rate**: 29% of the wholesale value\n- **Who pays**: Producers, wholesalers, importers of wine\n- **BAS field**: 1C (Wine equalisation tax)\n\n## WET Producer Rebate\n\nEligible wine producers can claim a rebate of up to $350,000 per financial year. This significantly reduces or eliminates WET for small producers.\n\n## ClearCompliance\n\nWET_PAYABLE entries track wine tax obligations. The BAS preparation engine includes these in Label 9 as a positive component (amount payable).',
        },
        {
          slug: 'lct-basics',
          title: 'LCT Basics',
          sortOrder: 2,
          estimatedMinutes: 10,
          content:
            '# Luxury Car Tax\n\nLCT applies to cars with a GST-inclusive value above the LCT threshold.\n\n## Key Facts (2025-26)\n\n- **Rate**: 33% on the amount above the threshold\n- **Threshold (fuel-efficient)**: $91,387\n- **Threshold (other)**: $80,567\n- **BAS fields**: 7A (LCT payable), 7B (LCT refundable)\n\n## Calculation\n\nLCT = (GST-inclusive price - threshold) x 10/11 x 33%\n\nThe 10/11 factor removes the GST before applying LCT.\n\n## ClearCompliance\n\nLCT_PAYABLE entries track luxury car tax obligations. LCT_REFUNDABLE entries track refundable amounts (e.g. for primary producers and tourism operators). Both are included in Label 9.',
        },
      ],
    },
    {
      slug: 'fuel-tax-credits',
      title: 'Fuel Tax Credits',
      description: 'Eligibility, rates, record keeping, and claiming fuel tax credits on your BAS.',
      category: 'OTHER_TAX',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 15,
      sortOrder: 16,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'ftc-eligibility',
          title: 'Eligibility & Rates',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            "# Fuel Tax Credits — Eligibility & Rates\n\n## Who Can Claim\n\nBusinesses that use fuel in:\n- Heavy vehicles (>4.5 tonnes GVM) for travelling on public roads\n- Machinery, plant, and equipment\n- Light vehicles for off-road business activities\n\n## Rates\n\nFuel tax credit rates change every 6 months (February and August).\n\n| Use | Rate (approx) |\n|-----|---------------|\n| Heavy vehicles on road | ~24c/litre |\n| Off-road (all vehicles) | ~48c/litre |\n| Auxiliary equipment | ~48c/litre |\n\n## BAS Fields\n\n- **7C**: Total eligible fuel quantity (litres)\n- **7D**: Fuel tax credit amount (reduces Label 9)\n\n## ClearCompliance\n\nFUEL_TAX_CREDIT entries track fuel credit claims. These reduce the Label 9 total (they're a credit, not a debit).",
        },
        {
          slug: 'ftc-records',
          title: 'Record Keeping',
          sortOrder: 2,
          estimatedMinutes: 7,
          content:
            '# Fuel Tax Credits — Record Keeping\n\n## What Records to Keep\n\n- **Fuel purchase receipts** (date, quantity, supplier)\n- **Vehicle logbooks** showing business vs private use\n- **Equipment usage records** for off-road claims\n- **Rate tables** used for calculations\n\n## Retention Period\n\nKeep records for **5 years** from the date of lodgment (or due date, whichever is later).\n\n## Common Errors\n\n- Claiming for fuel used in light vehicles on public roads (not eligible)\n- Using the wrong rate period\n- Not apportioning between business and private use\n- Claiming for fuel in auxiliary equipment of light vehicles',
        },
      ],
    },
    // ══════════════════════════════════════════
    // MODULE D: COMPLIANCE & BEST PRACTICES (17-20)
    // ══════════════════════════════════════════
    {
      slug: 'record-keeping',
      title: 'Record Keeping for Tax',
      description:
        'ATO record keeping requirements and how ClearCompliance maintains compliant records.',
      category: 'COMPLIANCE',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 20,
      sortOrder: 17,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'ato-requirements',
          title: 'ATO Record Keeping Requirements',
          sortOrder: 1,
          estimatedMinutes: 10,
          content:
            '# ATO Record Keeping Requirements\n\n## General Rules\n\n- Keep records for **5 years** from the date you lodge (or the due date)\n- Records can be electronic or paper (electronic preferred)\n- Must be in English (or easily translatable)\n- Must explain all transactions\n\n## What to Keep\n\n| Type | Examples |\n|------|----------|\n| Income | Invoices, receipts, bank statements |\n| Expenses | Receipts, credit card statements |\n| Payroll | Pay slips, TFN declarations, STP reports |\n| GST | Tax invoices, adjustment notes |\n| Assets | Purchase records, depreciation schedules |\n| BAS/IAS | Lodged returns, working papers |\n\n## Penalties for Poor Records\n\n- Failure to keep records: Up to $11,100 per offence\n- ATO may estimate your income (usually unfavourably)\n- Cannot substantiate deductions = deductions disallowed',
        },
        {
          slug: 'clearcompliance-records',
          title: 'How ClearCompliance Maintains Records',
          sortOrder: 2,
          estimatedMinutes: 10,
          content:
            '# How ClearCompliance Maintains Records\n\n## Immutable Ledger\n\nEvery transaction is stored permanently. The Prisma immutability middleware blocks all UPDATE and DELETE operations on LedgerEntry and AuditLog tables.\n\n## Hash-Chained Audit Trail\n\nEvery action is logged with SHA-256 hash chains. If any record is tampered with, the chain breaks — making it mathematically detectable.\n\n## Evidence Packs\n\nFor each BAS period, an evidence pack bundles:\n- All ledger entries\n- BAS field mappings (which entries produced which fields)\n- Audit trail\n- Digital signature\n\n## Retention\n\nClearCompliance retains all data indefinitely. The 5-year ATO requirement is a minimum. For legal protection, longer retention is recommended.\n\n## Connector Metadata\n\nEvery imported transaction retains its original external ID, source connector, and raw metadata. This creates a complete chain: ATO return → BAS field → ledger entry → source transaction → external system.',
        },
      ],
    },
    {
      slug: 'ato-audits',
      title: 'ATO Audits & Reviews',
      description: 'Types of ATO contact, preparing for audits, and responding to findings.',
      category: 'COMPLIANCE',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 25,
      sortOrder: 18,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'types-of-ato-contact',
          title: 'Types of ATO Contact',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# Types of ATO Contact\n\n## Escalation Levels\n\n| Type | Severity | What Happens |\n|------|----------|-------------|\n| **Compliance letter** | Low | Reminder to lodge or pay |\n| **Review** | Medium | ATO checks specific items (e.g. GST claims) |\n| **Audit** | High | Formal examination of records and returns |\n| **Access visit** | High | ATO visits your premises |\n| **Information request** | Varies | Formal notice to provide documents |\n\n## Common Triggers\n\n- Large or unusual claims (e.g. big GST refund)\n- Industry benchmarks — your figures are outliers\n- Third-party data mismatch (STP vs BAS)\n- Late or non-lodgment history\n- Random selection',
        },
        {
          slug: 'preparing-for-audit',
          title: 'Preparing for an Audit',
          sortOrder: 2,
          estimatedMinutes: 9,
          content:
            '# Preparing for an Audit\n\n## What the ATO Looks For\n\n1. **Accuracy**: Do your BAS figures match your records?\n2. **Completeness**: Have you reported all income?\n3. **Substantiation**: Can you prove every claim?\n4. **Timeliness**: Were obligations met on time?\n\n## Using ClearCompliance Evidence Packs\n\nEvidence packs provide auditors with:\n- Complete ledger snapshot for the period\n- BAS field mapping (which entries → which fields)\n- Hash-chained audit trail (proves no tampering)\n- Digital signature (proves authenticity)\n\n## Regulator Portal\n\nEnterprise tier provides read-only regulator tokens. Grant an auditor time-limited access to view your compliance data directly — no downloading, no emailing spreadsheets.\n\n## Preparation Checklist\n\n- [ ] Generate evidence packs for all relevant periods\n- [ ] Verify hash chains are intact\n- [ ] Review reconciliation for any variances\n- [ ] Ensure all BAS returns are lodged\n- [ ] Prepare a summary of any known issues with explanations',
        },
        {
          slug: 'responding-to-findings',
          title: 'Responding to ATO Findings',
          sortOrder: 3,
          estimatedMinutes: 8,
          content:
            '# Responding to ATO Findings\n\n## Amended Assessments\n\nIf the ATO finds errors, they issue an amended assessment:\n- Increased liability + GIC + potential penalty\n- You have 60 days to pay or lodge an objection\n\n## Objections\n\nYou can object to an amended assessment within:\n- **2 years** for individual assessments\n- **4 years** for most other assessments\n\n## Process\n\n1. Review the amended assessment carefully\n2. Identify specific items you disagree with\n3. Gather evidence supporting your position\n4. Lodge a formal objection (in writing)\n5. ATO reviews and issues a decision\n6. If still disagreed, appeal to AAT or Federal Court\n\n## When to Accept\n\nIf the ATO is correct, accept the finding, pay the amended amount, and fix your processes. Disputing a correct finding wastes time and may increase penalties.',
        },
      ],
    },
    {
      slug: 'employer-obligations',
      title: 'Employer Obligations Overview',
      description:
        'Everything employers must do — PAYGW registration, TFN handling, and Single Touch Payroll.',
      category: 'COMPLIANCE',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 25,
      sortOrder: 19,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'what-employers-must-do',
          title: 'What Employers Must Do',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# What Employers Must Do\n\n## Core Obligations\n\n1. **Register for PAYGW** with the ATO\n2. **Withhold tax** from every employee payment (using NAT 1004)\n3. **Report via STP** (Single Touch Payroll) each pay run\n4. **Lodge BAS** quarterly or monthly\n5. **Pay super** (SG rate, within 28 days of quarter end)\n6. **Keep records** for 5 years\n\n## Registration\n\nRegister for PAYGW through the ABR (Australian Business Register) when you:\n- Start paying employees\n- Start making payments to contractors without ABN\n- Become a payer of PAYG withholding amounts\n\n## Penalties for Non-Compliance\n\nFailure to register: Up to $11,100\nFailure to withhold: Personal liability for the amount not withheld\nFailure to report (STP): $210 per 28-day period',
        },
        {
          slug: 'tfn-declarations',
          title: 'TFN Declarations & No-TFN Withholding',
          sortOrder: 2,
          estimatedMinutes: 8,
          content:
            "# TFN Declarations\n\n## Collecting TFNs\n\nNew employees must complete a TFN declaration form within 28 days of starting.\n\n## Handling TFN Data\n\nTFNs are highly sensitive. ClearCompliance follows the ATO's TFN handling guidelines:\n- Encrypted at rest (AES-256-GCM)\n- Never displayed in full (masked)\n- Access restricted to authorised users\n- Audit logged on every access\n\n## No-TFN Withholding\n\nIf an employee doesn't provide a TFN within 28 days:\n- Withhold at the **top rate (47%)** from the first dollar\n- No tax-free threshold applies\n- Continue until TFN is provided\n\n## TFN Exemptions\n\nSome payees are exempt from quoting a TFN:\n- Payees under 18 earning less than $350/week\n- Pensioners (quote pension number instead)",
        },
        {
          slug: 'single-touch-payroll',
          title: 'Single Touch Payroll',
          sortOrder: 3,
          estimatedMinutes: 9,
          content:
            '# Single Touch Payroll (STP)\n\n## What STP Reports\n\nEach pay run, your payroll software reports to the ATO:\n- Gross payment amounts\n- PAYGW amounts\n- Super liability\n- Employee details\n\n## When to Lodge\n\nSTP must be lodged on or before each payday. Most payroll software does this automatically.\n\n## STP Phase 2\n\nSTP Phase 2 (mandatory from January 2022) adds:\n- Income types (salary, closely held, working holiday)\n- Country codes for foreign residents\n- Disaggregation of gross amounts\n\n## Corrections\n\nIf you make an error, lodge an update event in the next pay run. The ATO keeps a running total — corrections replace previous values.\n\n## STP Finalisation\n\nBy 14 July each year, submit an STP finalisation for each employee. This replaces the old payment summary process.',
        },
      ],
    },
    {
      slug: 'annual-tax-calendar',
      title: 'Annual Tax Calendar',
      description: 'Key dates by quarter and annual obligations — never miss a deadline.',
      category: 'COMPLIANCE',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 23,
      sortOrder: 20,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2025-26',
      lessons: [
        {
          slug: 'quarterly-dates',
          title: 'Key Dates by Quarter',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            '# Key Dates by Quarter\n\n## Q1: July-September\n\n| Date | Obligation |\n|------|------------|\n| 14 July | STP finalisation due (prior year) |\n| 21 August | July BAS due (monthly reporters) |\n| 28 July | Q4 BAS due, Q4 Super due, Q1 FBT instalment due |\n| 28 October | Q1 BAS due, Q1 Super due |\n\n## Q2: October-December\n\n| Date | Obligation |\n|------|------------|\n| 28 October | Q2 FBT instalment due |\n| 28 January | Q2 Super due |\n| 28 February | Q2 BAS due, Q3 FBT instalment due |\n\n## Q3: January-March\n\n| Date | Obligation |\n|------|------------|\n| 28 April | Q3 BAS due, Q3 Super due, Q4 FBT instalment due |\n\n## Q4: April-June\n\n| Date | Obligation |\n|------|------------|\n| 21 May | FBT annual return due |\n| 28 July | Q4 BAS due, Q4 Super due |\n\n## ClearCompliance tracks all these dates and sends alerts 14 days and 7 days before each deadline.',
        },
        {
          slug: 'annual-obligations',
          title: 'Annual Obligations',
          sortOrder: 2,
          estimatedMinutes: 7,
          content:
            '# Annual Obligations\n\n## Key Annual Dates\n\n| Date | Obligation |\n|------|------------|\n| 14 July | STP finalisation |\n| 31 October | Income tax return (self-preparers) |\n| 21 May | FBT annual return |\n| 28 August | TPAR (Taxable Payments Annual Report) |\n\n## Income Tax Return\n\nCompany tax return due 28 February (or 15 May via agent). Individuals by 31 October (or agent extension).\n\n## STP Finalisation\n\nBy 14 July, submit an STP finalisation for each employee. This tells the ATO that payroll data for the year is complete.\n\n## TPAR\n\nIf you pay contractors in certain industries (building, cleaning, courier, IT, security), you must lodge a TPAR by 28 August.\n\n## Tax Agent Extensions\n\nUsing a registered tax agent provides significant deadline extensions for most obligations. This is one of the key benefits of the BAS agent model that ClearCompliance supports.',
        },
        {
          slug: 'what-changes-2026-27',
          title: 'What Changes in 2026-27',
          sortOrder: 3,
          estimatedMinutes: 8,
          content:
            '# What Changes in 2026-27\n\nThe 2026-27 financial year (from 1 July 2026) changes several figures this catalogue teaches. The 2025-26 figures in earlier lessons are still correct for 2025-26 — these are the new ones.\n\n## Personal Tax Rates\n\n| Taxable income | 2025-26 | 2026-27 |\n|---|---|---|\n| $0 – $18,200 | Nil | Nil |\n| $18,201 – $45,000 | 16% | **15%** |\n| $45,001 – $135,000 | 30% | 30% |\n| $135,001 – $190,000 | 37% | 37% |\n| $190,001 and over | 45% | 45% |\n\nThe second-bracket cut saves up to $268 a year. A further cut to 14% is legislated for 1 July 2027. The tax-free threshold stays at $18,200.\n\n## Super\n\n- **SG rate**: stays at 12%\n- **Concessional contributions cap**: $30,000 → **$32,500**\n- **Non-concessional cap**: $120,000 → **$130,000**\n- **Payday super**: super must be paid each payday — see the \'Payday Super\' course\n- **Division 296**: an extra 15% tax applies to earnings on the portion of a super balance above $3 million\n\n## Luxury Car Tax\n\n- **Fuel-efficient vehicles**: $91,387 → **$91,661**\n- **Other vehicles**: $80,567 → **$80,809**\n- Rate stays at 33% above the threshold\n\n## Also Announced for 2026-27\n\n- A new $1,000 instant tax deduction for work-related expenses — confirm the details on ato.gov.au before relying on it.\n\n*Figures change every 1 July. Always confirm the current figures on ato.gov.au.*',
        },
      ],
    },
    // ══════════════════════════════════════════
    // MODULE E: 2026-27 CHANGES (21)
    // ══════════════════════════════════════════
    {
      slug: 'payday-super',
      title: 'Payday Super — Paying Super on Payday',
      description:
        'From 1 July 2026 super must be paid each payday, not quarterly. What changes, how to prepare, and what happens if you are late.',
      category: 'SUPER',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 22,
      sortOrder: 21,
      isPublished: true,
      reviewedAt: '2026-11-29',
      appliesToTaxYear: '2026-27',
      lessons: [
        {
          slug: 'payday-super-what-changes',
          title: 'Payday Super — What Changes on 1 July 2026',
          sortOrder: 1,
          estimatedMinutes: 8,
          content:
            "# Payday Super — What Changes on 1 July 2026\n\nFrom 1 July 2026, superannuation guarantee (SG) must be paid at the same time as salary and wages — every payday, not 28 days after the end of the quarter.\n\n## The New Rule\n\n- **Pay on payday**: SG is due on the day you pay wages (the 'qualifying earnings' or QE day)\n- **Received within 7 business days**: the contribution must reach the employee's super fund within 7 business days of payday — the clock runs to receipt by the fund, not to the day you send it\n- **Rate stays 12%**: the SG rate is unchanged at 12% for 2026-27\n- **New calculation base**: SG is calculated on Qualifying Earnings (QE), which replaces Ordinary Time Earnings (OTE) and is broader — it generally includes salary, wages, commissions and salary-sacrificed amounts\n\n## What Stays the Same\n\n- The SG rate (12%) and the SG charge for late or underpaid super\n- Your obligation to pay super for eligible employees\n- Record-keeping: keep super records for 5 years\n\n## What Goes Away\n\n- The quarterly super deadlines (28 October / 28 January / 28 April / 28 July) as the minimum — paying quarterly is no longer enough\n- The ATO Small Business Superannuation Clearing House, which closes on 1 July 2026 — you need another payment method before then\n\n*Check the current rules on ato.gov.au/paydaysuper — the ATO publishes practical guidance, tips and factsheets for employers.*",
        },
        {
          slug: 'payday-super-preparing',
          title: 'Getting Ready for Payday Super',
          sortOrder: 2,
          estimatedMinutes: 7,
          content:
            '# Getting Ready for Payday Super\n\n## Checklist\n\n- [ ] Payroll software set to calculate and send super on every pay run (weekly, fortnightly or monthly)\n- [ ] A payment method that gets money to the fund within 7 business days — allow for clearing-house lag\n- [ ] Cash flow: super now leaves with wages, so the quarterly \'set aside and pay later\' habit has to change — fund super in the same cycle as payroll\n- [ ] New employees: the first super payment for a new employee has up to 20 business days to reach the fund\n- [ ] Out-of-cycle payments (commissions, bonuses): super is due with the payment, subject to the ATO\'s extended timeframes for these\n\n## In ClearCompliance\n\nSuper set-aside still works the same way — allocations are calculated from payroll entries — but the funding rhythm changes: allocate and pay per pay run instead of per quarter. Review the allocation summary before each pay run, not just before the BAS.\n\n## If You Pay Monthly or Irregularly\n\nThe rule follows your pay cycle: whatever day you pay wages is a payday, and the 7-business-day window runs from there.',
        },
        {
          slug: 'payday-super-late',
          title: 'What If Super Is Late Under Payday Super',
          sortOrder: 3,
          estimatedMinutes: 7,
          content:
            "# What If Super Is Late Under Payday Super\n\n## The Consequences\n\n- **SG charge**: late or underpaid super triggers the superannuation guarantee charge — the shortfall, nominal interest and an administration fee, and the charge is not tax-deductible\n- **No more quarterly grace**: a contribution that would have been 'on time' under the old quarterly deadlines can be late under payday super if it reaches the fund more than 7 business days after payday\n- **ATO visibility**: because super is now reported per pay run, the ATO can see late payment much sooner\n\n## First-Year Approach\n\nThe ATO has published a risk-based enforcement approach for the first year of payday super (1 July 2026 – 30 June 2027, PCG 2026/1). That does not remove the obligation — it describes how the ATO will enforce it while employers adjust.\n\n## If You Miss a Payday\n\n1. Pay the outstanding super as soon as possible\n2. Lodge an SG charge statement if the ATO requires one\n3. Talk to your registered tax agent or accountant before the next pay run — do not let a second payday go by unpaid\n\n*This is general education, not tax advice. For your situation, talk to a registered tax agent or accountant.*",
        },
      ],
    },
  ];
}
