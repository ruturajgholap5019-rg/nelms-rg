import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  applyProgrammeCreditSchema,
  createCreditRuleSchema,
  decideCreditRecognitionSchema,
  postCreditLedgerSchema,
  reverseCreditSchema,
  submitCreditRecognitionSchema,
  type ApplyProgrammeCreditInput,
  type CreateCreditRuleInput,
  type DecideCreditRecognitionInput,
  type PostCreditLedgerInput,
  type ReverseCreditInput,
  type SubmitCreditRecognitionInput,
} from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class CreditService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private parse<T>(schema: { safeParse(value: unknown): { success: boolean; data?: T; error?: { flatten(): unknown } } }, value: unknown): T {
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new BadRequestException(parsed.error?.flatten());
    return parsed.data as T;
  }

  async createRule(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: CreateCreditRuleInput, requestId?: string) {
    const input = this.parse(createCreditRuleSchema, raw);
    const latest = await this.prisma.creditRuleVersion.findFirst({
      where: { institutionId: tenant.institutionId, curriculumVersionId: input.curriculumVersionId ?? null, categoryId: input.categoryId ?? null },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    return this.prisma.$transaction(async (tx) => {
      const rule = await tx.creditRuleVersion.create({
        data: {
          institutionId: tenant.institutionId,
          curriculumVersionId: input.curriculumVersionId,
          categoryId: input.categoryId,
          versionNumber: (latest?.versionNumber ?? 0) + 1,
          reference: input.reference,
          semesterMinCredits: input.semesterMinCredits,
          semesterMaxCredits: input.semesterMaxCredits,
          categoryMinCredits: input.categoryMinCredits,
          categoryMaxCredits: input.categoryMaxCredits,
          externalCreditMax: input.externalCreditMax,
          effectiveFrom: input.effectiveFrom,
          effectiveTo: input.effectiveTo,
          createdBy: principal.userId,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'CREDIT_RULE_CREATED',
        entityType: 'CreditRuleVersion',
        entityId: rule.id,
        newValue: rule,
        requestId,
      });
      return rule;
    });
  }

  async listRules(tenant: ResolvedTenantContext) {
    return this.prisma.creditRuleVersion.findMany({
      where: { institutionId: tenant.institutionId },
      orderBy: [{ effectiveFrom: 'desc'}, { versionNumber: 'desc' }],
    });
  }

  async postLedger(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: PostCreditLedgerInput, requestId?: string) {
    const input = this.parse(postCreditLedgerSchema, raw);
    const enrolment = await this.prisma.studentEnrolment.findFirst({
      where: { id: input.studentEnrolmentId, isCurrent: true, student: { mergedIntoStudentId: null } },
      include: { student: true },
    });
    if (!enrolment) throw new NotFoundException('Student enrolment not found');
    if (input.courseEnrolmentId) {
      const courseEnrolment = await this.prisma.courseEnrolment.findFirst({
        where: { id: input.courseEnrolmentId, studentEnrolmentId: enrolment.id },
        select: { id: true },
      });
      if (!courseEnrolment) throw new ForbiddenException('Course enrolment is not owned by this student');
    }
    return this.prisma.$transaction(async (tx) => {
      const entry = await tx.creditLedgerEntry.create({
        data: {
          studentId: enrolment.studentId,
          institutionId: tenant.institutionId,
          courseEnrolmentId: input.courseEnrolmentId,
          courseVersionId: input.courseVersionId,
          categoryId: input.categoryId,
          sourceReference: input.sourceReference,
          creditValue: input.creditValue,
          status: input.status,
          isSurplus: input.status === 'SURPLUS',
          academicYear: input.academicYear,
          semester: input.semester,
          effectiveAt: new Date(),
          reason: input.reason,
          actorUserId: principal.userId,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'CREDIT_LEDGER_POSTED',
        entityType: 'CreditLedgerEntry',
        entityId: entry.id,
        newValue: { status: entry.status, creditValue: input.creditValue, sourceReference: entry.sourceReference },
        reason: input.reason,
        requestId,
      });
      return entry;
    }).catch((error) => {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('Duplicate credit ledger entry for this source and lifecycle state');
      }
      throw error;
    });
  }

  async reverseLedger(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, entryId: string, raw: ReverseCreditInput, requestId?: string) {
    const input = this.parse(reverseCreditSchema, raw);
    if (input.ledgerEntryId !== entryId) throw new BadRequestException('Ledger entry ID mismatch');
    const current = await this.prisma.creditLedgerEntry.findFirst({
      where: { id: entryId, institutionId: tenant.institutionId, status: { notIn: ['REVERSED', 'EXPIRED'] } },
    });
    if (!current) throw new NotFoundException('Active credit ledger entry not found');
    return this.prisma.$transaction(async (tx) => {
      const reversed = await tx.creditLedgerEntry.create({
        data: {
          studentId: current.studentId,
          institutionId: tenant.institutionId,
          courseEnrolmentId: current.courseEnrolmentId,
          courseVersionId: current.courseVersionId,
          recognitionRequestId: current.recognitionRequestId,
          categoryId: current.categoryId,
          sourceReference: `${current.sourceReference}#reverse:${current.id}`,
          creditValue: current.creditValue,
          status: 'REVERSED',
          isSurplus: false,
          programmeRequirementKey: current.programmeRequirementKey,
          academicYear: current.academicYear,
          semester: current.semester,
          effectiveAt: new Date(),
          supersedesEntryId: current.id,
          reason: input.reason,
          actorUserId: principal.userId,
        },
      });
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'CREDIT_LEDGER_REVERSED',
        entityType: 'CreditLedgerEntry',
        entityId: reversed.id,
        previousValue: { status: current.status },
        newValue: { status: 'REVERSED', supersedesEntryId: current.id },
        reason: input.reason,
        requestId,
      });
      return reversed;
    });
  }

  async submitRecognition(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: SubmitCreditRecognitionInput, requestId?: string) {
    const input = this.parse(submitCreditRecognitionSchema, raw);
    const enrolment = await this.prisma.studentEnrolment.findFirst({
      where: { id: input.studentEnrolmentId, isCurrent: true, verificationStatus: 'VERIFIED', student: { mergedIntoStudentId: null } },
      include: { student: true },
    });
    if (!enrolment) throw new NotFoundException('Student enrolment not found');
    if (input.courseEnrolmentId) {
      const courseEnrolment = await this.prisma.courseEnrolment.findFirst({
        where: { id: input.courseEnrolmentId, studentEnrolmentId: enrolment.id },
        select: { id: true },
      });
      if (!courseEnrolment) throw new ForbiddenException('Course enrolment is not owned by this student');
    }
    if (input.sourceInstitutionId !== tenant.institutionId) {
      throw new ForbiddenException('Recognition source must match the tenant institution');
    }
    const source = await this.prisma.institution.findFirst({
      where: { id: tenant.institutionId, isActive: true },
      select: { id: true, type: true },
    });
    if (!source) throw new NotFoundException('Source institution not found');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const request = await tx.creditRecognitionRequest.create({
          data: {
            studentId: enrolment.studentId,
            sourceInstitutionId: source.id,
            homeInstitutionId: enrolment.institutionId,
            courseEnrolmentId: input.courseEnrolmentId,
            courseVersionId: input.courseVersionId,
            proposedCredits: input.proposedCredits,
            evidenceReference: input.evidenceReference,
            submittedBy: principal.userId,
          },
        });
        await this.audit.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'CREDIT_RECOGNITION_SUBMITTED',
          entityType: 'CreditRecognitionRequest',
          entityId: request.id,
          newValue: { status: 'PENDING', proposedCredits: input.proposedCredits },
          requestId,
        });
        return request;
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('Duplicate recognition request');
      }
      throw error;
    }
  }

  async decideRecognition(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, requestId: string, raw: DecideCreditRecognitionInput, requestIdHeader?: string) {
    const input = this.parse(decideCreditRecognitionSchema, raw);
    const request = await this.prisma.creditRecognitionRequest.findFirst({
      where: { id: requestId, homeInstitutionId: tenant.institutionId, status: { in: ['PENDING', 'IN_REVIEW', 'RETURNED'] } },
    });
    if (!request) throw new NotFoundException('Recognition request not found');
    return this.prisma.$transaction(async (tx) => {
      const status = input.decision;
      const updated = await tx.creditRecognitionRequest.update({
        where: { id: requestId },
        data: {
          status,
          reasonCode: input.reasonCode,
          reason: input.reason,
          reviewedBy: principal.userId,
          decidedAt: new Date(),
        },
      });
      await tx.creditRecognitionDecision.create({
        data: {
          recognitionRequestId: requestId,
          actorUserId: principal.userId,
          decision: status,
          reasonCode: input.reasonCode,
          reason: input.reason,
        },
      });
      if (status === 'APPROVED') {
        await tx.creditLedgerEntry.create({
          data: {
            studentId: request.studentId,
            institutionId: tenant.institutionId,
            courseEnrolmentId: request.courseEnrolmentId,
            courseVersionId: request.courseVersionId,
            recognitionRequestId: request.id,
            sourceReference: `recognition:${request.id}`,
            creditValue: input.recognisedCredits!,
            status: 'CREDIT_RECOGNISED',
            effectiveAt: new Date(),
            reason: input.reason,
            actorUserId: principal.userId,
          },
        });
      }
      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'CREDIT_RECOGNITION_DECIDED',
        entityType: 'CreditRecognitionRequest',
        entityId: requestId,
        previousValue: { status: request.status },
        newValue: { status, reasonCode: input.reasonCode },
        reason: input.reason,
        requestId: requestIdHeader,
      });
      return updated;
    });
  }

  async listRecognition(tenant: ResolvedTenantContext) {
    return this.prisma.creditRecognitionRequest.findMany({
      where: { homeInstitutionId: tenant.institutionId },
      include: { student: true, sourceInstitution: true, decisions: { orderBy: { createdAt: 'desc' } } },
      orderBy: { submittedAt: 'desc' },
    });
  }

  async applyToProgramme(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, raw: ApplyProgrammeCreditInput, requestId?: string) {
    const input = this.parse(applyProgrammeCreditSchema, raw);
    const ledger = await this.prisma.creditLedgerEntry.findFirst({
      where: { id: input.ledgerEntryId, institutionId: tenant.institutionId, status: 'CREDIT_RECOGNISED', isSurplus: false },
    });
    if (!ledger) throw new NotFoundException('Recognised credit ledger entry not found');
    const curriculum = await this.prisma.curriculumVersion.findFirst({
      where: { id: input.curriculumVersionId, isActive: true },
    });
    if (!curriculum) throw new NotFoundException('Active curriculum version not found');
    if (ledger.studentId !== undefined) {
      const enrolment = await this.prisma.studentEnrolment.findFirst({
        where: { studentId: ledger.studentId, institutionId: tenant.institutionId, curriculumVersionId: input.curriculumVersionId, isCurrent: true },
        select: { id: true },
      });
      if (!enrolment) throw new ForbiddenException('Student is not enrolled in this curriculum');
    }
    if (input.appliedCredits > Number(ledger.creditValue)) {
      throw new BadRequestException('Applied credits cannot exceed recognised credit value');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const application = await tx.programmeCreditApplication.create({
          data: {
            studentId: ledger.studentId,
            institutionId: tenant.institutionId,
            curriculumVersionId: input.curriculumVersionId,
            ledgerEntryId: ledger.id,
            requirementKey: input.requirementKey,
            categoryId: input.categoryId,
            appliedCredits: input.appliedCredits,
            academicYear: input.academicYear,
            semester: input.semester,
            actorUserId: principal.userId,
            reason: input.reason,
          },
        });
        await tx.creditLedgerEntry.create({
          data: {
            studentId: ledger.studentId,
            institutionId: tenant.institutionId,
            courseEnrolmentId: ledger.courseEnrolmentId,
            courseVersionId: ledger.courseVersionId,
            recognitionRequestId: ledger.recognitionRequestId,
            categoryId: input.categoryId ?? ledger.categoryId,
            sourceReference: `application:${application.id}`,
            creditValue: input.appliedCredits,
            status: 'CREDIT_APPLIED',
            programmeRequirementKey: input.requirementKey,
            academicYear: input.academicYear,
            semester: input.semester,
            effectiveAt: new Date(),
            reason: input.reason,
            actorUserId: principal.userId,
          },
        });
        await this.audit.recordInTransaction(tx, {
          actorUserId: principal.userId,
          actorRole: tenant.roleCode,
          institutionId: tenant.institutionId,
          action: 'CREDIT_APPLIED_TO_PROGRAMME',
          entityType: 'ProgrammeCreditApplication',
          entityId: application.id,
          newValue: { requirementKey: input.requirementKey, appliedCredits: input.appliedCredits },
          reason: input.reason,
          requestId,
        });
        return application;
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException('Credit is already applied to this curriculum requirement');
      }
      throw error;
    }
  }

  async summary(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, mergedIntoStudentId: null, enrolments: { some: { institutionId: tenant.institutionId, isCurrent: true } } },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found in this institution');
    return this.buildSummary(student.id, tenant.institutionId);
  }

  async ownSummary(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.prisma.student.findFirst({
      where: { userId: principal.userId, mergedIntoStudentId: null },
      select: { id: true },
    });
    if (!student) throw new ForbiddenException('Link a verified student profile before viewing credit summary');
    const membership = await this.prisma.studentEnrolment.findFirst({
      where: { studentId: student.id, institutionId: tenant.institutionId, isCurrent: true },
      select: { id: true },
    });
    if (!membership) throw new ForbiddenException('Student has no current enrolment in this institution');
    return this.buildSummary(student.id, tenant.institutionId);
  }

  private async buildSummary(studentId: string, institutionId: string) {
    const entries = await this.prisma.creditLedgerEntry.findMany({
      where: { studentId, institutionId },
      select: { status: true, creditValue: true, isSurplus: true },
    });
    const totalByStatus = (status: string) => entries
      .filter((entry) => entry.status === status)
      .reduce((sum, entry) => sum + Number(entry.creditValue), 0);
    return {
      proposed: totalByStatus('CREDIT_ELIGIBLE') + totalByStatus('CREDIT_RECOMMENDED'),
      approved: totalByStatus('CREDIT_APPROVED'),
      recognised: totalByStatus('CREDIT_RECOGNISED'),
      applied: totalByStatus('CREDIT_APPLIED'),
      surplus: entries.filter((entry) => entry.isSurplus || entry.status === 'SURPLUS').reduce((sum, entry) => sum + Number(entry.creditValue), 0),
      rejected: totalByStatus('REJECTED'),
      reversed: totalByStatus('REVERSED'),
      expired: totalByStatus('EXPIRED'),
      abcConfirmed: totalByStatus('ABC_CONFIRMED'),
    };
  }
}
