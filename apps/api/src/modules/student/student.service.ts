import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, PaginatedResult, ResolvedTenantContext } from '@nclms/contracts';
import { BulkImportStatus, StudentStatus, VerificationStatus } from '@nclms/types';
import {
  bulkStudentImportSchema,
  mergeStudentIdentitySchema,
  paginationQuerySchema,
  registerStudentSchema,
  verifyStudentProfileSchema,
  type BulkStudentImportInput,
  type MergeStudentIdentityInput,
  type PaginationQuery,
  type RegisterStudentInput,
  type VerifyStudentProfileInput,
} from '@nclms/validation';
import { randomBytes } from 'crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface BulkRowIssue {
  rowIndex: number;
  type: 'VALIDATION_ERROR' | 'DUPLICATE_DETECTED';
  message: string;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  generateNclmsStudentId(admissionYear: number): string {
    const suffix = randomBytes(4).toString('hex').toUpperCase();
    return `NCLMS-STU-${admissionYear}-${suffix}`;
  }

  private async findDuplicateStudent(
    institutionId: string,
    input: Pick<RegisterStudentInput, 'email' | 'mobile' | 'identifiers'>,
  ): Promise<string | null> {
    if (input.email) {
      const byEmail = await this.prisma.student.findFirst({
        where: { email: input.email, mergedIntoStudentId: null },
        select: { id: true },
      });
      if (byEmail) return `email (${input.email})`;
    }

    if (input.mobile) {
      const byMobile = await this.prisma.student.findFirst({
        where: { mobile: input.mobile, mergedIntoStudentId: null },
        select: { id: true },
      });
      if (byMobile) return `mobile (${input.mobile})`;
    }

    for (const ident of input.identifiers) {
      const byIdent = await this.prisma.studentIdentifier.findFirst({
        where: {
          type: ident.type,
          value: ident.value,
          OR: [{ issuingInstitutionId: institutionId }, { issuingInstitutionId: null }],
        },
        select: { id: true },
      });
      if (byIdent) return `${ident.type} (${ident.value})`;
    }

    return null;
  }

  async registerStudent(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: RegisterStudentInput,
    requestId?: string,
  ) {
    const parsed = registerStudentSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const input = parsed.data;

    const duplicateReason = await this.findDuplicateStudent(tenant.institutionId, input);
    if (duplicateReason) {
      throw new ConflictException(
        `Possible duplicate student detected matching ${duplicateReason}`,
      );
    }

    const nclmsStudentId = this.generateNclmsStudentId(input.admissionYear);

    const created = await this.prisma.$transaction(async (tx) => {
      const student = await tx.student.create({
        data: {
          nclmsStudentId,
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth,
          email: input.email,
          mobile: input.mobile,
          emergencyContact: input.emergencyContact,
          status: StudentStatus.APPLICANT,
        },
      });

      if (input.identifiers.length > 0) {
        await tx.studentIdentifier.createMany({
          data: input.identifiers.map((ident) => ({
            studentId: student.id,
            type: ident.type,
            value: ident.value,
            issuingInstitutionId: tenant.institutionId,
            verificationStatus: VerificationStatus.PENDING_STAFF_VERIFICATION,
          })),
        });
      }

      const enrolment = await tx.studentEnrolment.create({
        data: {
          studentId: student.id,
          institutionId: tenant.institutionId,
          admissionYear: input.admissionYear,
          academicYear: input.academicYear,
          yearOfStudy: input.yearOfStudy,
          semester: input.semester,
          division: input.division,
          rollNumber: input.rollNumber,
          verificationStatus: VerificationStatus.PENDING_STUDENT_REVIEW,
          isCurrent: true,
        },
      });

      return { student, enrolment };
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'STUDENT_REGISTERED',
      entityType: 'Student',
      entityId: created.student.id,
      newValue: {
        nclmsStudentId: created.student.nclmsStudentId,
        enrolmentId: created.enrolment.id,
      },
      requestId,
    });

    return created;
  }

  async linkAuthenticatedStudent(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, enrolmentId: string, requestId?: string) {
    const enrolment = await this.prisma.studentEnrolment.findFirst({
      where: { id: enrolmentId, institutionId: tenant.institutionId, isCurrent: true, verificationStatus: VerificationStatus.VERIFIED, student: { mergedIntoStudentId: null } },
      include: { student: true },
    });
    if (!enrolment) throw new NotFoundException('Verified current enrolment not found');
    if (enrolment.student.userId && enrolment.student.userId !== principal.userId) throw new ConflictException('Student record is already linked');
    if (principal.email && enrolment.student.email?.toLowerCase() !== principal.email.toLowerCase()) throw new ForbiddenException('Authenticated email must match the verified student record');
    const linked = await this.prisma.$transaction(async (tx) => {
      const result = await tx.student.updateMany({ where: { id: enrolment.studentId, OR: [{ userId: null }, { userId: principal.userId }] }, data: { userId: principal.userId } });
      if (result.count !== 1) throw new ConflictException('Authenticated identity is already linked to another student');
      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId, actorRole: tenant.roleCode, institutionId: tenant.institutionId,
        action: 'STUDENT_IDENTITY_LINKED', entityType: 'Student', entityId: enrolment.studentId,
        newValue: { enrolmentId: enrolment.id }, requestId,
      });
      return { studentId: enrolment.studentId, enrolmentId: enrolment.id };
    });
    return linked;
  }

  async getOwnProfile(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    const student = await this.prisma.student.findFirst({
      where: { userId: principal.userId, mergedIntoStudentId: null },
      include: { enrolments: { where: { institutionId: tenant.institutionId, isCurrent: true }, include: { courseEnrolments: { include: { courseOffering: { include: { courseVersion: true } }, batch: true } } } } },
    });
    if (!student) throw new NotFoundException('No student profile is linked in this institution');
    return student;
  }

  async listInstitutionStudents(
    tenant: ResolvedTenantContext,
    rawQuery: Partial<PaginationQuery>,
  ): Promise<PaginatedResult<unknown>> {
    const query = paginationQuerySchema.parse(rawQuery);
    const skip = (query.page - 1) * query.pageSize;

    const where = {
      institutionId: tenant.institutionId,
      isCurrent: true,
      student: { mergedIntoStudentId: null },
    };

    const [items, total] = await Promise.all([
      this.prisma.studentEnrolment.findMany({
        where,
        include: {
          student: {
            include: { identifiers: true },
          },
        },
        skip,
        take: query.pageSize,
        orderBy: { createdAt: query.sortOrder },
      }),
      this.prisma.studentEnrolment.count({ where }),
    ]);

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async bulkImportStudents(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: BulkStudentImportInput,
    requestId?: string,
  ) {
    const parsed = bulkStudentImportSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { fileName, rows } = parsed.data;

    let createdCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;
    const issues: BulkRowIssue[] = [];

    for (let i = 0; i < rows.length; i += 1) {
      const rowParsed = registerStudentSchema.safeParse(rows[i]);
      if (!rowParsed.success) {
        errorCount += 1;
        issues.push({
          rowIndex: i + 1,
          type: 'VALIDATION_ERROR',
          message: rowParsed.error.issues.map((iss) => iss.message).join('; '),
        });
        continue;
      }

      try {
        await this.registerStudent(principal, tenant, rowParsed.data, requestId);
        createdCount += 1;
      } catch (err) {
        if (err instanceof ConflictException) {
          duplicateCount += 1;
          issues.push({
            rowIndex: i + 1,
            type: 'DUPLICATE_DETECTED',
            message: err.message,
          });
        } else {
          errorCount += 1;
          issues.push({
            rowIndex: i + 1,
            type: 'VALIDATION_ERROR',
            message: err instanceof Error ? err.message : 'Unexpected row error',
          });
        }
      }
    }

    const status =
      errorCount > 0 || duplicateCount > 0
        ? BulkImportStatus.COMPLETED_WITH_ERRORS
        : BulkImportStatus.COMPLETED;

    const job = await this.prisma.bulkImportJob.create({
      data: {
        institutionId: tenant.institutionId,
        uploadedBy: principal.userId,
        fileName,
        status,
        totalRows: rows.length,
        createdCount,
        duplicateCount,
        errorCount,
        rowErrors: issues as unknown as object,
        completedAt: new Date(),
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'STUDENT_BULK_IMPORT',
      entityType: 'BulkImportJob',
      entityId: job.id,
      newValue: { totalRows: rows.length, createdCount, duplicateCount, errorCount },
      requestId,
    });

    return job;
  }

  async verifyEnrolmentProfile(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    enrolmentId: string,
    rawInput: VerifyStudentProfileInput,
    requestId?: string,
  ) {
    const parsed = verifyStudentProfileSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { decision, reason } = parsed.data;

    if (
      (decision === 'RETURNED_FOR_CORRECTION' || decision === 'REJECTED') &&
      (!reason || reason.trim().length < 5)
    ) {
      throw new BadRequestException('A reason is required when returning or rejecting a profile');
    }

    const enrolment = await this.prisma.studentEnrolment.findUnique({
      where: { id: enrolmentId },
      include: { student: true },
    });

    if (!enrolment) {
      throw new NotFoundException('Student enrolment record not found');
    }

    // Strict tenant isolation: never allow verifying another institution's enrolment
    if (enrolment.institutionId !== tenant.institutionId) {
      throw new ForbiddenException('Enrolment does not belong to the active institution');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const nextEnrolment = await tx.studentEnrolment.update({
        where: { id: enrolmentId },
        data: {
          verificationStatus: decision as VerificationStatus,
          verificationReason: reason ?? null,
        },
      });

      if (decision === 'VERIFIED' && enrolment.student.status === StudentStatus.APPLICANT) {
        await tx.student.update({
          where: { id: enrolment.studentId },
          data: { status: StudentStatus.ACTIVE },
        });
      }

      return nextEnrolment;
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'STUDENT_PROFILE_VERIFICATION',
      entityType: 'StudentEnrolment',
      entityId: enrolmentId,
      previousValue: { verificationStatus: enrolment.verificationStatus },
      newValue: { verificationStatus: decision },
      reason,
      requestId,
    });

    return updated;
  }

  async mergeDuplicateStudents(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: MergeStudentIdentityInput,
    requestId?: string,
  ) {
    const parsed = mergeStudentIdentitySchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }
    const { sourceStudentId, targetStudentId, reason } = parsed.data;

    if (sourceStudentId === targetStudentId) {
      throw new BadRequestException('Source and target student IDs must be different');
    }

    return this.prisma.$transaction(async (tx) => {
      // Lock in stable order to serialize competing merges and prevent deadlocks.
      const lockIds = [sourceStudentId, targetStudentId].sort();
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM "Student" WHERE id IN (${lockIds[0]}, ${lockIds[1]})
        ORDER BY id FOR UPDATE
      `;
      if (locked.length !== 2) {
        throw new ForbiddenException(
          'Both student records must belong to the active institution for identity merge',
        );
      }

      const [source, target] = await Promise.all([
        tx.student.findUnique({ where: { id: sourceStudentId } }),
        tx.student.findUnique({ where: { id: targetStudentId } }),
      ]);

      if (!source || !target) {
        throw new ForbiddenException(
          'Both student records must belong to the active institution for identity merge',
        );
      }
      if (source.mergedIntoStudentId === targetStudentId) {
        const [sourceHistory, targetEnrolment] = await Promise.all([
          tx.studentEnrolment.findFirst({
            where: { studentId: sourceStudentId, institutionId: tenant.institutionId },
          }),
          tx.studentEnrolment.findFirst({
            where: { studentId: targetStudentId, institutionId: tenant.institutionId },
          }),
        ]);
        if (sourceHistory || !targetEnrolment) {
          throw new ForbiddenException(
            'Both student records must belong to the active institution for identity merge',
          );
        }
        return source;
      }
      if (source.mergedIntoStudentId) {
        throw new ConflictException('Source student has already been merged into another record');
      }
      if (target.mergedIntoStudentId) {
        throw new ConflictException('Target student is already merged into another record');
      }

      const [sourceEnrolment, targetEnrolment] = await Promise.all([
        tx.studentEnrolment.findFirst({
          where: { studentId: sourceStudentId, institutionId: tenant.institutionId },
        }),
        tx.studentEnrolment.findFirst({
          where: { studentId: targetStudentId, institutionId: tenant.institutionId },
        }),
      ]);
      if (!sourceEnrolment || !targetEnrolment) {
        throw new ForbiddenException(
          'Both student records must belong to the active institution for identity merge',
        );
      }

      const [sourceIdentifiers, targetIdentifiers, sourceEnrolments] = await Promise.all([
        tx.studentIdentifier.findMany({ where: { studentId: sourceStudentId } }),
        tx.studentIdentifier.findMany({ where: { studentId: targetStudentId } }),
        tx.studentEnrolment.findMany({
          where: { studentId: sourceStudentId },
          select: { id: true },
        }),
      ]);
      const targetKeys = new Set(
        targetIdentifiers.map((item) =>
          JSON.stringify([item.type, item.value, item.issuingInstitutionId]),
        ),
      );
      const conflict = sourceIdentifiers.find((item) =>
        targetKeys.has(JSON.stringify([item.type, item.value, item.issuingInstitutionId])),
      );
      if (conflict) {
        throw new ConflictException(
          `Cannot merge: target already has identifier ${conflict.type} (${conflict.value})`,
        );
      }

      await tx.studentIdentifier.updateMany({
        where: { studentId: sourceStudentId },
        data: { studentId: targetStudentId },
      });
      await tx.studentEnrolment.updateMany({
        where: { studentId: sourceStudentId },
        data: { studentId: targetStudentId },
      });
      const mergedSource = await tx.student.update({
        where: { id: sourceStudentId },
        data: { mergedIntoStudentId: targetStudentId },
      });

      await this.auditService.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'STUDENT_IDENTITY_MERGED',
        entityType: 'Student',
        entityId: targetStudentId,
        previousValue: { sourceStudentId, sourceNclmsStudentId: source.nclmsStudentId },
        newValue: {
          sourceStudentId,
          targetStudentId,
          movedIdentifierIds: sourceIdentifiers.map((item) => item.id),
          movedEnrolmentIds: sourceEnrolments.map((row) => row.id),
        },
        reason,
        requestId,
      });

      return mergedSource;
    });
  }
}
