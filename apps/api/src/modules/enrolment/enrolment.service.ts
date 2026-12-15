import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { CourseEnrolmentStatus, VerificationStatus } from '@nclms/types';
import {
  allocateBatchSchema,
  createBatchSchema,
  selectCourseSchema,
  type AllocateBatchInput,
  type CreateBatchInput,
  type SelectCourseInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface BasketEligibilityItem {
  offeringId: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  eligible: boolean;
  waitlistAvailable: boolean;
  reasons: string[];
}

@Injectable()
export class EnrolmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async createBatch(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateBatchInput,
    requestId?: string,
  ) {
    const parsed = createBatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const offering = await this.prisma.courseOffering.findUnique({
      where: { id: input.courseOfferingId },
    });
    if (!offering) {
      throw new NotFoundException('Course offering not found');
    }
    if (offering.offeringInstitutionId !== tenant.institutionId) {
      throw new ForbiddenException('Course offering does not belong to the active institution');
    }

    const batch = await this.prisma.batch.create({
      data: {
        courseOfferingId: input.courseOfferingId,
        code: input.code,
        capacity: input.capacity,
        scheduleSlot: input.scheduleSlot,
        trainerUserId: input.trainerUserId,
        evaluatorUserId: input.evaluatorUserId,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'BATCH_CREATED',
      entityType: 'Batch',
      entityId: batch.id,
      newValue: { courseOfferingId: batch.courseOfferingId, code: batch.code },
      requestId,
    });

    return batch;
  }

  private evaluateOfferingEligibility(params: {
    studentVerificationStatus: string;
    hasCurriculum: boolean;
    semesterMaxCredits: number | null;
    categoryMaxCredits: number | null;
    currentSemesterCredits: number;
    currentCategoryCredits: number;
    offeringCredits: number;
    offeringSlot: string | null;
    existingSlots: string[];
    alreadyEnrolled: boolean;
    activeEnrolledCount: number;
    capacity: number;
  }): { eligible: boolean; waitlistAvailable: boolean; reasons: string[] } {
    const reasons: string[] = [];

    if (params.studentVerificationStatus !== VerificationStatus.VERIFIED) {
      reasons.push('PROFILE_NOT_VERIFIED');
    }
    if (!params.hasCurriculum) {
      reasons.push('CURRICULUM_NOT_ASSIGNED');
    }
    if (params.alreadyEnrolled) {
      reasons.push('ALREADY_ENROLLED');
    }
    if (
      params.semesterMaxCredits !== null &&
      params.currentSemesterCredits + params.offeringCredits > params.semesterMaxCredits
    ) {
      reasons.push('SEMESTER_CREDIT_CAP_EXCEEDED');
    }
    if (
      params.categoryMaxCredits !== null &&
      params.currentCategoryCredits + params.offeringCredits > params.categoryMaxCredits
    ) {
      reasons.push('CATEGORY_CAP_EXCEEDED');
    }
    if (params.offeringSlot && params.existingSlots.includes(params.offeringSlot)) {
      reasons.push('TIMETABLE_CONFLICT');
    }

    const isFull = params.activeEnrolledCount >= params.capacity;
    if (isFull) {
      reasons.push('CAPACITY_FULL');
    }

    const blockingReasons = reasons.filter((r) => r !== 'CAPACITY_FULL');
    return {
      eligible: reasons.length === 0,
      waitlistAvailable: isFull && blockingReasons.length === 0,
      reasons,
    };
  }

  async getCourseBasket(
    tenant: ResolvedTenantContext,
    studentEnrolmentId: string,
  ): Promise<BasketEligibilityItem[]> {
    const enrolment = await this.prisma.studentEnrolment.findUnique({
      where: { id: studentEnrolmentId },
      include: {
        curriculumVersion: {
          include: { categoryRequirements: true },
        },
        courseEnrolments: {
          where: { status: { not: CourseEnrolmentStatus.DROPPED } },
          include: {
            courseOffering: {
              include: {
                courseVersion: { include: { courseMaster: true } },
              },
            },
          },
        },
      },
    });

    if (!enrolment) {
      throw new NotFoundException('Student enrolment not found');
    }
    if (enrolment.institutionId !== tenant.institutionId) {
      throw new ForbiddenException('Student enrolment does not belong to the active institution');
    }

    const offerings = await this.prisma.courseOffering.findMany({
      where: {
        offeringInstitutionId: tenant.institutionId,
        semester: enrolment.semester,
        isPublished: true,
      },
      include: {
        courseVersion: {
          include: { courseMaster: true },
        },
        _count: {
          select: {
            courseEnrolments: {
              where: {
                status: {
                  in: [CourseEnrolmentStatus.ENROLLED, CourseEnrolmentStatus.PENDING_APPROVAL],
                },
              },
            },
          },
        },
      },
    });

    const currentSemesterCredits = enrolment.courseEnrolments.reduce(
      (sum, ce) => sum + (ce.courseOffering.courseVersion.approvedCredits ?? 0),
      0,
    );
    const existingSlots = enrolment.courseEnrolments
      .map((ce) => ce.courseOffering.scheduleSlot)
      .filter((s): s is string => Boolean(s));

    return offerings.map((off) => {
      const categoryId = off.courseVersion.courseMaster.categoryId;
      const categoryReq = enrolment.curriculumVersion?.categoryRequirements.find(
        (r) => r.categoryId === categoryId,
      );
      const currentCategoryCredits = enrolment.courseEnrolments
        .filter((ce) => ce.courseOffering.courseVersion.courseMaster.categoryId === categoryId)
        .reduce((sum, ce) => sum + (ce.courseOffering.courseVersion.approvedCredits ?? 0), 0);

      const offeringCredits = off.courseVersion.approvedCredits ?? 0;
      const alreadyEnrolled = enrolment.courseEnrolments.some(
        (ce) => ce.courseOfferingId === off.id,
      );

      const evalResult = this.evaluateOfferingEligibility({
        studentVerificationStatus: enrolment.verificationStatus,
        hasCurriculum: Boolean(enrolment.curriculumVersion),
        semesterMaxCredits: enrolment.curriculumVersion?.semesterMaxCredits ?? null,
        categoryMaxCredits: categoryReq?.maxCredits ?? null,
        currentSemesterCredits,
        currentCategoryCredits,
        offeringCredits,
        offeringSlot: off.scheduleSlot,
        existingSlots,
        alreadyEnrolled,
        activeEnrolledCount: off._count.courseEnrolments,
        capacity: off.capacity,
      });

      return {
        offeringId: off.id,
        courseCode: off.courseVersion.courseMaster.code,
        courseTitle: off.courseVersion.title,
        credits: offeringCredits,
        ...evalResult,
      };
    });
  }

  async selectCourse(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: SelectCourseInput,
    requestId?: string,
  ) {
    const parsed = selectCourseSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { studentEnrolmentId, courseOfferingId } = parsed.data;

    const [enrolment, offering] = await Promise.all([
      this.prisma.studentEnrolment.findUnique({
        where: { id: studentEnrolmentId },
        include: {
          curriculumVersion: { include: { categoryRequirements: true } },
          courseEnrolments: {
            where: { status: { not: CourseEnrolmentStatus.DROPPED } },
            include: {
              courseOffering: {
                include: { courseVersion: { include: { courseMaster: true } } },
              },
            },
          },
        },
      }),
      this.prisma.courseOffering.findUnique({
        where: { id: courseOfferingId },
        include: {
          courseVersion: { include: { courseMaster: true } },
          _count: {
            select: {
              courseEnrolments: {
                where: {
                  status: {
                    in: [CourseEnrolmentStatus.ENROLLED, CourseEnrolmentStatus.PENDING_APPROVAL],
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    if (!enrolment || !offering) {
      throw new NotFoundException('Student enrolment or course offering not found');
    }
    if (
      enrolment.institutionId !== tenant.institutionId ||
      offering.offeringInstitutionId !== tenant.institutionId
    ) {
      throw new ForbiddenException('Enrolment and offering must belong to the active institution');
    }
    if (!offering.isPublished) {
      throw new BadRequestException('Course offering is not published for selection');
    }

    const categoryId = offering.courseVersion.courseMaster.categoryId;
    const categoryReq = enrolment.curriculumVersion?.categoryRequirements.find(
      (r) => r.categoryId === categoryId,
    );
    const currentSemesterCredits = enrolment.courseEnrolments.reduce(
      (sum, ce) => sum + (ce.courseOffering.courseVersion.approvedCredits ?? 0),
      0,
    );
    const currentCategoryCredits = enrolment.courseEnrolments
      .filter((ce) => ce.courseOffering.courseVersion.courseMaster.categoryId === categoryId)
      .reduce((sum, ce) => sum + (ce.courseOffering.courseVersion.approvedCredits ?? 0), 0);
    const existingSlots = enrolment.courseEnrolments
      .map((ce) => ce.courseOffering.scheduleSlot)
      .filter((s): s is string => Boolean(s));

    const evalResult = this.evaluateOfferingEligibility({
      studentVerificationStatus: enrolment.verificationStatus,
      hasCurriculum: Boolean(enrolment.curriculumVersion),
      semesterMaxCredits: enrolment.curriculumVersion?.semesterMaxCredits ?? null,
      categoryMaxCredits: categoryReq?.maxCredits ?? null,
      currentSemesterCredits,
      currentCategoryCredits,
      offeringCredits: offering.courseVersion.approvedCredits ?? 0,
      offeringSlot: offering.scheduleSlot,
      existingSlots,
      alreadyEnrolled: enrolment.courseEnrolments.some((ce) => ce.courseOfferingId === offering.id),
      activeEnrolledCount: offering._count.courseEnrolments,
      capacity: offering.capacity,
    });

    if (!evalResult.eligible && !evalResult.waitlistAvailable) {
      throw new BadRequestException(
        `Course selection ineligible: ${evalResult.reasons.join(', ')}`,
      );
    }

    const targetStatus = evalResult.waitlistAvailable
      ? CourseEnrolmentStatus.WAITLISTED
      : offering.requiresApproval
        ? CourseEnrolmentStatus.PENDING_APPROVAL
        : CourseEnrolmentStatus.ENROLLED;

    const created = await this.prisma.courseEnrolment.create({
      data: {
        studentEnrolmentId,
        courseOfferingId,
        status: targetStatus,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action:
        targetStatus === CourseEnrolmentStatus.WAITLISTED
          ? 'COURSE_WAITLISTED'
          : 'COURSE_SELECTED',
      entityType: 'CourseEnrolment',
      entityId: created.id,
      newValue: { courseOfferingId, status: targetStatus },
      requestId,
    });

    return created;
  }

  async allocateBatch(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: AllocateBatchInput,
    requestId?: string,
  ) {
    const parsed = allocateBatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { courseEnrolmentId, batchId, reason } = parsed.data;

    const [courseEnrolment, batch] = await Promise.all([
      this.prisma.courseEnrolment.findUnique({
        where: { id: courseEnrolmentId },
        include: { studentEnrolment: true },
      }),
      this.prisma.batch.findUnique({
        where: { id: batchId },
        include: {
          courseOffering: true,
          _count: { select: { courseEnrolments: true } },
        },
      }),
    ]);

    if (!courseEnrolment || !batch) {
      throw new NotFoundException('Course enrolment or batch not found');
    }
    if (
      courseEnrolment.studentEnrolment.institutionId !== tenant.institutionId ||
      batch.courseOffering.offeringInstitutionId !== tenant.institutionId
    ) {
      throw new ForbiddenException('Enrolment and batch must belong to the active institution');
    }
    if (courseEnrolment.courseOfferingId !== batch.courseOfferingId) {
      throw new BadRequestException('Batch does not belong to the enrolled course offering');
    }
    if (batch._count.courseEnrolments >= batch.capacity) {
      throw new ConflictException('Target batch is at full capacity');
    }

    const updated = await this.prisma.courseEnrolment.update({
      where: { id: courseEnrolmentId },
      data: { batchId },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'BATCH_ALLOCATED',
      entityType: 'CourseEnrolment',
      entityId: updated.id,
      previousValue: { batchId: courseEnrolment.batchId },
      newValue: { batchId },
      reason,
      requestId,
    });

    return updated;
  }
}
