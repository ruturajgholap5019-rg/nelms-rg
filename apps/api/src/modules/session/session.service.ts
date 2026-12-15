import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { SessionStatus } from '@prisma/client';
import {
  createLearningSessionSchema,
  learningSessionQuerySchema,
  updateLearningSessionSchema,
  type CreateLearningSessionInput,
  type LearningSessionQuery,
  type UpdateLearningSessionInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class SessionService {
  constructor(private readonly prisma: PrismaService, private readonly auditService: AuditService) {}

  private parse<T>(schema: { safeParse(value: unknown): { success: boolean; data?: T; error?: { flatten(): unknown } } }, value: unknown): T {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new BadRequestException(parsed.error?.flatten());
    return parsed.data as T;
  }

  private async ownedSession(tenant: ResolvedTenantContext, sessionId: string) {
    const session = await this.prisma.learningSession.findFirst({
      where: { id: sessionId, batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } },
      include: { batch: { select: { trainerUserId: true, evaluatorUserId: true } } },
    });
    if (!session) throw new NotFoundException('Learning session not found');
    return session;
  }

  private async assertNoOverlap(
    client: Pick<PrismaService, 'learningSession'>,
    batchId: string,
    startsAt: Date,
    endsAt: Date,
    excludeId?: string,
  ) {
    const conflict = await client.learningSession.findFirst({
      where: {
        batchId,
        ...(excludeId ? { id: { not: excludeId } } : {}),
        status: { not: SessionStatus.CANCELLED },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true, title: true, startsAt: true, endsAt: true },
    });
    if (conflict) throw new ConflictException('The batch already has an overlapping learning session');
  }

  async list(tenant: ResolvedTenantContext, input: Partial<LearningSessionQuery>) {
    const query = this.parse(learningSessionQuerySchema, input);
    return this.prisma.learningSession.findMany({
      where: {
        ...(query.batchId ? { batchId: query.batchId } : {}),
        ...(query.status ? { status: query.status as SessionStatus } : {}),
        batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } },
      },
      orderBy: { startsAt: 'asc' },
    });
  }

  private async assertActiveActivityVersion(tenant: ResolvedTenantContext, activityBankVersionId?: string | null) {
    if (!activityBankVersionId) return;
    const activity = await this.prisma.activityBankVersion.findFirst({
      where: {
        id: activityBankVersionId,
        activityBankItem: { institutionId: tenant.institutionId },
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    if (!activity) throw new NotFoundException('Active activity version not found');
  }

  private assertBatchStaffAssignment(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    batch: { trainerUserId: string | null; evaluatorUserId: string | null },
  ) {
    if (/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode)) {
      if (![batch.trainerUserId, batch.evaluatorUserId].includes(principal.userId)) {
        throw new ForbiddenException('Session is not assigned to this staff member');
      }
    }
  }

  async create(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, input: CreateLearningSessionInput, requestId?: string) {
    const data = this.parse(createLearningSessionSchema, input);
    const batch = await this.prisma.batch.findFirst({
      where: { id: data.batchId, courseOffering: { offeringInstitutionId: tenant.institutionId } },
      select: { id: true, trainerUserId: true, evaluatorUserId: true },
    });
    if (!batch) throw new NotFoundException('Batch not found');
    this.assertBatchStaffAssignment(principal, tenant, batch);
    await this.assertActiveActivityVersion(tenant, data.activityBankVersionId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Batch" WHERE id = ${data.batchId} FOR UPDATE`;
      await this.assertNoOverlap(tx, data.batchId, data.startsAt, data.endsAt);
      const session = await tx.learningSession.create({ data: { ...data } });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId,
        action: 'LEARNING_SESSION_CREATED', entityType: 'LearningSession', entityId: session.id,
        newValue: session, requestId,
      });
      return session;
    });
  }

  async update(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, sessionId: string, input: UpdateLearningSessionInput, requestId?: string) {
    const data = this.parse(updateLearningSessionSchema, input);
    const current = await this.ownedSession(tenant, sessionId);
    this.assertBatchStaffAssignment(principal, tenant, current.batch);
    await this.assertActiveActivityVersion(tenant, data.activityBankVersionId);
    const startsAt = data.startsAt ?? current.startsAt;
    const endsAt = data.endsAt ?? current.endsAt;
    if (endsAt <= startsAt) throw new BadRequestException('endsAt must be after startsAt');
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Batch" WHERE id = ${current.batchId} FOR UPDATE`;
      await this.assertNoOverlap(tx, current.batchId, startsAt, endsAt, sessionId);
      const session = await tx.learningSession.update({
        where: { id: sessionId },
        data: { ...data, status: data.status as SessionStatus | undefined },
      });
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId,
        action: 'LEARNING_SESSION_UPDATED', entityType: 'LearningSession', entityId: session.id,
        previousValue: current, newValue: session, requestId,
      });
      return session;
    });
  }
}
