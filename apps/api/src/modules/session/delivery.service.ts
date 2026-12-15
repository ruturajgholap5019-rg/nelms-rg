import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { checkInSchema, issueAttendanceChallengeSchema, reviewStudentActivitySchema, submitStudentActivitySchema } from '@nclms/validation';

@Injectable()
export class DeliveryService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}
  private hash(token: string) { return createHash('sha256').update(token).digest('hex'); }

  async issueChallenge(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, sessionId: string, raw: unknown, requestId?: string) {
    const input = issueAttendanceChallengeSchema.parse(raw);
    const session = await this.prisma.learningSession.findFirst({ where: { id: sessionId, status: 'OPEN', batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } } });
    if (!session) throw new NotFoundException('Open session not found');
    if (session.batchId) {
      const batch = await this.prisma.batch.findUnique({ where: { id: session.batchId }, select: { trainerUserId: true, evaluatorUserId: true } });
      if (/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode) && ![batch?.trainerUserId, batch?.evaluatorUserId].includes(principal.userId)) {
        throw new ForbiddenException('Session is not assigned to this staff member');
      }
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + input.expiresInSeconds * 1000);
    const challenge = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`SELECT b.id FROM "Batch" b INNER JOIN "CourseOffering" o ON o.id = b."courseOfferingId" WHERE b.id = ${session.batchId} AND o."offeringInstitutionId" = ${tenant.institutionId} FOR UPDATE OF b`;
      if (!locked.length) throw new NotFoundException('Open session not found');
      const stillOpen = await tx.learningSession.findFirst({ where: { id: sessionId, status: 'OPEN', batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } }, select: { id: true } });
      if (!stillOpen) throw new ConflictException('Session is no longer open');
      await tx.attendanceChallenge.updateMany({ where: { sessionId, revokedAt: null }, data: { revokedAt: new Date() } });
      const created = await tx.attendanceChallenge.create({ data: { sessionId, tokenHash: this.hash(token), expiresAt, createdBy: principal.userId } });
      await this.audit.recordInTransaction(tx, { actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId, action: 'ATTENDANCE_CHALLENGE_ISSUED', entityType: 'AttendanceChallenge', entityId: created.id, newValue: { expiresAt }, requestId });
      return created;
    });
    return { challengeId: challenge.id, token, expiresAt };
  }

  async checkIn(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: unknown, requestId?: string) {
    const { token } = checkInSchema.parse(raw);
    const student = await this.prisma.student.findFirst({ where: { userId: principal.userId, mergedIntoStudentId: null }, select: { id: true } });
    if (!student) throw new ForbiddenException('Link a verified student profile before checking in');
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const batchLock = await tx.$queryRaw<Array<{ id: string }>>`SELECT b.id FROM "Batch" b INNER JOIN "CourseOffering" o ON o.id = b."courseOfferingId" WHERE b.id IN (SELECT "batchId" FROM "LearningSession" WHERE id = (SELECT "sessionId" FROM "AttendanceChallenge" WHERE "tokenHash" = ${this.hash(token)})) AND o."offeringInstitutionId" = ${tenant.institutionId} FOR UPDATE OF b`;
      const challenge = await tx.attendanceChallenge.findFirst({ where: { tokenHash: this.hash(token), revokedAt: null, expiresAt: { gt: now }, session: { status: 'OPEN', batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } } }, include: { session: true } });
      if (!challenge || !batchLock.length) throw new NotFoundException('Attendance code is invalid or expired');
      const courseEnrolment = await tx.courseEnrolment.findFirst({ where: { batchId: challenge.session.batchId, status: 'ENROLLED', studentEnrolment: { studentId: student.id, institutionId: tenant.institutionId, isCurrent: true, verificationStatus: 'VERIFIED' } }, select: { id: true } });
      if (!courseEnrolment) throw new ForbiddenException('No verified enrolment in this session batch');
      const policy = await tx.attendancePolicy.findFirst({ where: { institutionId: tenant.institutionId, enabled: true, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }] }, orderBy: { version: 'desc' } });
      const minutes = policy?.verifiedMinutesPerAttendance ?? 0;
      try {
        const record = await tx.attendanceRecord.create({ data: { sessionId: challenge.sessionId, courseEnrolmentId: courseEnrolment.id, verifiedMinutes: minutes, policyReference: policy?.reference, events: { create: { actorUserId: principal.userId, eventType: 'CHECKED_IN', newValue: { capturedAt: now, verifiedMinutes: minutes, policyReference: policy?.reference } } } } });
        await this.audit.recordInTransaction(tx, { actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId, action: 'ATTENDANCE_CHECKED_IN', entityType: 'AttendanceRecord', entityId: record.id, newValue: { sessionId: record.sessionId, courseEnrolmentId: record.courseEnrolmentId, verifiedMinutes: minutes }, requestId });
        return record;
      } catch (error) {
        if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') throw new ConflictException('Attendance is already recorded for this session');
        throw error;
      }
    });
  }

  async listAttendance(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, sessionId: string) {
    const session = await this.prisma.learningSession.findFirst({
      where: { id: sessionId, batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } },
      include: { batch: { select: { trainerUserId: true, evaluatorUserId: true } } },
    });
    if (!session) throw new NotFoundException('Session not found');
    if (/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode) && ![session.batch.trainerUserId, session.batch.evaluatorUserId].includes(principal.userId)) {
      throw new ForbiddenException('Session is not assigned to this staff member');
    }
    return this.prisma.attendanceRecord.findMany({ where: { sessionId }, include: { courseEnrolment: { include: { studentEnrolment: { include: { student: true } } } }, events: true }, orderBy: { capturedAt: 'asc' } });
  }

  async ownAttendance(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.prisma.student.findFirst({
      where: { userId: principal.userId, mergedIntoStudentId: null },
      select: { id: true },
    });
    if (!student) throw new ForbiddenException('Link a verified student profile before viewing attendance');
    return this.prisma.attendanceRecord.findMany({
      where: {
        courseEnrolment: {
          studentEnrolment: {
            studentId: student.id,
            institutionId: tenant.institutionId,
            isCurrent: true,
          },
        },
      },
      include: { session: { include: { batch: { include: { courseOffering: { include: { courseVersion: true } } } } } } },
      orderBy: { capturedAt: 'asc' },
    });
  }

  async selfSessions(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.prisma.student.findFirst({
      where: { userId: principal.userId, mergedIntoStudentId: null },
      select: { id: true },
    });
    if (!student) throw new ForbiddenException('Link a verified student profile before viewing sessions');
    return this.prisma.learningSession.findMany({
      where: {
        status: { in: ['PLANNED', 'OPEN'] },
        batch: {
          courseEnrolments: {
            some: {
              status: 'ENROLLED',
              studentEnrolment: {
                studentId: student.id,
                institutionId: tenant.institutionId,
                isCurrent: true,
                verificationStatus: 'VERIFIED',
              },
            },
          },
          courseOffering: { offeringInstitutionId: tenant.institutionId },
        },
      },
      include: { batch: { include: { courseOffering: { include: { courseVersion: true } } } } },
      orderBy: { startsAt: 'asc' },
    });
  }

  async activeActivityCatalog(tenant: ResolvedTenantContext) {
    return this.prisma.activityBankVersion.findMany({
      where: { status: 'ACTIVE', activityBankItem: { institutionId: tenant.institutionId } },
      include: { activityBankItem: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async pendingActivities(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const activities = await this.prisma.studentActivityLog.findMany({
      where: { status: 'SUBMITTED', studentEnrolment: { institutionId: tenant.institutionId } },
      include: { student: true, studentEnrolment: true, courseEnrolment: { include: { batch: true } }, activityBankVersion: { include: { activityBankItem: true } }, reviewEvents: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!/EVALUATOR|TRAINER|FACULTY/i.test(tenant.roleCode)) return activities;
    return activities.filter((activity) => {
      const batch = activity.courseEnrolment?.batch;
      return Boolean(batch && [batch.evaluatorUserId, batch.trainerUserId].includes(principal.userId));
    });
  }

  async submitActivity(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: unknown, requestId?: string) {
    const input = submitStudentActivitySchema.parse(raw);
    const student = await this.prisma.student.findFirst({ where: { userId: principal.userId, mergedIntoStudentId: null }, select: { id: true } });
    if (!student) throw new ForbiddenException('Link a verified student profile before submitting activity');
    const enrolment = await this.prisma.studentEnrolment.findFirst({ where: { id: input.studentEnrolmentId, studentId: student.id, institutionId: tenant.institutionId, isCurrent: true, verificationStatus: 'VERIFIED' } });
    if (!enrolment) throw new NotFoundException('Verified student enrolment not found');
    const version = await this.prisma.activityBankVersion.findFirst({ where: { id: input.activityBankVersionId, status: 'ACTIVE', activityBankItem: { institutionId: tenant.institutionId } } });
    if (!version) throw new NotFoundException('Active activity not found');
    if (version.minimumHours !== null && input.claimedHours < Number(version.minimumHours) || version.maximumHours !== null && input.claimedHours > Number(version.maximumHours)) throw new BadRequestException('Claimed hours are outside the configured activity bounds');
    if (input.courseEnrolmentId) {
      const ce = await this.prisma.courseEnrolment.findFirst({ where: { id: input.courseEnrolmentId, studentEnrolmentId: enrolment.id, status: 'ENROLLED' } });
      if (!ce) throw new NotFoundException('Active course enrolment not found');
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const log = await tx.studentActivityLog.create({ data: { studentId: student.id, studentEnrolmentId: enrolment.id, courseEnrolmentId: input.courseEnrolmentId, activityBankVersionId: version.id, claimedHours: input.claimedHours, narrative: input.narrative } });
      await this.audit.recordInTransaction(tx, { actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId, action: 'STUDENT_ACTIVITY_SUBMITTED', entityType: 'StudentActivityLog', entityId: log.id, newValue: { claimedHours: input.claimedHours }, requestId });
      return log;
    });
    return created;
  }

  async reviewActivity(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, logId: string, raw: unknown, requestId?: string) {
    const input = reviewStudentActivitySchema.parse(raw);
    const current = await this.prisma.studentActivityLog.findFirst({ where: { id: logId, studentEnrolment: { institutionId: tenant.institutionId }, status: 'SUBMITTED' }, include: { courseEnrolment: { include: { batch: true } }, activityBankVersion: true } });
    if (!current) throw new NotFoundException('Submitted activity not found');
    const batch = current.courseEnrolment?.batch;
    if (tenant.roleCode.includes('EVALUATOR') || tenant.roleCode.includes('TRAINER')) {
      if (!batch || ![batch.evaluatorUserId, batch.trainerUserId].includes(principal.userId)) throw new ForbiddenException('Activity is not assigned to this reviewer');
    } else if (!tenant.permissions.includes('activity:review') && !tenant.permissions.includes('activity:approve')) {
      throw new ForbiddenException('Activity review permission required');
    }
    if (input.decision === 'VERIFIED' && input.verifiedHours! > Number(current.claimedHours)) throw new BadRequestException('Verified hours cannot exceed claimed hours');
    return this.prisma.$transaction(async (tx) => {
      const status = input.decision === 'VERIFIED' ? 'VERIFIED' : input.decision;
      const updated = await tx.studentActivityLog.update({ where: { id: logId }, data: { status, verifiedHours: input.verifiedHours, reviewerUserId: principal.userId }, include: { reviewEvents: true } });
      await tx.activityReviewEvent.create({ data: { studentActivityLogId: logId, actorUserId: principal.userId, decision: input.decision, reason: input.reason, verifiedHours: input.verifiedHours } });
      await this.audit.recordInTransaction(tx, { actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId, action: 'STUDENT_ACTIVITY_REVIEWED', entityType: 'StudentActivityLog', entityId: logId, previousValue: { status: current.status }, newValue: { status, verifiedHours: input.verifiedHours }, reason: input.reason, requestId });
      return updated;
    });
  }

  async ownActivities(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    return this.prisma.studentActivityLog.findMany({ where: { student: { userId: principal.userId }, studentEnrolment: { institutionId: tenant.institutionId } }, include: { activityBankVersion: true, reviewEvents: true }, orderBy: { createdAt: 'desc' } });
  }

  async reports(tenant: ResolvedTenantContext) {
    const [sessions, attendance, activities] = await Promise.all([
      this.prisma.learningSession.count({ where: { batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } } }),
      this.prisma.attendanceRecord.aggregate({ where: { session: { batch: { courseOffering: { offeringInstitutionId: tenant.institutionId } } } }, _count: true, _sum: { verifiedMinutes: true } }),
      this.prisma.studentActivityLog.groupBy({ by: ['status'], where: { studentEnrolment: { institutionId: tenant.institutionId } }, _count: true }),
    ]);
    return { sessions, attendanceRecords: attendance._count, verifiedMinutes: attendance._sum.verifiedMinutes ?? 0, activitySubmissions: activities };
  }
}
