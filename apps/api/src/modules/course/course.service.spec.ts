import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  ApprovalStatus,
  DeliveryMode,
  InstitutionType,
  PERMISSIONS,
  PortalScope,
  SystemRoleCode,
} from '@nclms/types';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { CourseService } from './course.service';

describe('CourseService — Versioning, Approvals & Offerings', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'user-acad',
    authProviderId: 'auth-acad',
    email: 'officer@univ-1.edu',
    fullName: 'Academic Officer',
    mfaEnabled: true,
    memberships: [],
  };

  const tenant: ResolvedTenantContext = {
    institutionId: 'inst-univ-1',
    institutionSlug: 'univ-1',
    institutionName: 'University 1',
    institutionType: InstitutionType.UNIVERSITY,
    portalScope: PortalScope.UNIVERSITY,
    roleCode: SystemRoleCode.UNIVERSITY_ADMIN,
    permissions: [PERMISSIONS.COURSE_WRITE, PERMISSIONS.COURSE_APPROVE],
  };

  let prismaMock: {
    courseCategory: { create: jest.Mock };
    courseMaster: { findUnique: jest.Mock; create: jest.Mock };
    courseVersion: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    academicYear: { findUnique: jest.Mock };
    courseOffering: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let auditMock: { record: jest.Mock };
  let service: CourseService;

  beforeEach(() => {
    prismaMock = {
      courseCategory: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'cat-1', ...data })),
      },
      courseMaster: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(({ data }) => Promise.resolve({ id: 'cm-1', versions: [], ...data })),
      },
      courseVersion: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'cv-1', ...data })),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(({ where, data }) => Promise.resolve({ id: where.id, ...data })),
      },
      academicYear: {
        findUnique: jest.fn().mockResolvedValue({
          id: '22222222-2222-4222-8222-222222222222',
          institutionId: 'inst-univ-1',
        }),
      },
      courseOffering: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'off-1', ...data })),
      },
      $transaction: jest.fn(async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    service = new CourseService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('creates version 2 when proposing updates to an existing CourseMaster', async () => {
    prismaMock.courseMaster.findUnique.mockResolvedValueOnce({
      id: 'cm-1',
      code: 'ENT101',
      versions: [{ versionNumber: 1 }],
    });

    const res = await service.proposeCourseVersion(principal, tenant, {
      categoryId: '11111111-1111-4111-8111-111111111111',
      code: 'ENT101',
      title: 'Entrepreneurship Fundamentals v2',
      proposedCredits: 4,
      theoryHours: 30,
      practicalHours: 30,
      experientialHours: 0,
      deliveryMode: DeliveryMode.HYBRID,
      learningOutcomes: [{ code: 'LO1', description: 'Conduct market survey' }],
    });

    expect(res.version.versionNumber).toBe(2);
    expect(res.version.approvedCredits).toBeNull();
    expect(res.version.approvalStatus).toBe(ApprovalStatus.PENDING);
  });

  it('blocks approving non-zero credits for a non-credit-bearing activity category', async () => {
    prismaMock.courseVersion.findUnique.mockResolvedValueOnce({
      id: 'cv-1',
      approvalStatus: ApprovalStatus.PENDING,
      courseMaster: {
        category: { isCreditBearing: false },
      },
    });

    await expect(
      service.reviewCourseVersion(principal, tenant, 'cv-1', {
        decision: 'APPROVED',
        approvedCredits: 2,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks scheduling a CourseOffering for an unapproved CourseVersion', async () => {
    prismaMock.courseVersion.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      approvalStatus: ApprovalStatus.PENDING,
    });

    await expect(
      service.createCourseOffering(principal, tenant, {
        courseVersionId: '11111111-1111-4111-8111-111111111111',
        academicYearId: '22222222-2222-4222-8222-222222222222',
        semester: 1,
        capacity: 60,
        requiresApproval: false,
        isPublished: true,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks scheduling a CourseOffering using another institution academic year', async () => {
    prismaMock.courseVersion.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      approvalStatus: ApprovalStatus.APPROVED,
    });
    prismaMock.academicYear.findUnique.mockResolvedValueOnce({
      id: '22222222-2222-4222-8222-222222222222',
      institutionId: 'inst-other',
    });

    await expect(
      service.createCourseOffering(principal, tenant, {
        courseVersionId: '11111111-1111-4111-8111-111111111111',
        academicYearId: '22222222-2222-4222-8222-222222222222',
        semester: 1,
        capacity: 60,
        requiresApproval: false,
        isPublished: true,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
