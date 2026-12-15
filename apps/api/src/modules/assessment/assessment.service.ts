import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { randomUUID } from 'node:crypto';
import {
  createAssessmentRubricSchema,
  createEvidenceSubmissionSchema,
  createJournalEntrySchema,
  moderateAssessmentSchema,
  reviewEvidenceSubmissionSchema,
  submitAssessmentSchema,
  type CreateAssessmentRubricInput,
  type CreateEvidenceSubmissionInput,
  type CreateJournalEntryInput,
  type ModerateAssessmentInput,
  type ReviewEvidenceSubmissionInput,
  type SubmitAssessmentInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class AssessmentService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private parse<T>(schema: { safeParse(value: unknown): { success: boolean; data?: T; error?: { flatten(): unknown } } }, value: unknown): T {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new BadRequestException(parsed.error?.flatten());
    return parsed.data as T;
  }

  private async ownedStudent(principal: AuthenticatedPrincipal) {
    const student = await this.prisma.student.findFirst({
      where: { userId: principal.userId, mergedIntoStudentId: null },
      select: { id: true },
    });
    if (!student) throw new ForbiddenException('Link a verified student profile before using assessment records');
    return student;
  }

  private async ownedCourseEnrolment(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, courseEnrolmentId: string) {
    const student = await this.ownedStudent(principal);
    const courseEnrolment = await this.prisma.courseEnrolment.findFirst({
      where: {
        id: courseEnrolmentId,
        status: { in: ['ENROLLED', 'COMPLETED'] },
        studentEnrolment: {
          studentId: student.id,
          institutionId: tenant.institutionId,
          isCurrent: true,
          verificationStatus: 'VERIFIED',
        },
      },
      include: {
        batch: true,
        courseOffering: { include: { courseVersion: true } },
        studentEnrolment: true,
      },
    });
    if (!courseEnrolment) throw new NotFoundException('Verified course enrolment not found');
    return courseEnrolment;
  }

  async createRubric(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateAssessmentRubricInput, requestId?: string) {
    const input = this.parse(createAssessmentRubricSchema, raw);
    const courseVersion = await this.prisma.courseVersion.findFirst({
      where: {
        id: input.courseVersionId,
        approvalStatus: 'APPROVED',
        offerings: { some: { offeringInstitutionId: tenant.institutionId, isPublished: true } },
      },
      select: { id: true },
    });
    if (!courseVersion) throw new ForbiddenException('Course version is not an approved published offering at this institution');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const rubric = await tx.assessmentRubric.create({
          data: {
            institutionId: tenant.institutionId,
            courseVersionId: courseVersion.id,
            code: input.code,
            title: input.title,
            description: input.description,
            maximumMarks: input.maximumMarks,
            passMarks: input.passMarks,
            status: 'DRAFT',
            effectiveFrom: input.effectiveFrom,
            effectiveTo: input.effectiveTo,
            createdBy: principal.userId,
          },
        });
        await tx.rubricCriterion.createMany({
          data: input.criteria.map((criterion) => ({
            rubricId: rubric.id,
            code: criterion.code,
            title: criterion.title,
            description: criterion.description,
            maximumMarks: criterion.maximumMarks,
            sortOrder: criterion.sortOrder,
          })),
        });
        await this.audit.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'ASSESSMENT_RUBRIC_CREATED',
          entityType: 'AssessmentRubric',
          entityId: rubric.id,
          newValue: { code: rubric.code, maximumMarks: input.maximumMarks, passMarks: input.passMarks },
          requestId,
        });
        return tx.assessmentRubric.findUnique({
          where: { id: rubric.id },
          include: { criteria: { orderBy: { sortOrder: 'asc' } } },
        });
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('Rubric code already exists for this course version');
      }
      throw error;
    }
  }

  async listRubrics(tenant: ResolvedTenantContext) {
    return this.prisma.assessmentRubric.findMany({
      where: { institutionId: tenant.institutionId },
      include: { criteria: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createJournalEntry(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateJournalEntryInput, requestId?: string) {
    const input = this.parse(createJournalEntrySchema, raw);
    const courseEnrolment = await this.ownedCourseEnrolment(principal, tenant, input.courseEnrolmentId);
    if (input.learningSessionId) {
      if (!courseEnrolment.batchId) throw new ForbiddenException('Course enrolment is not allocated to a batch');
      const session = await this.prisma.learningSession.findFirst({
        where: { id: input.learningSessionId, batchId: courseEnrolment.batchId },
        select: { id: true },
      });
      if (!session) throw new ForbiddenException('Learning session is not linked to this course enrolment');
    }
    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.learningJournalEntry.create({
        data: {
          studentEnrolmentId: courseEnrolment.studentEnrolmentId,
          courseEnrolmentId: courseEnrolment.id,
          ...(input.learningSessionId ? { learningSessionId: input.learningSessionId } : {}),
          title: input.title,
          content: input.content,
          status: input.submit ? 'SUBMITTED' : 'DRAFT',
          submittedBy: principal.userId,
          submittedAt: input.submit ? new Date() : null,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: input.submit ? 'LEARNING_JOURNAL_SUBMITTED' : 'LEARNING_JOURNAL_SAVED',
        entityType: 'LearningJournalEntry',
        entityId: entry.id,
        newValue: { status: entry.status },
        requestId,
      });
      return entry;
    });
  }

  async ownJournal(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.ownedStudent(principal);
    return this.prisma.learningJournalEntry.findMany({
      where: { studentEnrolment: { studentId: student.id, institutionId: tenant.institutionId } },
      include: { evidence: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async submitEvidence(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateEvidenceSubmissionInput, requestId?: string) {
    const input = this.parse(createEvidenceSubmissionSchema, raw);
    const courseEnrolment = await this.ownedCourseEnrolment(principal, tenant, input.courseEnrolmentId);
    if (input.journalEntryId) {
      const journal = await this.prisma.learningJournalEntry.findFirst({
        where: { id: input.journalEntryId, courseEnrolmentId: courseEnrolment.id, submittedBy: principal.userId },
        select: { id: true },
      });
      if (!journal) throw new ForbiddenException('Journal entry is not owned by this student');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const storageKey = `${tenant.institutionId}/${courseEnrolment.id}/${randomUUID()}/${input.fileName}`;
        const evidence = await tx.evidenceSubmission.create({
          data: {
            institutionId: tenant.institutionId,
            studentEnrolmentId: courseEnrolment.studentEnrolmentId,
            courseEnrolmentId: courseEnrolment.id,
            journalEntryId: input.journalEntryId,
            title: input.title,
            fileName: input.fileName,
            mimeType: input.mimeType,
            sizeBytes: input.sizeBytes,
            sha256: input.sha256.toLowerCase(),
            storageKey,
            submittedBy: principal.userId,
          },
        });
        await this.audit.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'EVIDENCE_SUBMITTED',
          entityType: 'EvidenceSubmission',
          entityId: evidence.id,
          newValue: { status: evidence.status, sha256: evidence.sha256, storageKey },
          requestId,
        });
        return evidence;
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('This evidence hash is already submitted for this course enrolment');
      }
      throw error;
    }
  }

  async ownEvidence(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.ownedStudent(principal);
    return this.prisma.evidenceSubmission.findMany({
      where: { institutionId: tenant.institutionId, studentEnrolment: { studentId: student.id, isCurrent: true } },
      include: { reviewEvents: true },
      orderBy: { submittedAt: 'desc' },
    });
  }

  private async assertAssignedEvidence(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, evidence: { courseEnrolment: { batch: { evaluatorUserId: string | null; trainerUserId: string | null } | null } }) {
    if (/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode)) {
      const batch = evidence.courseEnrolment.batch;
      if (!batch || ![batch.evaluatorUserId, batch.trainerUserId].includes(principal.userId)) {
        throw new ForbiddenException('Evidence is not assigned to this evaluator');
      }
    }
  }

  async pendingEvidence(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const evidence = await this.prisma.evidenceSubmission.findMany({
      where: { institutionId: tenant.institutionId, status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } },
      include: { courseEnrolment: { include: { batch: true, studentEnrolment: { include: { student: true } } } }, reviewEvents: true },
      orderBy: { submittedAt: 'asc' },
    });
    if (!/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode)) return evidence;
    return evidence.filter((item) => {
      const batch = item.courseEnrolment.batch;
      return Boolean(batch && [batch.evaluatorUserId, batch.trainerUserId].includes(principal.userId));
    });
  }

  async reviewEvidence(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, evidenceId: string, raw: ReviewEvidenceSubmissionInput, requestId?: string) {
    const input = this.parse(reviewEvidenceSubmissionSchema, raw);
    const evidence = await this.prisma.evidenceSubmission.findFirst({
      where: { id: evidenceId, institutionId: tenant.institutionId, status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'RETURNED'] } },
      include: { courseEnrolment: { include: { batch: true } } },
    });
    if (!evidence) throw new NotFoundException('Evidence submission not found');
    await this.assertAssignedEvidence(principal, tenant, evidence);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.evidenceSubmission.update({
        where: { id: evidenceId },
        data: { status: input.decision, reviewedBy: principal.userId },
        include: { reviewEvents: true },
      });
      await tx.evidenceReviewEvent.create({
        data: { evidenceSubmissionId: evidenceId, actorUserId: principal.userId, decision: input.decision, reason: input.reason },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'EVIDENCE_REVIEWED',
        entityType: 'EvidenceSubmission',
        entityId: evidenceId,
        previousValue: { status: evidence.status },
        newValue: { status: input.decision },
        reason: input.reason,
        requestId,
      });
      return updated;
    });
  }

  async submitAssessment(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: SubmitAssessmentInput, requestId?: string) {
    const input = this.parse(submitAssessmentSchema, raw);
    const courseEnrolment = await this.prisma.courseEnrolment.findFirst({
      where: { id: input.courseEnrolmentId, status: { in: ['ENROLLED', 'COMPLETED'] } },
      include: { batch: true, courseOffering: { include: { courseVersion: true } } },
    });
    if (!courseEnrolment) throw new NotFoundException('Course enrolment not found');
    if (
      courseEnrolment.courseOffering.offeringInstitutionId !== tenant.institutionId ||
      !courseEnrolment.batch
    ) {
      throw new ForbiddenException('Course enrolment is outside this institution');
    }
    if (
      /EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode) &&
      ![courseEnrolment.batch.evaluatorUserId, courseEnrolment.batch.trainerUserId].includes(principal.userId)
    ) {
      throw new ForbiddenException('Assessment is not assigned to this evaluator');
    }
    const rubric = await this.prisma.assessmentRubric.findFirst({
      where: {
        id: input.rubricId,
        institutionId: tenant.institutionId,
        courseVersionId: courseEnrolment.courseOffering.courseVersionId,
        status: 'ACTIVE',
        effectiveFrom: { lte: new Date() },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: new Date() } }],
      },
      include: { criteria: true },
    });
    if (!rubric) throw new NotFoundException('Active rubric not found for this course enrolment');
    if (input.criterionScores.length !== rubric.criteria.length) {
      throw new BadRequestException('Every rubric criterion must receive exactly one score');
    }
    const criterionById = new Map(rubric.criteria.map((criterion) => [criterion.id, criterion]));
    let totalScore = 0;
    for (const score of input.criterionScores) {
      const criterion = criterionById.get(score.criterionId);
      if (!criterion) throw new BadRequestException('Criterion is not part of this rubric');
      if (score.score > Number(criterion.maximumMarks)) {
        throw new BadRequestException('Criterion score exceeds its maximum marks');
      }
      totalScore += score.score;
    }
    if (totalScore > Number(rubric.maximumMarks) || input.criterionScores.some((score) => score.score < 0)) {
      throw new BadRequestException('Assessment total or criterion scores are invalid');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const submission = await tx.assessmentSubmission.create({
          data: {
            courseEnrolmentId: courseEnrolment.id,
            rubricId: rubric.id,
            evaluatorUserId: principal.userId,
            totalScore,
            feedback: input.feedback,
            status: 'SUBMITTED',
            submittedAt: new Date(),
          },
        });
        await tx.criterionScore.createMany({
          data: input.criterionScores.map((score) => ({
            assessmentSubmissionId: submission.id,
            criterionId: score.criterionId,
            score: score.score,
            feedback: score.feedback,
          })),
        });
        await tx.assessmentEvent.create({
          data: {
            assessmentSubmissionId: submission.id,
            actorUserId: principal.userId,
            action: 'ASSESSMENT_SUBMITTED',
            newValue: { status: 'SUBMITTED', totalScore },
          },
        });
        await this.audit.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'ASSESSMENT_SUBMITTED',
          entityType: 'AssessmentSubmission',
          entityId: submission.id,
          newValue: { status: 'SUBMITTED', totalScore },
          requestId,
        });
        return tx.assessmentSubmission.findUnique({
          where: { id: submission.id },
          include: { criterionScores: true, events: true },
        });
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('An assessment submission already exists for this course and rubric');
      }
      throw error;
    }
  }

  async pendingAssessments(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const submissions = await this.prisma.assessmentSubmission.findMany({
      where: {
        status: { in: ['SUBMITTED', 'MODERATION_REQUIRED', 'RETURNED'] },
        rubric: { institutionId: tenant.institutionId },
      },
      include: {
        rubric: { include: { criteria: true } },
        courseEnrolment: { include: { batch: true, studentEnrolment: { include: { student: true } } } },
        criterionScores: true,
        events: true,
      },
      orderBy: { submittedAt: 'asc' },
    });
    if (!/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode)) return submissions;
    return submissions.filter((submission) => {
      const batch = submission.courseEnrolment.batch;
      return Boolean(batch && [batch.evaluatorUserId, batch.trainerUserId].includes(principal.userId));
    });
  }

  async moderateAssessment(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, submissionId: string, raw: ModerateAssessmentInput, requestId?: string) {
    const input = this.parse(moderateAssessmentSchema, raw);
    const submission = await this.prisma.assessmentSubmission.findFirst({
      where: {
        id: submissionId,
        rubric: { institutionId: tenant.institutionId },
        status: { in: ['SUBMITTED', 'MODERATION_REQUIRED', 'RETURNED'] },
      },
      include: { criterionScores: true, rubric: true },
    });
    if (!submission) throw new NotFoundException('Assessment submission not found');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.assessmentSubmission.update({
        where: { id: submissionId },
        data: {
          status: input.decision,
          moderatedBy: principal.userId,
          moderatedAt: new Date(),
        },
        include: { criterionScores: true, events: true },
      });
      await tx.assessmentEvent.create({
        data: {
          assessmentSubmissionId: submissionId,
          actorUserId: principal.userId,
          action: 'ASSESSMENT_MODERATED',
          reason: input.reason,
          previousValue: { status: submission.status },
          newValue: { status: input.decision },
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ASSESSMENT_MODERATED',
        entityType: 'AssessmentSubmission',
        entityId: submissionId,
        previousValue: { status: submission.status },
        newValue: { status: input.decision },
        reason: input.reason,
        requestId,
      });
      return updated;
    });
  }
}
