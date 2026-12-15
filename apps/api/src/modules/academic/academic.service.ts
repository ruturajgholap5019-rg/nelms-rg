import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  createAcademicYearSchema,
  createCurriculumVersionSchema,
  createProgrammeSchema,
  type CreateAcademicYearInput,
  type CreateCurriculumVersionInput,
  type CreateProgrammeInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class AcademicService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async createAcademicYear(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateAcademicYearInput,
    requestId?: string,
  ) {
    const parsed = createAcademicYearSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;
    if (input.startDate >= input.endDate) {
      throw new BadRequestException('Academic year startDate must be before endDate');
    }

    const year = await this.prisma.$transaction(async (tx) => {
      if (input.isCurrent) {
        await tx.academicYear.updateMany({
          where: { institutionId: tenant.institutionId, isCurrent: true },
          data: { isCurrent: false },
        });
      }
      return tx.academicYear.create({
        data: {
          institutionId: tenant.institutionId,
          code: input.code,
          startDate: input.startDate,
          endDate: input.endDate,
          isCurrent: input.isCurrent,
        },
      });
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'ACADEMIC_YEAR_CREATED',
      entityType: 'AcademicYear',
      entityId: year.id,
      newValue: { code: year.code, isCurrent: year.isCurrent },
      requestId,
    });

    return year;
  }

  async createProgramme(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateProgrammeInput,
    requestId?: string,
  ) {
    const parsed = createProgrammeSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const programme = await this.prisma.programme.create({
      data: {
        institutionId: tenant.institutionId,
        code: input.code,
        name: input.name,
        discipline: input.discipline,
        durationYears: input.durationYears,
        totalSemesters: input.totalSemesters,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'PROGRAMME_CREATED',
      entityType: 'Programme',
      entityId: programme.id,
      newValue: { code: programme.code, totalSemesters: programme.totalSemesters },
      requestId,
    });

    return programme;
  }

  async createCurriculumVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateCurriculumVersionInput,
    requestId?: string,
  ) {
    const parsed = createCurriculumVersionSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    if (
      input.semesterMinCredits !== undefined &&
      input.semesterMaxCredits !== undefined &&
      input.semesterMinCredits > input.semesterMaxCredits
    ) {
      throw new BadRequestException('semesterMinCredits cannot exceed semesterMaxCredits');
    }

    const programme = await this.prisma.programme.findUnique({
      where: { id: input.programmeId },
    });
    if (!programme) {
      throw new NotFoundException('Programme not found');
    }
    if (programme.institutionId !== tenant.institutionId) {
      throw new ForbiddenException('Programme does not belong to the active institution');
    }

    const curriculum = await this.prisma.curriculumVersion.create({
      data: {
        programmeId: input.programmeId,
        versionCode: input.versionCode,
        effectiveFrom: input.effectiveFrom,
        totalRequiredCredits: input.totalRequiredCredits,
        semesterMinCredits: input.semesterMinCredits,
        semesterMaxCredits: input.semesterMaxCredits,
        categoryRequirements:
          input.categoryRequirements.length > 0
            ? {
                create: input.categoryRequirements.map((req) => ({
                  categoryId: req.categoryId,
                  minCredits: req.minCredits,
                  maxCredits: req.maxCredits,
                })),
              }
            : undefined,
      },
      include: { categoryRequirements: true },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'CURRICULUM_VERSION_CREATED',
      entityType: 'CurriculumVersion',
      entityId: curriculum.id,
      newValue: {
        programmeId: curriculum.programmeId,
        versionCode: curriculum.versionCode,
        totalRequiredCredits: curriculum.totalRequiredCredits,
      },
      requestId,
    });

    return curriculum;
  }
}
