import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { InstitutionType, PERMISSIONS, PortalScope, SystemRoleCode } from '@nclms/types';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { AcademicService } from './academic.service';

describe('AcademicService', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'user-univ',
    authProviderId: 'auth-univ',
    email: 'registrar@univ-1.edu',
    fullName: 'Registrar',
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
    permissions: [PERMISSIONS.INSTITUTION_MANAGE],
  };

  let prismaMock: {
    academicYear: { updateMany: jest.Mock; create: jest.Mock };
    programme: { create: jest.Mock; findUnique: jest.Mock };
    curriculumVersion: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let auditMock: { record: jest.Mock };
  let service: AcademicService;

  beforeEach(() => {
    prismaMock = {
      academicYear: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(({ data }) => Promise.resolve({ id: 'ay-1', ...data })),
      },
      programme: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'prog-1', ...data })),
        findUnique: jest.fn().mockResolvedValue({
          id: 'prog-1',
          institutionId: 'inst-univ-1',
        }),
      },
      curriculumVersion: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'curr-1', ...data })),
      },
      $transaction: jest.fn(async (cb: (tx: typeof prismaMock) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    service = new AcademicService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('rejects academic year when startDate >= endDate', async () => {
    await expect(
      service.createAcademicYear(principal, tenant, {
        code: '2026-27',
        startDate: new Date('2027-05-01'),
        endDate: new Date('2026-06-01'),
        isCurrent: true,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks creating curriculum version for another institution programme', async () => {
    prismaMock.programme.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      institutionId: 'inst-other',
    });

    await expect(
      service.createCurriculumVersion(principal, tenant, {
        programmeId: '11111111-1111-4111-8111-111111111111',
        versionCode: 'NEP-V1',
        effectiveFrom: new Date('2026-06-01'),
        totalRequiredCredits: 120,
        categoryRequirements: [],
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects curriculum when semesterMinCredits > semesterMaxCredits', async () => {
    await expect(
      service.createCurriculumVersion(principal, tenant, {
        programmeId: '11111111-1111-4111-8111-111111111111',
        versionCode: 'NEP-V1',
        effectiveFrom: new Date('2026-06-01'),
        totalRequiredCredits: 120,
        semesterMinCredits: 28,
        semesterMaxCredits: 22,
        categoryRequirements: [],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
