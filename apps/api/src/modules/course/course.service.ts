import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { ApprovalStatus } from '@nclms/types';
import {
  createCourseCategorySchema,
  createCourseOfferingSchema,
  createCourseProposalSchema,
  reviewCourseVersionSchema,
  type CreateCourseCategoryInput,
  type CreateCourseOfferingInput,
  type CreateCourseProposalInput,
  type ReviewCourseVersionInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class CourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async createCategory(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateCourseCategoryInput,
    requestId?: string,
  ) {
    const parsed = createCourseCategorySchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const category = await this.prisma.courseCategory.create({
      data: {
        institutionId: tenant.institutionId,
        code: input.code,
        name: input.name,
        isCreditBearing: input.isCreditBearing,
        isActivityOnly: input.isActivityOnly,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'COURSE_CATEGORY_CREATED',
      entityType: 'CourseCategory',
      entityId: category.id,
      newValue: { code: category.code, isCreditBearing: category.isCreditBearing },
      requestId,
    });

    return category;
  }

  async proposeCourseVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateCourseProposalInput,
    requestId?: string,
  ) {
    const parsed = createCourseProposalSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const result = await this.prisma.$transaction(async (tx) => {
      let master = await tx.courseMaster.findUnique({
        where: {
          owningInstitutionId_code: {
            owningInstitutionId: tenant.institutionId,
            code: input.code,
          },
        },
        include: {
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
          },
        },
      });

      if (!master) {
        master = await tx.courseMaster.create({
          data: {
            owningInstitutionId: tenant.institutionId,
            categoryId: input.categoryId,
            code: input.code,
            title: input.title,
          },
          include: { versions: true },
        });
      }

      const nextVersionNumber = (master.versions[0]?.versionNumber ?? 0) + 1;

      const version = await tx.courseVersion.create({
        data: {
          courseMasterId: master.id,
          versionNumber: nextVersionNumber,
          title: input.title,
          description: input.description,
          proposedCredits: input.proposedCredits,
          approvedCredits: null,
          theoryHours: input.theoryHours,
          practicalHours: input.practicalHours,
          experientialHours: input.experientialHours,
          deliveryMode: input.deliveryMode,
          approvalStatus: ApprovalStatus.PENDING,
          learningOutcomes: {
            create: input.learningOutcomes.map((lo) => ({
              code: lo.code,
              description: lo.description,
            })),
          },
        },
        include: { learningOutcomes: true },
      });

      return { master, version };
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'COURSE_VERSION_PROPOSED',
      entityType: 'CourseVersion',
      entityId: result.version.id,
      newValue: {
        courseCode: result.master.code,
        versionNumber: result.version.versionNumber,
        proposedCredits: result.version.proposedCredits,
      },
      requestId,
    });

    return result;
  }

  async reviewCourseVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    courseVersionId: string,
    rawInput: ReviewCourseVersionInput,
    requestId?: string,
  ) {
    const parsed = reviewCourseVersionSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const version = await this.prisma.courseVersion.findUnique({
      where: { id: courseVersionId },
      include: {
        courseMaster: {
          include: { category: true },
        },
      },
    });

    if (!version) {
      throw new NotFoundException('Course version not found');
    }

    if (input.decision === 'APPROVED') {
      if (input.approvedCredits === undefined) {
        throw new BadRequestException('approvedCredits must be explicitly set when approving');
      }
      if (!version.courseMaster.category.isCreditBearing && input.approvedCredits > 0) {
        throw new BadRequestException(
          'Cannot approve non-zero credits for a non-credit-bearing activity category',
        );
      }
    } else if (!input.reason || input.reason.trim().length < 5) {
      throw new BadRequestException('A reason is required when returning, rejecting, or suspending');
    }

    const updated = await this.prisma.courseVersion.update({
      where: { id: courseVersionId },
      data: {
        approvalStatus: input.decision as ApprovalStatus,
        approvedCredits: input.decision === 'APPROVED' ? input.approvedCredits : version.approvedCredits,
        approvalReason: input.reason ?? null,
        approvedBy: input.decision === 'APPROVED' ? principal.userId : version.approvedBy,
        approvedAt: input.decision === 'APPROVED' ? new Date() : version.approvedAt,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'COURSE_VERSION_REVIEWED',
      entityType: 'CourseVersion',
      entityId: courseVersionId,
      previousValue: { approvalStatus: version.approvalStatus },
      newValue: {
        approvalStatus: updated.approvalStatus,
        approvedCredits: updated.approvedCredits,
      },
      reason: input.reason,
      requestId,
    });

    return updated;
  }

  async createCourseOffering(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateCourseOfferingInput,
    requestId?: string,
  ) {
    const parsed = createCourseOfferingSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const [courseVersion, academicYear] = await Promise.all([
      this.prisma.courseVersion.findUnique({ where: { id: input.courseVersionId } }),
      this.prisma.academicYear.findUnique({ where: { id: input.academicYearId } }),
    ]);

    if (!courseVersion) {
      throw new NotFoundException('Course version not found');
    }
    if (courseVersion.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new BadRequestException(
        'Only APPROVED course versions can be scheduled as a Course Offering',
      );
    }

    if (!academicYear || academicYear.institutionId !== tenant.institutionId) {
      throw new ForbiddenException('Academic year does not belong to the active institution');
    }

    const offering = await this.prisma.courseOffering.create({
      data: {
        courseVersionId: input.courseVersionId,
        offeringInstitutionId: tenant.institutionId,
        academicYearId: input.academicYearId,
        semester: input.semester,
        capacity: input.capacity,
        requiresApproval: input.requiresApproval,
        scheduleSlot: input.scheduleSlot,
        isPublished: input.isPublished,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'COURSE_OFFERING_CREATED',
      entityType: 'CourseOffering',
      entityId: offering.id,
      newValue: {
        courseVersionId: offering.courseVersionId,
        semester: offering.semester,
        capacity: offering.capacity,
      },
      requestId,
    });

    return offering;
  }
}
