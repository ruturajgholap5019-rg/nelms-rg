import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '@nclms/contracts';
import { InstitutionType, PERMISSIONS, PortalScope, SystemRoleCode } from '@nclms/types';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { IdentityService } from './identity.service';

describe('IdentityService — Multi-Tenant Isolation & Privilege Escalation', () => {
  const collegeA = {
    id: 'inst-col-a',
    code: 'COL_A',
    slug: 'college-a',
    name: 'College A',
    type: InstitutionType.AFFILIATED_COLLEGE,
    isActive: true,
  };

  const collegeB = {
    id: 'inst-col-b',
    code: 'COL_B',
    slug: 'college-b',
    name: 'College B',
    type: InstitutionType.AFFILIATED_COLLEGE,
    isActive: true,
  };

  const providerX = {
    id: 'inst-prov-x',
    code: 'PROV_X',
    slug: 'provider-x',
    name: 'Provider X',
    type: InstitutionType.EXTERNAL_PROVIDER,
    isActive: true,
  };

  let prismaMock: {
    institution: { findUnique: jest.Mock };
    institutionRelationship: { findFirst: jest.Mock };
    supportAccessGrant: { findFirst: jest.Mock };
    role: { create: jest.Mock };
  };
  let auditMock: { record: jest.Mock };
  let service: IdentityService;

  beforeEach(() => {
    prismaMock = {
      institution: {
        findUnique: jest.fn(({ where }: { where: { slug: string } }) => {
          if (where.slug === 'college-a') return Promise.resolve(collegeA);
          if (where.slug === 'college-b') return Promise.resolve(collegeB);
          if (where.slug === 'provider-x') return Promise.resolve(providerX);
          return Promise.resolve(null);
        }),
      },
      institutionRelationship: { findFirst: jest.fn().mockResolvedValue(null) },
      supportAccessGrant: { findFirst: jest.fn().mockResolvedValue(null) },
      role: {
        create: jest.fn(({ data }) => Promise.resolve({ id: 'role-new', ...data })),
      },
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    service = new IdentityService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  const collegeAAdmin: AuthenticatedPrincipal = {
    userId: 'user-col-a',
    authProviderId: 'auth-col-a',
    email: 'admin@college-a.edu',
    fullName: 'College A Admin',
    mfaEnabled: true,
    memberships: [
      {
        id: 'mem-1',
        institutionId: collegeA.id,
        institutionSlug: collegeA.slug,
        institutionName: collegeA.name,
        roleCode: SystemRoleCode.COLLEGE_ADMIN,
        portalScope: PortalScope.COLLEGE,
        permissions: [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.STUDENT_READ, PERMISSIONS.ROLE_MANAGE],
      },
    ],
  };

  it('allows College A admin to access College A with required permissions', async () => {
    const ctx = await service.authorizeTenantAccess(collegeAAdmin, 'college-a', [
      PERMISSIONS.INSTITUTION_READ,
    ]);
    expect(ctx.institutionId).toBe(collegeA.id);
    expect(ctx.roleCode).toBe(SystemRoleCode.COLLEGE_ADMIN);
  });

  it('blocks College A admin from accessing College B (cross-tenant isolation)', async () => {
    await expect(
      service.authorizeTenantAccess(collegeAAdmin, 'college-b', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks Student in College A from accessing College B student portal context', async () => {
    const studentA: AuthenticatedPrincipal = {
      userId: 'user-stu-a',
      authProviderId: 'auth-stu-a',
      email: 'stu@college-a.edu',
      fullName: 'Student A',
      mfaEnabled: false,
      memberships: [
        {
          id: 'mem-stu',
          institutionId: collegeA.id,
          institutionSlug: collegeA.slug,
          institutionName: collegeA.name,
          roleCode: SystemRoleCode.STUDENT,
          portalScope: PortalScope.STUDENT,
          permissions: [PERMISSIONS.INSTITUTION_READ],
        },
      ],
    };

    await expect(
      service.authorizeTenantAccess(studentA, 'college-b', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks External Provider from accessing College A records', async () => {
    const providerAdmin: AuthenticatedPrincipal = {
      userId: 'user-prov-x',
      authProviderId: 'auth-prov-x',
      email: 'admin@provider-x.org',
      fullName: 'Provider Admin',
      mfaEnabled: true,
      memberships: [
        {
          id: 'mem-prov',
          institutionId: providerX.id,
          institutionSlug: providerX.slug,
          institutionName: providerX.name,
          roleCode: SystemRoleCode.EXTERNAL_PROVIDER_ADMIN,
          portalScope: PortalScope.EXTERNAL_PROVIDER,
          permissions: [PERMISSIONS.INSTITUTION_READ, PERMISSIONS.COURSE_WRITE],
        },
      ],
    };

    await expect(
      service.authorizeTenantAccess(providerAdmin, 'college-a', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows University Admin to access governed affiliated College A, but blocks unaffiliated College B', async () => {
    const univAdmin: AuthenticatedPrincipal = {
      userId: 'user-univ-1',
      authProviderId: 'auth-univ-1',
      email: 'registrar@univ-1.edu',
      fullName: 'Univ Registrar',
      mfaEnabled: true,
      memberships: [
        {
          id: 'mem-univ',
          institutionId: 'inst-univ-1',
          institutionSlug: 'univ-1',
          institutionName: 'University 1',
          roleCode: SystemRoleCode.UNIVERSITY_ADMIN,
          portalScope: PortalScope.UNIVERSITY,
          permissions: [PERMISSIONS.INSTITUTION_READ],
        },
      ],
    };

    prismaMock.institutionRelationship.findFirst.mockResolvedValueOnce({
      id: 'rel-1',
      parentInstitutionId: 'inst-univ-1',
      childInstitutionId: collegeA.id,
    });

    const ctx = await service.authorizeTenantAccess(univAdmin, 'college-a', [
      PERMISSIONS.INSTITUTION_READ,
    ]);
    expect(ctx.institutionId).toBe(collegeA.id);
    expect(ctx.portalScope).toBe(PortalScope.UNIVERSITY);

    // Unaffiliated College B returns null relationship -> Forbidden
    prismaMock.institutionRelationship.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.authorizeTenantAccess(univAdmin, 'college-b', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('blocks Platform Support Admin without SupportAccessGrant and audits when active grant exists', async () => {
    const supportAdmin: AuthenticatedPrincipal = {
      userId: 'user-support',
      authProviderId: 'auth-support',
      email: 'support@nclms.edu',
      fullName: 'Support Admin',
      mfaEnabled: true,
      memberships: [
        {
          id: 'mem-sup',
          institutionId: 'inst-platform',
          institutionSlug: 'platform',
          institutionName: 'Platform',
          roleCode: SystemRoleCode.PLATFORM_SUPPORT_ADMIN,
          portalScope: PortalScope.PLATFORM,
          permissions: [],
        },
      ],
    };

    await expect(
      service.authorizeTenantAccess(supportAdmin, 'college-a', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.supportAccessGrant.findFirst.mockResolvedValueOnce({
      id: 'grant-1',
      supportUserId: supportAdmin.userId,
      institutionId: collegeA.id,
      reason: 'Investigating bulk import error for ticket #1042',
    });

    const ctx = await service.authorizeTenantAccess(
      supportAdmin,
      'college-a',
      [PERMISSIONS.INSTITUTION_READ],
      'req-123',
    );
    expect(ctx.viaSupportGrant).toBe(true);
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'SUPPORT_ACCESS_USED',
        institutionId: collegeA.id,
        requestId: 'req-123',
      }),
    );
  });

  it('rejects unknown or inactive institution slugs', async () => {
    await expect(
      service.authorizeTenantAccess(collegeAAdmin, 'non-existent', [PERMISSIONS.INSTITUTION_READ]),
    ).rejects.toThrow(NotFoundException);
  });

  it('prevents privilege escalation when creating custom roles', async () => {
    const tenantCtx = await service.authorizeTenantAccess(collegeAAdmin, 'college-a', [
      PERMISSIONS.ROLE_MANAGE,
    ]);

    // Attempting to grant CREDIT_APPROVE which the creator does not hold
    await expect(
      service.createCustomRole(collegeAAdmin, tenantCtx, {
        code: 'ESCALATED_ROLE',
        name: 'Escalated Role',
        portalScope: PortalScope.COLLEGE,
        permissions: [PERMISSIONS.CREDIT_APPROVE],
      }),
    ).rejects.toThrow(ForbiddenException);

    // Attempting to create a UNIVERSITY-scoped role from a COLLEGE context
    await expect(
      service.createCustomRole(collegeAAdmin, tenantCtx, {
        code: 'CROSS_SCOPE_ROLE',
        name: 'Cross Scope Role',
        portalScope: PortalScope.UNIVERSITY,
        permissions: [PERMISSIONS.STUDENT_READ],
      }),
    ).rejects.toThrow(ForbiddenException);

    // Valid subset of creator's own permissions succeeds and is audited
    const created = await service.createCustomRole(collegeAAdmin, tenantCtx, {
      code: 'DEPT_VIEWER',
      name: 'Department Viewer',
      portalScope: PortalScope.COLLEGE,
      permissions: [PERMISSIONS.STUDENT_READ],
    });
    expect(created.code).toBe('DEPT_VIEWER');
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CUSTOM_ROLE_CREATED',
        institutionId: collegeA.id,
      }),
    );
  });
});
