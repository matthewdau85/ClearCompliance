/**
 * ClearLearn Service
 *
 * Education module providing compliance training courses,
 * progress tracking, and completion certificates.
 *
 * @module @clearcompliance/api-gateway
 */

import type { PrismaClient } from '@prisma/client';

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

    if (existing) {
      return this.prisma.learnProgress.update({
        where: { id: existing.id },
        data: {
          status,
          quizScore: quizScore ?? existing.quizScore,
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
        quizScore,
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

    // Calculate stats
    const quizScores = progress.filter((p) => p.quizScore !== null).map((p) => p.quizScore!);
    const averageQuizScore =
      quizScores.length > 0
        ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)
        : 100;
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
   * List certificates for a user
   */
  async listCertificates(userId: string, organisationId: string) {
    return this.prisma.learnCertificate.findMany({
      where: { userId, organisationId },
      orderBy: { issuedAt: 'desc' },
    });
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
}

/**
 * Built-in compliance training course content
 */
function getClearLearnCourseData() {
  return [
    {
      slug: 'paygw-fundamentals',
      title: 'PAYGW Fundamentals',
      description:
        'Learn how Pay As You Go Withholding works in Australia — from the ATO coefficient formula to BAS reporting.',
      category: 'PAYGW',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 45,
      sortOrder: 1,
      lessons: [
        {
          slug: 'what-is-paygw',
          title: 'What is PAYGW?',
          sortOrder: 1,
          estimatedMinutes: 10,
          content: `# What is PAYGW?\n\nPay As You Go Withholding (PAYGW) is the system by which employers withhold tax from payments to employees and send it to the ATO.\n\n## Key Concepts\n\n- **Employer obligation**: If you have employees, you must withhold tax\n- **ATO coefficient formula**: y = ax - b (NAT 1004)\n- **Pay period types**: Weekly, fortnightly, monthly, quarterly\n- **Tax-free threshold**: $18,200 per year (2024-25)\n\n## How ClearCompliance Handles PAYGW\n\nEvery PAYROLL_GROSS entry triggers a withholding calculation using the ATO-certified coefficient formula. The result creates a PAYGW_WITHHELD entry on the designated tax account.\n\n## BAS Reporting\n\n- **W1**: Total salary and wages paid\n- **W2**: Amount withheld from salary and wages\n- **W4**: Total PAYGW withheld`,
          quizQuestions: JSON.stringify([
            {
              question: 'What formula does the ATO use for PAYGW calculation?',
              options: ['y = mx + c', 'y = ax - b', 'y = a/x + b', 'y = ax^2'],
              correctIndex: 1,
              explanation:
                'The ATO uses y = ax - b where a and b are coefficients from NAT 1004 Schedule 1.',
            },
            {
              question: 'What is the tax-free threshold for 2024-25?',
              options: ['$15,000', '$18,200', '$20,000', '$21,884'],
              correctIndex: 1,
              explanation: 'The tax-free threshold is $18,200 for the 2024-25 financial year.',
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
          content: `# ATO Coefficient Tables (NAT 1004)\n\nThe ATO publishes coefficient tables in Schedule 1 of NAT 1004. These contain the \'a\' and \'b\' values used in the withholding formula.\n\n## How It Works\n\n1. Determine the employee\'s gross payment for the pay period\n2. Find the correct bracket based on gross amount and pay period type\n3. Apply: **withholding = a × gross - b**\n4. Round to the nearest dollar\n\n## Scale Types\n\n- **Scale 1**: Resident with tax file number\n- **Scale 2**: Foreign resident\n- **No TFN**: Flat 47% withholding rate\n\n## Debt Loading\n\nExtra withholding for:\n- HELP/HECS debt\n- SFSS (Student Financial Supplement Scheme)\n- STSL (Student Start-up Loan)\n\nThese add additional percentage amounts based on annualised income brackets.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What does "a" represent in y = ax - b?',
              options: ['Annual income', 'Coefficient multiplier', 'Account balance', 'Tax rate'],
              correctIndex: 1,
              explanation:
                'The "a" coefficient is the multiplier applied to the gross payment amount.',
            },
            {
              question: 'What rate applies when no TFN is provided?',
              options: ['0%', '32.5%', '45%', '47%'],
              correctIndex: 3,
              explanation:
                'Without a TFN, the top marginal rate of 47% applies to the entire payment.',
            },
          ]),
        },
        {
          slug: 'reconciliation',
          title: 'PAYGW Reconciliation',
          sortOrder: 3,
          estimatedMinutes: 20,
          content: `# PAYGW Reconciliation\n\nReconciliation ensures that the amount withheld matches what was expected based on gross payments.\n\n## ClearCompliance Reconciliation\n\n1. **Expected**: Calculated from PAYROLL_GROSS entries using ATO coefficients\n2. **Actual**: Sum of PAYGW_WITHHELD entries on designated tax accounts\n3. **Variance**: |Expected - Actual| / Expected\n\n## Threshold Rules\n\n- **< 1%**: Pass (green)\n- **1-2%**: Warning (yellow)\n- **2-5%**: Error (orange)\n- **> 5%**: Critical (red) — period locking blocked\n\n## Common Causes of Variance\n\n- Rounding differences across many employees\n- Mid-period rate changes\n- Back-pay or bonus payments\n- Leave loading calculations\n\n## Resolution\n\nPost an ADJUSTMENT entry to correct the variance before locking the period.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What variance threshold blocks period locking?',
              options: ['1%', '2%', '5%', '10%'],
              correctIndex: 2,
              explanation: 'Variances above 5% are CRITICAL and block period locking.',
            },
            {
              question: 'How are corrections made to a locked period?',
              options: [
                'Edit the original entry',
                'Delete and re-post',
                'Post an ADJUSTMENT entry',
                'Reopen and modify',
              ],
              correctIndex: 2,
              explanation:
                'The ledger is immutable. Corrections go in as ADJUSTMENT entries with traceability to the original.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'gst-compliance',
      title: 'GST Compliance Essentials',
      description: 'Master Goods and Services Tax reporting — from collection to BAS lodgement.',
      category: 'GST',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 40,
      sortOrder: 2,
      lessons: [
        {
          slug: 'gst-basics',
          title: 'GST Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content: `# GST Basics\n\nGoods and Services Tax (GST) is a 10% broad-based tax on most goods, services and other items sold or consumed in Australia.\n\n## Key Rules\n\n- **Rate**: 10% (1/11th of GST-inclusive price)\n- **Registration threshold**: $75,000 turnover\n- **Reporting**: Monthly or quarterly via BAS\n- **Input tax credits**: Claim GST on business purchases\n\n## BAS Fields\n\n- **1A**: GST on sales (GST_COLLECTED entries)\n- **1B**: GST on purchases (GST_PAID entries)\n- **Net GST**: 1A - 1B (payable if positive, refund if negative)\n\n## ClearCompliance Handling\n\nGST_COLLECTED entries represent GST you\'ve charged customers.\nGST_PAID entries represent GST you\'ve paid on business purchases.\nThe BAS preparation engine aggregates both to calculate your net GST position.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What is the GST rate in Australia?',
              options: ['5%', '10%', '15%', '20%'],
              correctIndex: 1,
              explanation: 'The GST rate is 10%, or 1/11th of the GST-inclusive price.',
            },
            {
              question: 'Which BAS field reports GST on sales?',
              options: ['W1', 'W2', '1A', '1B'],
              correctIndex: 2,
              explanation: 'Label 1A reports GST on sales. Label 1B reports GST on purchases.',
            },
          ]),
        },
        {
          slug: 'gst-free-supplies',
          title: 'GST-Free and Input-Taxed Supplies',
          sortOrder: 2,
          estimatedMinutes: 15,
          content: `# GST-Free and Input-Taxed Supplies\n\n## GST-Free Supplies\n\nSome supplies are GST-free — no GST is charged:\n- Basic food (fresh fruit, vegetables, bread, milk)\n- Health services (medical, dental)\n- Education (school fees, university)\n- Exports\n\n## Input-Taxed Supplies\n\nSome supplies are input-taxed — no GST charged, but you can\'t claim input credits:\n- Financial services\n- Residential rent\n- Precious metals\n\n## Impact on BAS\n\n- GST-free sales: Report at G3 (Other GST-free sales)\n- Input-taxed sales: Don\'t report in GST calculations\n- You can still claim input credits on purchases related to GST-free supplies`,
          quizQuestions: JSON.stringify([
            {
              question: 'Can you claim input tax credits on purchases for GST-free supplies?',
              options: ['Yes', 'No', 'Only for food', 'Only for exports'],
              correctIndex: 0,
              explanation:
                'Yes, you can claim input tax credits on purchases that relate to making GST-free supplies.',
            },
          ]),
        },
        {
          slug: 'bas-lodgement',
          title: 'BAS Lodgement Process',
          sortOrder: 3,
          estimatedMinutes: 15,
          content: `# BAS Lodgement\n\n## ClearCompliance BAS Workflow\n\n1. **Lock the period** — ensures no more entries can be posted\n2. **Prepare BAS** — system aggregates ledger entries into BAS fields\n3. **Review field mapping** — verify W1, W2, 1A, 1B, Label 9 values\n4. **Lodge** — submit to ATO (framework until DSP registration)\n5. **Auto-pay** — system creates BAS_PAYMENT entries on tax accounts\n\n## Auto-Payment\n\nWhen BAS is lodged with autoPayOnLodge enabled:\n- Creates negative BAS_PAYMENT entry on PAYGW tax account for W2 amount\n- Creates negative BAS_PAYMENT entry on GST tax account for net GST amount\n- These are the ONLY entries that can withdraw from designated tax accounts\n\n## Field Mapping Traceability\n\nEvery BAS field links back to specific ledger entry IDs.\nThis creates a complete audit trail from BAS return → field → source entries.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What entry type can withdraw from designated tax accounts?',
              options: ['ADJUSTMENT', 'REVERSAL', 'BAS_PAYMENT', 'Any type'],
              correctIndex: 2,
              explanation:
                'Only BAS_PAYMENT entries can withdraw from designated tax accounts — this is the one-way escrow rule.',
            },
            {
              question: 'What Label 9 represents on the BAS?',
              options: ['Total sales', 'Total withheld', 'Total payable to ATO', 'Total refund'],
              correctIndex: 2,
              explanation:
                'Label 9 is the total amount payable to the ATO (GST payable + PAYGW withheld).',
            },
          ]),
        },
      ],
    },
    {
      slug: 'super-guarantee',
      title: 'Superannuation Guarantee',
      description:
        'Understand employer super obligations — SG rates, maximum contribution base, and quarterly deadlines.',
      category: 'SUPER',
      difficultyLevel: 'BEGINNER',
      estimatedMinutes: 30,
      sortOrder: 3,
      lessons: [
        {
          slug: 'sg-basics',
          title: 'SG Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content: `# Superannuation Guarantee\n\nEmployers must pay super for eligible employees at the SG rate.\n\n## Key Facts (2024-25)\n\n- **SG Rate**: 11.5%\n- **OTE Base**: Ordinary Time Earnings\n- **Maximum contribution base**: $65,070 per quarter\n- **Payment deadline**: 28 days after quarter end\n- **SG Charge**: Penalty for late/underpaid super\n\n## Eligibility\n\n- All employees aged 18+ (no minimum earnings threshold from 2022)\n- Under-18s who work 30+ hours per week\n- Some contractors treated as employees for SG purposes`,
          quizQuestions: JSON.stringify([
            {
              question: 'What is the SG rate for 2024-25?',
              options: ['10%', '10.5%', '11%', '11.5%'],
              correctIndex: 3,
              explanation: 'The SG rate is 11.5% for the 2024-25 financial year.',
            },
            {
              question: 'When must SG be paid by?',
              options: [
                'End of quarter',
                '14 days after quarter',
                '28 days after quarter',
                'End of following month',
              ],
              correctIndex: 2,
              explanation: 'SG must be paid within 28 days after the end of the relevant quarter.',
            },
          ]),
        },
        {
          slug: 'sg-calculation',
          title: 'Calculating SG',
          sortOrder: 2,
          estimatedMinutes: 10,
          content: `# Calculating Super Guarantee\n\n## Formula\n\nSG = min(OTE, Maximum Contribution Base) × SG Rate\n\n## Quarterly Maximum (2024-25)\n\nMaximum contribution base: $65,070/quarter\nMaximum SG per quarter: $65,070 × 11.5% = $7,483.05\n\n## What Counts as OTE\n\n**Included**: Base salary, shift loadings, commissions, bonuses, allowances\n**Excluded**: Overtime, reimbursements, workers comp\n\n## ClearCompliance\n\nThe SUPER calculator applies the current rate to gross amounts, capping at the maximum contribution base. SUPER_CONTRIBUTED entries track what has been paid.`,
          quizQuestions: JSON.stringify([
            {
              question: 'Is overtime included in OTE for SG purposes?',
              options: ['Yes', 'No', 'Only for casuals', 'Only over 38 hours'],
              correctIndex: 1,
              explanation:
                'Overtime is excluded from Ordinary Time Earnings (OTE) for SG calculation.',
            },
          ]),
        },
        {
          slug: 'sg-charge',
          title: 'SG Charge and Penalties',
          sortOrder: 3,
          estimatedMinutes: 10,
          content: `# SG Charge\n\nIf you don\'t pay enough super by the deadline, the SG Charge applies.\n\n## Components\n\n1. **Shortfall amount**: SG calculated on total salary (not just OTE)\n2. **Nominal interest**: 10% per annum on the shortfall\n3. **Administration fee**: $20 per employee per quarter\n\n## Key Differences\n\n- SG Charge is calculated on TOTAL salary (not OTE)\n- SG Charge is NOT tax-deductible\n- Must be paid to the ATO, not directly to the super fund\n\n## Prevention\n\nClearCompliance tracks super obligations and alerts when deadlines approach. Reconciliation flags under-allocation before the quarter ends.`,
          quizQuestions: JSON.stringify([
            {
              question: 'Is the SG Charge tax-deductible?',
              options: ['Yes', 'No', 'Partially', 'Only for small business'],
              correctIndex: 1,
              explanation:
                'The SG Charge is NOT tax-deductible, unlike regular super contributions.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'evidence-packs',
      title: 'Evidence Packs & Audit Trail',
      description: 'How ClearCompliance creates tamper-proof compliance evidence for ATO audits.',
      category: 'COMPLIANCE',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 35,
      sortOrder: 4,
      lessons: [
        {
          slug: 'hash-chains',
          title: 'Hash Chains & Immutability',
          sortOrder: 1,
          estimatedMinutes: 12,
          content: `# Hash Chains & Immutability\n\n## Why Immutability Matters\n\nIn compliance, you need to prove that records haven\'t been altered after the fact. ClearCompliance achieves this through:\n\n1. **Append-only ledger**: No edits, no deletions\n2. **SHA-256 hash chains**: Each entry is cryptographically linked to the previous\n3. **Ed25519 digital signatures**: Evidence packs are signed\n\n## How Hash Chains Work\n\nEach audit log entry contains:\n- **previousHash**: The hash of the previous entry\n- **currentHash**: SHA-256(canonical(eventFields + previousHash))\n\nIf any entry is modified, its hash changes, breaking the chain for all subsequent entries. This makes tampering detectable.\n\n## Canonical JSON\n\nTo ensure deterministic hashing, all JSON is serialized in canonical form (sorted keys, no whitespace). Same inputs always produce the same hash.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What hashing algorithm does ClearCompliance use for hash chains?',
              options: ['MD5', 'SHA-1', 'SHA-256', 'SHA-512'],
              correctIndex: 2,
              explanation: 'SHA-256 is used for all hash chain computations.',
            },
            {
              question: 'What happens if an entry in the middle of the chain is modified?',
              options: [
                'Nothing',
                'Only that entry is affected',
                'All subsequent entries become invalid',
                'The database rolls back',
              ],
              correctIndex: 2,
              explanation:
                'Modifying any entry breaks the chain for all entries that follow, as their previousHash no longer matches.',
            },
          ]),
        },
        {
          slug: 'evidence-generation',
          title: 'Generating Evidence Packs',
          sortOrder: 2,
          estimatedMinutes: 12,
          content: `# Evidence Pack Generation\n\n## What\'s Included\n\nAn evidence pack contains:\n1. **manifest.json**: File listing with SHA-256 checksums\n2. **period.json**: Period metadata and status\n3. **ledger_snapshot.json**: All ledger entries for the period\n4. **audit_chain.json**: Audit trail with hash chain\n5. **run_metadata.json**: Generation timestamp, actor, system info\n\n## Verification\n\nEach file is independently checksummed. The manifest contains the root hash (Merkle-style). The entire pack can be verified by:\n1. Recomputing file hashes\n2. Verifying they match the manifest\n3. Checking the Ed25519 signature\n4. Walking the audit chain to verify integrity`,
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
          content: `# Audit Readiness\n\n## What the ATO Expects\n\nWhen the ATO audits your PAYGW or GST, they want:\n1. **Source records**: What was paid and to whom\n2. **Calculation basis**: How withholding was determined\n3. **Reconciliation**: Expected vs actual amounts\n4. **Timeliness**: Were obligations met on time?\n\n## How ClearCompliance Helps\n\n- **Evidence packs** provide all four in a single, verifiable bundle\n- **Field mapping** links every BAS field to source ledger entries\n- **Immutable ledger** proves records haven\'t been altered\n- **Obligation tracking** shows deadlines were met\n- **Hash chains** make tampering mathematically detectable\n\n## Regulator Portal\n\nEnterprise tier includes read-only regulator tokens. Auditors can access your data directly through time-limited, scoped tokens without needing user credentials.`,
          quizQuestions: JSON.stringify([
            {
              question: 'What prevents someone from modifying ledger entries after an audit?',
              options: [
                'Passwords',
                'File permissions',
                'Hash chains + immutability middleware',
                'Database backups',
              ],
              correctIndex: 2,
              explanation:
                'The combination of Prisma immutability middleware (blocks updates/deletes) and SHA-256 hash chains makes modification both impossible and detectable.',
            },
          ]),
        },
      ],
    },
    {
      slug: 'fbt-overview',
      title: 'Fringe Benefits Tax',
      description: 'Learn about FBT obligations, gross-up types, and reporting requirements.',
      category: 'FBT',
      difficultyLevel: 'INTERMEDIATE',
      estimatedMinutes: 25,
      sortOrder: 5,
      lessons: [
        {
          slug: 'fbt-basics',
          title: 'FBT Basics',
          sortOrder: 1,
          estimatedMinutes: 10,
          content: `# Fringe Benefits Tax\n\nFBT is a tax paid by employers on non-cash benefits provided to employees.\n\n## Key Facts\n\n- **FBT Rate**: 47% (2024-25)\n- **FBT Year**: 1 April - 31 March\n- **Lodgement deadline**: 21 May (or 25 June via tax agent)\n\n## Common Fringe Benefits\n\n- Company cars / car parking\n- Entertainment and meals\n- Living-away-from-home allowances\n- Loan fringe benefits\n- Property fringe benefits\n\n## Gross-Up\n\nFBT is calculated on the \"grossed-up\" value:\n- **Type 1**: Employer can claim GST credits (gross-up rate: 2.0802)\n- **Type 2**: Employer cannot claim GST credits (gross-up rate: 1.8868)`,
          quizQuestions: JSON.stringify([
            {
              question: 'What is the FBT rate for 2024-25?',
              options: ['30%', '37%', '45%', '47%'],
              correctIndex: 3,
              explanation:
                'The FBT rate is 47%, equal to the top marginal income tax rate plus Medicare levy.',
            },
            {
              question: 'Which gross-up type applies when the employer CAN claim GST credits?',
              options: ['Type 1', 'Type 2', 'Type 3', 'No gross-up'],
              correctIndex: 0,
              explanation:
                'Type 1 gross-up (2.0802) applies when the employer is entitled to a GST credit on the benefit.',
            },
          ]),
        },
      ],
    },
  ];
}
