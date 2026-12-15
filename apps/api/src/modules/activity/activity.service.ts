import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApprovalStatus } from '@nclms/types';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  activityBankQuerySchema,
  activityOutcomeMappingSchema,
  activityReasonSchema,
  createActivityBankItemSchema,
  createActivityBankVersionSchema,
  reviewActivityBankVersionSchema,
  updateActivityBankVersionSchema,
  type ActivityBankQuery,
  type ActivityOutcomeMappingInput,
  type CreateActivityBankItemInput,
  type CreateActivityBankVersionInput,
  type ReviewActivityBankVersionInput,
  type UpdateActivityBankVersionInput,
} from '@nclms/validation';
import { ActivityLifecycleStatus as DbActivityLifecycleStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ActivityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private throwOnValidation<T>(
    schema: {
      safeParse: (value: unknown) =>
        | { success: true; data: T }
        | { success: false; error: { flatten: () => unknown } };
    },
    value: unknown,
  ): T {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new BadRequestException(parsed.error?.flatten());
    return parsed.data as T;
  }

  private async ensureCourseVersionScope(
    tenant: ResolvedTenantContext,
    courseVersionId: string | null | undefined,
  ): Promise<void> {
    if (!courseVersionId) return;
    const courseVersion = await this.prisma.courseVersion.findUnique({
      where: { id: courseVersionId },
      select: { id: true, approvalStatus: true },
    });
    if (!courseVersion) throw new NotFoundException('Course version not found');
    if (courseVersion.approvalStatus !== ApprovalStatus.APPROVED) {
      throw new BadRequestException('Activities can only reference an approved course version');
    }
    const offering = await this.prisma.courseOffering.findFirst({
      where: {
        courseVersionId,
        offeringInstitutionId: tenant.institutionId,
        isPublished: true,
      },
      select: { id: true },
    });
    if (!offering) {
      throw new ForbiddenException('Course version is not available through an offering at this institution');
    }
  }

  private async requireOwnedVersion(
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
  ) {
    const version = await this.prisma.activityBankVersion.findFirst({
      where: {
        id: versionId,
        activityBankItemId,
        activityBankItem: { institutionId: tenant.institutionId },
      },
      include: { activityBankItem: true },
    });
    if (!version) throw new NotFoundException('Activity version not found');
    return version;
  }

  private async lockOwnedVersion(
    tx: Prisma.TransactionClient,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
  ) {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT v.id
      FROM "ActivityBankVersion" AS v
      INNER JOIN "ActivityBankItem" AS i ON i.id = v."activityBankItemId"
      WHERE v.id = ${versionId}
        AND v."activityBankItemId" = ${activityBankItemId}
        AND i."institutionId" = ${tenant.institutionId}
      FOR UPDATE OF v
    `;
    if (!locked.length) throw new NotFoundException('Activity version not found');
    return tx.activityBankVersion.findUniqueOrThrow({
      where: { id: versionId },
      include: { activityBankItem: true },
    });
  }

  async listActivities(tenant: ResolvedTenantContext, rawQuery: Partial<ActivityBankQuery>) {
    const query = this.throwOnValidation(activityBankQuerySchema, rawQuery);
    const now = new Date();
    const activeWindow = query.status === DbActivityLifecycleStatus.ACTIVE
      ? {
          AND: [
            { OR: [{ activeFrom: null }, { activeFrom: { lte: now } }] },
            { OR: [{ activeTo: null }, { activeTo: { gte: now } }] },
          ],
        }
      : {};
    const where = {
      institutionId: tenant.institutionId,
      ...(query.status ? { versions: { some: { status: query.status, ...activeWindow } } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.activityBankItem.findMany({
        where,
        include: {
          versions: {
            ...(query.status ? { where: { status: query.status, ...activeWindow } } : {}),
            orderBy: { versionNumber: 'desc' },
            include: { outcomeMappings: { include: { learningOutcome: true } } },
          },
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.activityBankItem.count({ where }),
    ]);
    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getActivity(tenant: ResolvedTenantContext, activityBankItemId: string) {
    const item = await this.prisma.activityBankItem.findFirst({
      where: { id: activityBankItemId, institutionId: tenant.institutionId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: { outcomeMappings: { include: { learningOutcome: true } } },
        },
      },
    });
    if (!item) throw new NotFoundException('Activity not found');
    return item;
  }

  async createActivity(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateActivityBankItemInput,
    requestId?: string,
  ) {
    const input = this.throwOnValidation(createActivityBankItemSchema, rawInput);
    await this.ensureCourseVersionScope(tenant, input.courseVersionId);
    this.validateDateRange(input.activeFrom, input.activeTo);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const item = await tx.activityBankItem.create({
          data: {
            institutionId: tenant.institutionId,
            code: input.code,
            versions: {
              create: {
                versionNumber: 1,
                courseVersionId: input.courseVersionId,
                title: input.title,
                description: input.description,
                activityType: input.activityType,
                deliveryFormat: input.deliveryFormat,
                minimumHours: input.minimumHours,
                maximumHours: input.maximumHours,
                completionCriteria: input.completionCriteria,
                participationMethod: input.participationMethod,
                eligibleForLaterAcademicReview: input.eligibleForLaterAcademicReview,
                eligibilityPolicyReference: input.eligibilityPolicyReference,
                approvalReference: input.approvalReference,
                activeFrom: input.activeFrom,
                activeTo: input.activeTo,
              },
            },
          },
          include: { versions: true },
        });
        const initialVersion = item.versions[0];
        if (!initialVersion) throw new Error('Initial activity version was not created');
        await this.auditService.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'ACTIVITY_BANK_ITEM_CREATED',
          entityType: 'ActivityBankItem',
          entityId: item.id,
          newValue: { code: item.code, versionId: initialVersion.id },
          requestId,
        });
        return item;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('Activity code already exists at this institution');
      throw error;
    }
  }

  async createVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    rawInput: CreateActivityBankVersionInput,
    requestId?: string,
  ) {
    const input = this.throwOnValidation(createActivityBankVersionSchema, rawInput);
    await this.ensureCourseVersionScope(tenant, input.courseVersionId);
    this.validateDateRange(input.activeFrom, input.activeTo);
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "ActivityBankItem"
        WHERE id = ${activityBankItemId} AND "institutionId" = ${tenant.institutionId}
        FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('Activity not found');
      const item = await tx.activityBankItem.findUniqueOrThrow({ where: { id: activityBankItemId } });
      const latest = await tx.activityBankVersion.findFirst({
        where: { activityBankItemId },
        orderBy: { versionNumber: 'desc' },
      });
      if (latest?.status === DbActivityLifecycleStatus.DRAFT) {
        throw new ConflictException('Complete or reject the existing draft before creating another version');
      }
      const version = await tx.activityBankVersion.create({
                data: { activityBankItemId, versionNumber: (latest?.versionNumber ?? 0) + 1, ...input },
      });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ACTIVITY_BANK_VERSION_CREATED',
        entityType: 'ActivityBankVersion',
        entityId: version.id,
        newValue: { activityBankItemId, versionNumber: version.versionNumber },
        requestId,
      });
      return { item, version };
    });
  }

  async updateDraftVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    rawInput: UpdateActivityBankVersionInput,
    requestId?: string,
  ) {
    const input = this.throwOnValidation(updateActivityBankVersionSchema, rawInput);
    if (Object.keys(input).length === 0) throw new BadRequestException('At least one draft field is required');
    const updated = await this.prisma.$transaction(async (tx) => {
      const version = await this.lockOwnedVersion(tx, tenant, activityBankItemId, versionId);
      if (version.status !== DbActivityLifecycleStatus.DRAFT) {
        throw new ConflictException('Only draft activity versions can be edited');
      }
      const courseVersionId = input.courseVersionId === undefined ? version.courseVersionId : input.courseVersionId;
      if (input.courseVersionId !== undefined && input.courseVersionId !== version.courseVersionId) {
        const mappingCount = await tx.activityOutcomeMapping.count({ where: { activityBankVersionId: versionId } });
        if (mappingCount > 0) {
          throw new BadRequestException('Remove existing outcome mappings before changing the applicable course version');
        }
      }
      await this.ensureCourseVersionScope(tenant, courseVersionId);
      const minimumHours = input.minimumHours === undefined ? Number(version.minimumHours) : input.minimumHours;
      const maximumHours = input.maximumHours === undefined ? Number(version.maximumHours) : input.maximumHours;
      this.validateHours(minimumHours, maximumHours);
      const activeFrom = input.activeFrom === undefined ? version.activeFrom : input.activeFrom;
      const activeTo = input.activeTo === undefined ? version.activeTo : input.activeTo;
      this.validateDateRange(activeFrom, activeTo);
      const eligibleForLaterAcademicReview = input.eligibleForLaterAcademicReview === undefined
        ? version.eligibleForLaterAcademicReview
        : input.eligibleForLaterAcademicReview;
      const eligibilityPolicyReference = input.eligibilityPolicyReference === undefined
        ? version.eligibilityPolicyReference
        : input.eligibilityPolicyReference;
      if (eligibleForLaterAcademicReview && !eligibilityPolicyReference?.trim()) {
        throw new BadRequestException('A policy reference is required for later academic review eligibility');
      }
      const result = await tx.activityBankVersion.update({ where: { id: versionId }, data: input });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ACTIVITY_BANK_DRAFT_UPDATED',
        entityType: 'ActivityBankVersion',
        entityId: versionId,
        previousValue: { updatedAt: version.updatedAt.toISOString() },
        newValue: { changedFields: Object.keys(input) },
        requestId,
      });
      return result;
    });
    return updated;
  }

  async submitVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    requestId?: string,
  ) {
    const version = await this.requireOwnedVersion(tenant, activityBankItemId, versionId);
    if (version.status !== DbActivityLifecycleStatus.DRAFT) {
      throw new ConflictException('Only a draft activity version can be submitted');
    }
    if (version.minimumHours != null && version.maximumHours != null && version.minimumHours.gt(version.maximumHours)) {
      throw new BadRequestException('maximumHours must be greater than or equal to minimumHours');
    }
    return this.setStatus(principal, tenant, version, DbActivityLifecycleStatus.SUBMITTED, requestId);
  }

  async reviewVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    rawInput: ReviewActivityBankVersionInput,
    requestId?: string,
  ) {
    const input = this.throwOnValidation(reviewActivityBankVersionSchema, rawInput);
    if (input.decision === 'REJECTED' && !input.reason) {
      throw new BadRequestException('A reason is required when rejecting an activity version');
    }
    return this.prisma.$transaction(async (tx) => {
      const version = await this.lockOwnedVersion(tx, tenant, activityBankItemId, versionId);
      if (version.status !== DbActivityLifecycleStatus.SUBMITTED) {
        throw new ConflictException('Only a submitted activity version can be reviewed');
      }
      if (
        input.decision === 'APPROVED' &&
        version.eligibleForLaterAcademicReview &&
        !version.eligibilityPolicyReference?.trim()
      ) {
        throw new BadRequestException('A policy reference is required before approving academic review eligibility');
      }
      const status = input.decision === 'APPROVED' ? DbActivityLifecycleStatus.APPROVED : DbActivityLifecycleStatus.REJECTED;
      const updated = await tx.activityBankVersion.update({
        where: { id: versionId },
        data: {
          status,
          approvedBy: status === DbActivityLifecycleStatus.APPROVED ? principal.userId : null,
          approvedAt: status === DbActivityLifecycleStatus.APPROVED ? new Date() : null,
          reviewReason: input.reason ?? null,
        },
      });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ACTIVITY_BANK_VERSION_REVIEWED',
        entityType: 'ActivityBankVersion',
        entityId: versionId,
        previousValue: { status: version.status },
        newValue: { status, approvalReference: version.approvalReference },
        reason: input.reason,
        requestId,
      });
      return updated;
    });
  }

  async activateVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    requestId?: string,
  ) {
    const version = await this.requireOwnedVersion(tenant, activityBankItemId, versionId);
    if (version.status !== DbActivityLifecycleStatus.APPROVED) {
      throw new ConflictException('Only an approved activity version can become active');
    }
    return this.setStatus(principal, tenant, version, DbActivityLifecycleStatus.ACTIVE, requestId);
  }

  async suspendVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    rawReason: string,
    requestId?: string,
  ) {
    const { reason } = this.throwOnValidation(activityReasonSchema, { reason: rawReason });
    const version = await this.requireOwnedVersion(tenant, activityBankItemId, versionId);
    if (version.status !== DbActivityLifecycleStatus.ACTIVE) {
      throw new ConflictException('Only an active activity version can be suspended');
    }
    return this.setStatus(principal, tenant, version, DbActivityLifecycleStatus.SUSPENDED, requestId, reason);
  }

  async archiveVersion(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    rawReason: string,
    requestId?: string,
  ) {
    const { reason } = this.throwOnValidation(activityReasonSchema, { reason: rawReason });
    const version = await this.requireOwnedVersion(tenant, activityBankItemId, versionId);
    if (version.status !== DbActivityLifecycleStatus.APPROVED && version.status !== DbActivityLifecycleStatus.SUSPENDED) {
      throw new ConflictException('Only an approved or suspended activity version can be archived');
    }
    return this.setStatus(principal, tenant, version, DbActivityLifecycleStatus.ARCHIVED, requestId, reason);
  }

  async addOutcomeMapping(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    rawInput: ActivityOutcomeMappingInput,
    requestId?: string,
  ) {
    const input = this.throwOnValidation(activityOutcomeMappingSchema, rawInput);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const version = await this.lockOwnedVersion(tx, tenant, activityBankItemId, versionId);
        if (version.status !== DbActivityLifecycleStatus.DRAFT) {
          throw new ConflictException('Outcome mappings are immutable after activity submission');
        }
        if (!version.courseVersionId) {
          throw new BadRequestException('Select an applicable course version before mapping learning outcomes');
        }
        const outcome = await tx.learningOutcome.findUnique({
          where: { id: input.learningOutcomeId },
          select: { id: true, courseVersionId: true },
        });
        if (!outcome) throw new NotFoundException('Learning outcome not found');
        if (outcome.courseVersionId !== version.courseVersionId) {
          throw new BadRequestException('Learning outcome must belong to the activity version course version');
        }
        const mapping = await tx.activityOutcomeMapping.create({
          data: { activityBankVersionId: versionId, learningOutcomeId: outcome.id },
          include: { learningOutcome: true },
        });
        await this.auditService.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'ACTIVITY_OUTCOME_MAPPED',
          entityType: 'ActivityBankVersion',
          entityId: versionId,
          newValue: { mappingId: mapping.id, learningOutcomeId: outcome.id },
          requestId,
        });
        return mapping;
      });
    } catch (error) {
      if (this.isUniqueViolation(error)) throw new ConflictException('Learning outcome is already mapped to this activity version');
      throw error;
    }
  }

  async removeOutcomeMapping(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    activityBankItemId: string,
    versionId: string,
    mappingId: string,
    requestId?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const version = await this.lockOwnedVersion(tx, tenant, activityBankItemId, versionId);
      if (version.status !== DbActivityLifecycleStatus.DRAFT) {
        throw new ConflictException('Outcome mappings are immutable after activity submission');
      }
      const mapping = await tx.activityOutcomeMapping.findFirst({
        where: { id: mappingId, activityBankVersionId: versionId },
      });
      if (!mapping) throw new NotFoundException('Activity outcome mapping not found');
      await tx.activityOutcomeMapping.delete({ where: { id: mappingId } });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ACTIVITY_OUTCOME_MAPPING_REMOVED',
        entityType: 'ActivityBankVersion',
        entityId: versionId,
        previousValue: { mappingId, learningOutcomeId: mapping.learningOutcomeId },
        requestId,
      });
    });
    return { removed: true };
  }

  private async setStatus(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    version: { id: string; activityBankItemId: string; status: DbActivityLifecycleStatus },
    status: DbActivityLifecycleStatus,
    requestId?: string,
    reason?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await this.lockOwnedVersion(tx, tenant, version.activityBankItemId, version.id);
      if (current.status !== version.status) {
        throw new ConflictException('Activity version state changed; reload and retry');
      }
      if (current.status === DbActivityLifecycleStatus.DRAFT && status === DbActivityLifecycleStatus.SUBMITTED) {
        if (current.minimumHours != null && current.maximumHours != null && current.minimumHours.gt(current.maximumHours)) {
          throw new BadRequestException('maximumHours must be greater than or equal to minimumHours');
        }
      }
      if (status === DbActivityLifecycleStatus.ACTIVE) {
        await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "ActivityBankItem" WHERE id = ${version.activityBankItemId} FOR UPDATE
        `;
        const otherActive = await tx.activityBankVersion.findFirst({
          where: {
            activityBankItemId: version.activityBankItemId,
            id: { not: version.id },
            status: DbActivityLifecycleStatus.ACTIVE,
          },
          select: { id: true },
        });
        if (otherActive) {
          throw new ConflictException('Suspend or archive the currently active version before activating another version');
        }
      }
      const updated = await tx.activityBankVersion.update({
        where: { id: version.id },
        data: {
          status,
          ...(status === DbActivityLifecycleStatus.SUBMITTED ? { submittedAt: new Date() } : {}),
          ...(reason ? { reviewReason: reason } : {}),
        },
      });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'ACTIVITY_BANK_VERSION_STATUS_CHANGED',
        entityType: 'ActivityBankVersion',
        entityId: version.id,
        previousValue: { status: version.status },
        newValue: { status },
        reason,
        requestId,
      });
      return updated;
    });
  }

  private validateHours(minimumHours?: number | null, maximumHours?: number | null): void {
    if (minimumHours != null && maximumHours != null && minimumHours > maximumHours) {
      throw new BadRequestException('maximumHours must be greater than or equal to minimumHours');
    }
  }

  private validateDateRange(activeFrom?: Date | null, activeTo?: Date | null): void {
    if (activeFrom && activeTo && activeFrom > activeTo) {
      throw new BadRequestException('activeTo must be the same as or later than activeFrom');
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
  }
}
