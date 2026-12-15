import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import {
  CourseEnrolmentStatus,
  InstitutionType,
  PERMISSIONS,
  PortalScope,
  SystemRoleCode,
  VerificationStatus,
} from '@nclms/types';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { EnrolmentService } from './enrolment.service';

describe('EnrolmentService — Course Basket, Caps, Waitlist & Batches', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'user-stu',
    authProviderId: 'auth-stu',
    email: 'student@college-a.edu',
    fullName: 'Student',
    mfaEnabled: false,
    memberships: [],
  };

  const tenant: ResolvedTenantContext = {
    institutionId: 'inst-col-a',
    institutionSlug: 'college-a',
    institutionName: 'College A',
    institutionType: InstitutionType.AFFILIATED_COLLEGE,
    portalScope: PortalScope.COLLEGE,
    roleCode: SystemRoleCode.COLLEGE_ADMIN,
    permissions: [PERMISSIONS.COURSE_READ, PERMISSIONS.COURSE_WRITE],
  };

  const enrolmentId = '11111111-1111-4111-8111-111111111111';
  const offeringId = '22222222-2222-4222-8222-222222222222';
  const batchId = '33333333-3333-4333-8333-333333333333';

  let prismaMock: {
    studentEnrolment: { findUnique: jest.Mock };
    courseOffering: { findMany: jest.Mock; findUnique: jest.Mock };
    courseEnrolment: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
    batch: { create: jest.Mock; findUnique: jest.Mock };
  };
  let auditMock: { record: jest.Mock };
  let service: EnrolmentService;

  const baseStudentEnrolment = {
    id: enrolmentId,
    institutionId: 'inst-col-a',
    semester: 1,
    verificationStatus: VerificationStatus.VERIFIED,
    curriculumVersion: {
      semesterMaxCredits: 22,
      categoryRequirements: [{ categoryId: 'cat-sec', maxCredits: 6 }],
    },
    courseEnrolments: [
      {
        courseOfferingId: 'off-existing',
        courseOffering: {
          scheduleSlot: 'MON-10:00',
          courseVersion: {
            approvedCredits: 18,
            courseMaster: { categoryId: 'cat-major' },
          },
        },
      },
    ],
  };

  const baseOffering = {
    id: offeringId,
    offeringInstitutionId: 'inst-col-a',
    semester: 1,
    capacity: 30,
    requiresApproval: false,
    scheduleSlot: 'TUE-10:00',
    isPublished: true,
    courseVersion: {
      title: 'Skill Enhancement Course',
      approvedCredits: 4,
      courseMaster: { code: 'SEC101', categoryId: 'cat-sec' },
    },
    _count: { courseEnrolments: 10 },
  };

  beforeEach(() => {
    prismaMock = {
      studentEnrolment: { findUnique: jest.fn().mockResolvedValue(baseStudentEnrolment) },
      courseOffering: {
        findMany: jest.fn().mockResolvedValue([baseOffering]),
        findUnique: jest.fn().mockResolvedValue(baseOffering),
      },
      courseEnrolment: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'ce-1', ...data })),
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(({ where, data }) => Promise.resolve({ id: where.id, ...data })),
      },
      batch: {
        create: jest.fn(({ data }) => Promise.resolve({ id: batchId, ...data })),
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    service = new EnrolmentService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('enrols eligible student when within credit caps, no slot conflict, and seats available', async () => {
    const created = await service.selectCourse(principal, tenant, {
      studentEnrolmentId: enrolmentId,
      courseOfferingId: offeringId,
    });
    expect(created.status).toBe(CourseEnrolmentStatus.ENROLLED);
  });

  it('places eligible student on WAITLISTED when offering capacity is full', async () => {
    prismaMock.courseOffering.findUnique.mockResolvedValueOnce({
      ...baseOffering,
      capacity: 10,
      _count: { courseEnrolments: 10 },
    });

    const created = await service.selectCourse(principal, tenant, {
      studentEnrolmentId: enrolmentId,
      courseOfferingId: offeringId,
    });
    expect(created.status).toBe(CourseEnrolmentStatus.WAITLISTED);
  });

  it('blocks selection when semester credit cap is exceeded', async () => {
    prismaMock.courseOffering.findUnique.mockResolvedValueOnce({
      ...baseOffering,
      courseVersion: {
        ...baseOffering.courseVersion,
        approvedCredits: 6, // 18 + 6 = 24 > 22
      },
    });

    await expect(
      service.selectCourse(principal, tenant, {
        studentEnrolmentId: enrolmentId,
        courseOfferingId: offeringId,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks selection on timetable slot conflict', async () => {
    prismaMock.courseOffering.findUnique.mockResolvedValueOnce({
      ...baseOffering,
      scheduleSlot: 'MON-10:00',
    });

    await expect(
      service.selectCourse(principal, tenant, {
        studentEnrolmentId: enrolmentId,
        courseOfferingId: offeringId,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('reports explicit reasons in Course Basket for unverified profile', async () => {
    prismaMock.studentEnrolment.findUnique.mockResolvedValueOnce({
      ...baseStudentEnrolment,
      verificationStatus: VerificationStatus.PENDING_STAFF_VERIFICATION,
    });

    const basket = await service.getCourseBasket(tenant, enrolmentId);
    expect(basket[0]?.eligible).toBe(false);
    expect(basket[0]?.reasons).toContain('PROFILE_NOT_VERIFIED');
  });

  it('blocks allocating a full batch or cross-tenant batch', async () => {
    prismaMock.courseEnrolment.findUnique.mockResolvedValueOnce({
      id: 'ce-1',
      courseOfferingId: offeringId,
      batchId: null,
      studentEnrolment: { institutionId: 'inst-col-a' },
    });
    prismaMock.batch.findUnique.mockResolvedValueOnce({
      id: batchId,
      courseOfferingId: offeringId,
      capacity: 20,
      courseOffering: { offeringInstitutionId: 'inst-col-a' },
      _count: { courseEnrolments: 20 },
    });

    await expect(
      service.allocateBatch(principal, tenant, {
        courseEnrolmentId: '11111111-1111-4111-8111-111111111111',
        batchId,
      }),
    ).rejects.toThrow(ConflictException);

    // Cross-tenant batch blocked
    prismaMock.courseEnrolment.findUnique.mockResolvedValueOnce({
      id: 'ce-1',
      courseOfferingId: offeringId,
      batchId: null,
      studentEnrolment: { institutionId: 'inst-col-b' },
    });
    prismaMock.batch.findUnique.mockResolvedValueOnce({
      id: batchId,
      courseOfferingId: offeringId,
      capacity: 20,
      courseOffering: { offeringInstitutionId: 'inst-col-a' },
      _count: { courseEnrolments: 5 },
    });

    await expect(
      service.allocateBatch(principal, tenant, {
        courseEnrolmentId: '11111111-1111-4111-8111-111111111111',
        batchId,
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
