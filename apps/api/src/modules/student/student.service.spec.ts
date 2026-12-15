import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  BulkImportStatus,
  InstitutionType,
  PERMISSIONS,
  PortalScope,
  StudentIdentifierType,
  StudentStatus,
  SystemRoleCode,
  VerificationStatus,
} from '@nclms/types';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { StudentService } from './student.service';

describe('StudentService', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'user-col-admin',
    authProviderId: 'auth-col-admin',
    email: 'admin@college-a.edu',
    fullName: 'College A Admin',
    mfaEnabled: true,
    memberships: [],
  };

  const tenantA: ResolvedTenantContext = {
    institutionId: 'inst-col-a',
    institutionSlug: 'college-a',
    institutionName: 'College A',
    institutionType: InstitutionType.AFFILIATED_COLLEGE,
    portalScope: PortalScope.COLLEGE,
    roleCode: SystemRoleCode.COLLEGE_ADMIN,
    permissions: [PERMISSIONS.STUDENT_READ, PERMISSIONS.STUDENT_WRITE],
  };

  let prismaMock: {
    student: { findFirst: jest.Mock; findUnique: jest.Mock; create: jest.Mock; update: jest.Mock };
    studentIdentifier: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      createMany: jest.Mock;
      updateMany: jest.Mock;
    };
    studentEnrolment: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    bulkImportJob: { create: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let auditMock: { record: jest.Mock };
  let service: StudentService;

  beforeEach(() => {
    prismaMock = {
      student: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }) => Promise.resolve({ id: 'stu-1', ...data })),
        update: jest.fn(({ where, data }) => Promise.resolve({ id: where.id, ...data })),
      },
      studentIdentifier: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      studentEnrolment: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(({ data }) => Promise.resolve({ id: 'enr-1', ...data })),
        update: jest.fn(({ where, data }) => Promise.resolve({ id: where.id, ...data })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      bulkImportJob: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'job-1', ...data })),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    service = new StudentService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('generates a permanent NCLMS Student ID and creates student + optional identifiers + enrolment', async () => {
    const res = await service.registerStudent(
      principal,
      tenantA,
      {
        fullName: 'Aarav Kulkarni',
        email: 'aarav@student.edu',
        admissionYear: 2026,
        academicYear: '2026-27',
        yearOfStudy: 1,
        semester: 1,
        identifiers: [{ type: StudentIdentifierType.UNIVERSITY_PRN, value: 'PRN2026001' }],
      },
      'req-1',
    );

    expect(res.student.nclmsStudentId).toMatch(/^NCLMS-STU-2026-[A-F0-9]{8}$/);
    expect(res.enrolment.institutionId).toBe(tenantA.institutionId);
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'STUDENT_REGISTERED',
        institutionId: tenantA.institutionId,
      }),
    );
  });

  it('rejects duplicate student registration without overwriting existing record', async () => {
    prismaMock.student.findFirst.mockResolvedValueOnce({ id: 'existing-stu' });

    await expect(
      service.registerStudent(principal, tenantA, {
        fullName: 'Aarav Kulkarni',
        email: 'aarav@student.edu',
        admissionYear: 2026,
        academicYear: '2026-27',
        yearOfStudy: 1,
        semester: 1,
        identifiers: [],
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('processes bulk import and reports invalid + duplicate rows separately', async () => {
    // Row 1 succeeds, Row 2 fails validation, Row 3 hits duplicate email
    prismaMock.student.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'dup-stu' });

    const job = await service.bulkImportStudents(principal, tenantA, {
      fileName: 'students-2026.csv',
      rows: [
        {
          fullName: 'Valid Student',
          email: 'valid@student.edu',
          admissionYear: 2026,
          academicYear: '2026-27',
        },
        {
          fullName: 'X', // too short
          admissionYear: 2026,
          academicYear: 'bad-year',
        },
        {
          fullName: 'Duplicate Student',
          email: 'valid@student.edu',
          admissionYear: 2026,
          academicYear: '2026-27',
        },
      ],
    });

    expect(job.totalRows).toBe(3);
    expect(job.createdCount).toBe(1);
    expect(job.errorCount).toBe(1);
    expect(job.duplicateCount).toBe(1);
    expect(job.status).toBe(BulkImportStatus.COMPLETED_WITH_ERRORS);
  });

  it('blocks verifying an enrolment that belongs to another institution (cross-tenant IDOR)', async () => {
    prismaMock.studentEnrolment.findUnique.mockResolvedValueOnce({
      id: 'enr-other',
      institutionId: 'inst-col-b',
      verificationStatus: VerificationStatus.PENDING_STAFF_VERIFICATION,
      student: { id: 'stu-b', status: StudentStatus.APPLICANT },
    });

    await expect(
      service.verifyEnrolmentProfile(principal, tenantA, 'enr-other', {
        decision: 'VERIFIED',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires a reason when returning or rejecting a student profile', async () => {
    await expect(
      service.verifyEnrolmentProfile(principal, tenantA, 'enr-1', {
        decision: 'RETURNED_FOR_CORRECTION',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks merging students across different institutions', async () => {
    prismaMock.studentEnrolment.findFirst
      .mockResolvedValueOnce({ id: 'enr-1' }) // source in tenantA
      .mockResolvedValueOnce(null); // target NOT in tenantA

    await expect(
      service.mergeDuplicateStudents(principal, tenantA, {
        sourceStudentId: '11111111-1111-4111-8111-111111111111',
        targetStudentId: '22222222-2222-4222-8222-222222222222',
        reason: 'Duplicate registration detected during verification',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
