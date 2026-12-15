import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  createDocumentTemplateSchema,
  createGrievanceSchema,
  createProgressionRuleSchema,
  createTransferRequestSchema,
  decideProgressionSchema,
  decideTransferSchema,
  issueDocumentSchema,
  revokeDocumentSchema,
  updateGrievanceSchema,
  type CreateDocumentTemplateInput,
  type CreateGrievanceInput,
  type CreateProgressionRuleInput,
  type CreateTransferRequestInput,
  type DecideProgressionInput,
  type DecideTransferInput,
  type IssueDocumentInput,
  type RevokeDocumentInput,
  type UpdateGrievanceInput,
} from '@nclms/validation';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ProgressionService {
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
    if (!student) throw new ForbiddenException('Link a verified student profile before lifecycle actions');
    return student;
  }

  async createRule(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateProgressionRuleInput, requestId?: string) {
    const input = this.parse(createProgressionRuleSchema, raw);
    const latest = await this.prisma.progressionRuleVersion.findFirst({
      where: { institutionId: tenant.institutionId, curriculumVersionId: input.curriculumVersionId ?? null },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    return this.prisma.$transaction(async (tx) => {
      const rule = await tx.progressionRuleVersion.create({
        data: {
          institutionId: tenant.institutionId,
          curriculumVersionId: input.curriculumVersionId,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          reference: input.reference,
          minimumCredits: input.minimumCredits,
          maximumCredits: input.maximumCredits,
          permitsYearDown: input.permitsYearDown,
          permitsPromotion: input.permitsPromotion,
          requiresMandatoryClearance: input.requiresMandatoryClearance,
          effectiveFrom: input.effectiveFrom,
          effectiveTo: input.effectiveTo,
          createdBy: principal.userId,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'PROGRESSION_RULE_CREATED',
        entityType: 'ProgressionRuleVersion',
        entityId: rule.id,
        newValue: rule,
        requestId,
      });
      return rule;
    });
  }

  async decideProgression(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: DecideProgressionInput, requestId?: string) {
    const input = this.parse(decideProgressionSchema, raw);
    const enrolment = await this.prisma.studentEnrolment.findFirst({
      where: { id: input.studentEnrolmentId, institutionId: tenant.institutionId, isCurrent: true, student: { mergedIntoStudentId: null } },
      include: { student: true },
    });
    if (!enrolment) throw new NotFoundException('Student enrolment not found');
    const rule = await this.prisma.progressionRuleVersion.findFirst({
      where: {
        institutionId: tenant.institutionId,
        enabled: true,
        effectiveFrom: { lte: input.effectiveAt ?? new Date() },
        OR: [{ effectiveTo: null }, { effectiveTo: { gte: input.effectiveAt ?? new Date() } }],
        AND: [{ OR: [{ curriculumVersionId: null }, { curriculumVersionId: enrolment.curriculumVersionId }] }],
      },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (rule?.requiresMandatoryClearance && input.outstandingConditions?.length) {
      if (input.decision === 'APPROVED' || input.decision === 'COMPLETED') {
        throw new BadRequestException('Outstanding mandatory conditions prevent promotion or completion');
      }
    }
    if (rule && input.decision === 'APPROVED' && !rule.permitsPromotion) {
      throw new BadRequestException('The active progression rule does not permit promotion');
    }
    return this.prisma.$transaction(async (tx) => {
      const previousStatus = enrolment.student.status;
      const decision = await tx.progressionDecision.create({
        data: {
          institutionId: tenant.institutionId,
          studentId: enrolment.studentId,
          studentEnrolmentId: enrolment.id,
          ruleVersionId: rule?.id,
          decision: input.decision,
          targetYearOfStudy: input.targetYearOfStudy,
          targetSemester: input.targetSemester,
          ...(input.outstandingConditions ? { outstandingConditions: input.outstandingConditions } : {}),
          reasonCode: input.reasonCode,
          reason: input.reason,
          effectiveAt: input.effectiveAt ?? new Date(),
          actorUserId: principal.userId,
        },
      });
      if (input.decision === 'APPROVED' || input.decision === 'COMPLETED') {
        const nextStatus = input.decision === 'COMPLETED' ? 'PROGRAMME_COMPLETED' : 'ACTIVE';
        await tx.student.update({ where: { id: enrolment.studentId }, data: { status: nextStatus } });
        await tx.studentLifecycleEvent.create({
          data: {
            studentId: enrolment.studentId,
            institutionId: tenant.institutionId,
            studentEnrolmentId: enrolment.id,
            previousStatus,
            newStatus: nextStatus,
            transition: input.decision,
            reasonCode: input.reasonCode,
            reason: input.reason,
            policyReference: rule?.reference,
            effectiveAt: input.effectiveAt ?? new Date(),
            actorUserId: principal.userId,
            requestId,
          },
        });
        if (input.targetYearOfStudy || input.targetSemester) {
          await tx.studentEnrolment.update({
            where: { id: enrolment.id },
            data: {
              ...(input.targetYearOfStudy ? { yearOfStudy: input.targetYearOfStudy } : {}),
              ...(input.targetSemester ? { semester: input.targetSemester } : {}),
            },
          });
        }
      }
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'STUDENT_PROGRESSION_DECIDED',
        entityType: 'ProgressionDecision',
        entityId: decision.id,
        newValue: { decision: input.decision, targetYearOfStudy: input.targetYearOfStudy, targetSemester: input.targetSemester },
        reason: input.reason,
        requestId,
      });
      return decision;
    });
  }

  async submitTransfer(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateTransferRequestInput, requestId?: string) {
    const input = this.parse(createTransferRequestSchema, raw);
    const student = await this.ownedStudent(principal);
    if (input.receivingInstitutionId === tenant.institutionId) {
      throw new BadRequestException('Receiving institution must differ from the current institution');
    }
    const receiving = await this.prisma.institution.findFirst({
      where: { id: input.receivingInstitutionId, isActive: true },
      select: { id: true },
    });
    if (!receiving) throw new NotFoundException('Receiving institution not found');
    const current = await this.prisma.studentEnrolment.findFirst({
      where: { studentId: student.id, institutionId: tenant.institutionId, isCurrent: true, verificationStatus: 'VERIFIED' },
      select: { id: true },
    });
    if (!current) throw new ForbiddenException('Verified current enrolment not found');
    return this.prisma.$transaction(async (tx) => {
      const request = await tx.transferRequest.create({
        data: {
          studentId: student.id,
          currentInstitutionId: tenant.institutionId,
          receivingInstitutionId: receiving.id,
          targetProgrammeId: input.targetProgrammeId,
          reason: input.reason,
          submittedBy: principal.userId,
        },
      });
      await tx.studentLifecycleEvent.create({
        data: {
          studentId: student.id,
          institutionId: tenant.institutionId,
          studentEnrolmentId: current.id,
          previousStatus: 'ACTIVE',
          newStatus: 'TRANSFER_PENDING',
          transition: 'REQUESTED',
          reasonCode: 'TRANSFER_REQUESTED',
          reason: input.reason,
          effectiveAt: new Date(),
          actorUserId: principal.userId,
          requestId,
        },
      });
      await tx.student.update({ where: { id: student.id }, data: { status: 'TRANSFER_PENDING' } });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'TRANSFER_REQUESTED',
        entityType: 'TransferRequest',
        entityId: request.id,
        newValue: { status: 'REQUESTED', receivingInstitutionId: receiving.id },
        reason: input.reason,
        requestId,
      });
      return request;
    });
  }

  async decideTransfer(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, requestId: string, raw: DecideTransferInput, requestIdHeader?: string) {
    const input = this.parse(decideTransferSchema, raw);
    const request = await this.prisma.transferRequest.findFirst({
      where: {
        id: requestId,
        status: 'REQUESTED',
        OR: [{ currentInstitutionId: tenant.institutionId }, { receivingInstitutionId: tenant.institutionId }],
      },
    });
    if (!request) throw new NotFoundException('Transfer request not found');
    return this.prisma.$transaction(async (tx) => {
      const decision = await tx.transferDecision.create({
        data: {
          transferRequestId: request.id,
          institutionId: tenant.institutionId,
          actorUserId: principal.userId,
          decision: input.decision,
          reasonCode: input.reasonCode,
          reason: input.reason,
          effectiveAt: input.effectiveAt,
        },
      });
      const status = input.decision === 'APPROVED' ? 'APPROVED' : input.decision;
      await tx.transferRequest.update({
        where: { id: request.id },
        data: { status, reviewedBy: principal.userId, decidedAt: new Date(), effectiveAt: input.effectiveAt },
      });
      if (status === 'APPROVED') {
        await tx.student.update({ where: { id: request.studentId }, data: { status: 'TRANSFERRED' } });
        await tx.studentLifecycleEvent.create({
          data: {
            studentId: request.studentId,
            institutionId: tenant.institutionId,
            previousStatus: 'TRANSFER_PENDING',
            newStatus: 'TRANSFERRED',
            transition: 'APPROVED',
            reasonCode: input.reasonCode,
            reason: input.reason,
            effectiveAt: input.effectiveAt ?? new Date(),
            actorUserId: principal.userId,
            requestId: requestIdHeader,
          },
        });
      }
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'TRANSFER_DECIDED',
        entityType: 'TransferRequest',
        entityId: request.id,
        previousValue: { status: request.status },
        newValue: { status },
        reason: input.reason,
        requestId: requestIdHeader,
      });
      return decision;
    });
  }

  async listTransfers(tenant: ResolvedTenantContext) {
    return this.prisma.transferRequest.findMany({
      where: { OR: [{ currentInstitutionId: tenant.institutionId }, { receivingInstitutionId: tenant.institutionId }] },
      include: { decisions: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async submitGrievance(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateGrievanceInput, requestId?: string) {
    const input = this.parse(createGrievanceSchema, raw);
    const student = await this.ownedStudent(principal);
    return this.prisma.$transaction(async (tx) => {
      const grievance = await tx.grievance.create({
        data: {
          institutionId: tenant.institutionId,
          studentId: student.id,
          category: input.category,
          subject: input.subject,
          description: input.description,
          dueAt: input.dueAt,
        },
      });
      await tx.grievanceEvent.create({
        data: { grievanceId: grievance.id, actorUserId: principal.userId, status: 'OPEN', reason: 'Grievance submitted' },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'GRIEVANCE_SUBMITTED',
        entityType: 'Grievance',
        entityId: grievance.id,
        newValue: { status: 'OPEN' },
        requestId,
      });
      return grievance;
    });
  }

  async ownGrievances(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.ownedStudent(principal);
    return this.prisma.grievance.findMany({
      where: { studentId: student.id, institutionId: tenant.institutionId },
      include: { events: { orderBy: { createdAt: 'desc' } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async updateGrievance(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, grievanceId: string, raw: UpdateGrievanceInput, requestId?: string) {
    const input = this.parse(updateGrievanceSchema, raw);
    const grievance = await this.prisma.grievance.findFirst({
      where: { id: grievanceId, institutionId: tenant.institutionId },
    });
    if (!grievance) throw new NotFoundException('Grievance not found');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.grievance.update({
        where: { id: grievanceId },
        data: {
          status: input.status,
          ownerUserId: principal.userId,
          decision: input.decision,
          resolvedAt: input.status === 'RESOLVED' || input.status === 'CLOSED' ? new Date() : null,
        },
      });
      await tx.grievanceEvent.create({
        data: { grievanceId, actorUserId: principal.userId, status: input.status, reason: input.reason },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'GRIEVANCE_UPDATED',
        entityType: 'Grievance',
        entityId: grievanceId,
        previousValue: { status: grievance.status },
        newValue: { status: input.status },
        reason: input.reason,
        requestId,
      });
      return updated;
    });
  }

  async createTemplate(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateDocumentTemplateInput, requestId?: string) {
    const input = this.parse(createDocumentTemplateSchema, raw);
    const latest = await this.prisma.documentTemplate.findFirst({
      where: { institutionId: tenant.institutionId, documentType: input.documentType },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    return this.prisma.$transaction(async (tx) => {
      const template = await tx.documentTemplate.create({
        data: {
          institutionId: tenant.institutionId,
          documentType: input.documentType,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          title: input.title,
          templateReference: input.templateReference,
          createdBy: principal.userId,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'DOCUMENT_TEMPLATE_CREATED',
        entityType: 'DocumentTemplate',
        entityId: template.id,
        newValue: { documentType: input.documentType, versionNumber: template.versionNumber },
        requestId,
      });
      return template;
    });
  }

  async issueDocument(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: IssueDocumentInput, requestId?: string) {
    const input = this.parse(issueDocumentSchema, raw);
    if (input.documentType === 'DEGREE_CERTIFICATE') {
      throw new BadRequestException('Degree certificate issuance requires a separately authorised degree-awarding workflow');
    }
    const enrolment = await this.prisma.studentEnrolment.findFirst({
      where: { id: input.studentEnrolmentId, institutionId: tenant.institutionId, isCurrent: true, student: { mergedIntoStudentId: null } },
      include: { student: true },
    });
    if (!enrolment) throw new NotFoundException('Student enrolment not found');
    const template = await this.prisma.documentTemplate.findFirst({
      where: { id: input.templateId, institutionId: tenant.institutionId, documentType: input.documentType, isActive: true },
    });
    if (!template) throw new NotFoundException('Active document template not found');
    return this.prisma.$transaction(async (tx) => {
      const serialNumber = `NCLMS-${tenant.institutionId.slice(0, 8).toUpperCase()}-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
      const snapshotJson = JSON.stringify(input.snapshot);
      const verificationHash = createHash('sha256').update(`${serialNumber}:${snapshotJson}`).digest('hex');
      const document = await tx.issuedDocument.create({
        data: {
          institutionId: tenant.institutionId,
          templateId: template.id,
          studentId: enrolment.studentId,
          documentType: input.documentType,
          serialNumber,
          verificationHash,
          snapshot: input.snapshot as object,
          status: 'ISSUED',
          supersedesDocumentId: input.supersedesDocumentId,
          issuedBy: principal.userId,
        },
      });
      await tx.documentEvent.create({
        data: {
          documentId: document.id,
          actorUserId: principal.userId,
          action: 'ISSUED',
          newStatus: 'ISSUED',
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'DOCUMENT_ISSUE',
        entityType: 'IssuedDocument',
        entityId: document.id,
        newValue: { serialNumber, documentType: input.documentType, status: 'ISSUED' },
        requestId,
      });
      return document;
    });
  }

  async revokeDocument(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, documentId: string, raw: RevokeDocumentInput, requestId?: string) {
    const input = this.parse(revokeDocumentSchema, raw);
    const document = await this.prisma.issuedDocument.findFirst({
      where: { id: documentId, institutionId: tenant.institutionId, status: { notIn: ['REVOKED', 'CANCELLED'] } },
    });
    if (!document) throw new NotFoundException('Active issued document not found');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.issuedDocument.update({
        where: { id: documentId },
        data: { status: 'REVOKED', revokedAt: new Date(), revokedReason: input.reason },
      });
      await tx.documentEvent.create({
        data: {
          documentId,
          actorUserId: principal.userId,
          action: 'REVOKED',
          reason: input.reason,
          previousStatus: document.status,
          newStatus: 'REVOKED',
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'DOCUMENT_REVOKED',
        entityType: 'IssuedDocument',
        entityId: documentId,
        previousValue: { status: document.status },
        newValue: { status: 'REVOKED' },
        reason: input.reason,
        requestId,
      });
      return updated;
    });
  }

  async ownDocuments(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.ownedStudent(principal);
    return this.prisma.issuedDocument.findMany({
      where: { studentId: student.id, institutionId: tenant.institutionId },
      include: { template: true, events: { orderBy: { createdAt: 'desc' } } },
      orderBy: { issuedAt: 'desc' },
    });
  }

  async verifyDocument(tenant: ResolvedTenantContext, hash: string) {
    if (!/^[a-f0-9]{64}$/i.test(hash)) throw new BadRequestException('Invalid document verification hash');
    const document = await this.prisma.issuedDocument.findFirst({
      where: { verificationHash: hash.toLowerCase(), institutionId: tenant.institutionId },
      select: {
        serialNumber: true,
        documentType: true,
        status: true,
        issuedAt: true,
        revokedAt: true,
        institution: { select: { name: true, code: true } },
      },
    });
    if (!document) throw new NotFoundException('Document not found');
    return document;
  }
}
