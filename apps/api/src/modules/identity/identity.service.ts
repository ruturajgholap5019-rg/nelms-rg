import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { MembershipStatus, SystemRoleCode, UserStatus } from '@nclms/types';
import { createCustomRoleSchema, type CreateCustomRoleInput } from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class IdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async resolvePrincipal(authProviderId: string): Promise<AuthenticatedPrincipal> {
    const user = await this.prisma.user.findUnique({
      where: { authProviderId },
      include: {
        memberships: {
          where: { status: MembershipStatus.ACTIVE },
          include: {
            institution: true,
            role: true,
          },
        },
      },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User account is inactive or not registered');
    }

    const now = new Date();
    const activeMemberships = user.memberships.filter(
      (m) => m.institution.isActive && (!m.effectiveTo || m.effectiveTo > now),
    );

    return {
      userId: user.id,
      authProviderId: user.authProviderId,
      email: user.email,
      fullName: user.fullName,
      mfaEnabled: user.mfaEnabled,
      memberships: activeMemberships.map((m) => ({
        id: m.id,
        institutionId: m.institutionId,
        institutionSlug: m.institution.slug,
        institutionName: m.institution.name,
        roleCode: m.role.code,
        portalScope: m.role.portalScope,
        permissions: m.role.permissions,
      })),
    };
  }

  async authorizeTenantAccess(
    principal: AuthenticatedPrincipal,
    targetSlug: string,
    requiredPermissions: readonly string[],
    requestId?: string,
  ): Promise<ResolvedTenantContext> {
    const institution = await this.prisma.institution.findUnique({
      where: { slug: targetSlug },
    });

    if (!institution || !institution.isActive) {
      throw new NotFoundException('Institution context not found or inactive');
    }

    // 1. Direct active membership in target institution
    const directMatch = principal.memberships.find(
      (m) =>
        m.institutionId === institution.id &&
        (m.portalScope === 'STUDENT' && requiredPermissions.length === 1 && requiredPermissions[0] === 'institution:read' || requiredPermissions.every((perm) => m.permissions.includes(perm))),
    );

    if (directMatch) {
      return {
        institutionId: institution.id,
        institutionSlug: institution.slug,
        institutionName: institution.name,
        institutionType: institution.type,
        portalScope: directMatch.portalScope,
        roleCode: directMatch.roleCode,
        permissions: directMatch.permissions,
      };
    }

    // 2. University / Academic Authority governance relationship over target college
    const now = new Date();
    const universityMemberships = principal.memberships.filter(
      (m) =>
        m.portalScope === 'UNIVERSITY' &&
        requiredPermissions.every((perm) => m.permissions.includes(perm)),
    );

    if (universityMemberships.length > 0) {
      const parentIds = universityMemberships.map((m) => m.institutionId);
      const relationship = await this.prisma.institutionRelationship.findFirst({
        where: {
          parentInstitutionId: { in: parentIds },
          childInstitutionId: institution.id,
          isActive: true,
          effectiveFrom: { lte: now },
          OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
        },
      });

      if (relationship) {
        const governingMembership = universityMemberships.find(
          (m) => m.institutionId === relationship.parentInstitutionId,
        )!;
        return {
          institutionId: institution.id,
          institutionSlug: institution.slug,
          institutionName: institution.name,
          institutionType: institution.type,
          portalScope: governingMembership.portalScope,
          roleCode: governingMembership.roleCode,
          permissions: governingMembership.permissions,
        };
      }
    }

    // 3. Exceptional time-boxed SupportAccessGrant for Platform Support Admin
    const isSupportAdmin = principal.memberships.some(
      (m) => m.roleCode === SystemRoleCode.PLATFORM_SUPPORT_ADMIN,
    );

    if (isSupportAdmin) {
      const activeGrant = await this.prisma.supportAccessGrant.findFirst({
        where: {
          supportUserId: principal.userId,
          institutionId: institution.id,
          revokedAt: null,
          expiresAt: { gt: now },
        },
      });

      if (activeGrant) {
        await this.auditService.record({
          actorUserId: principal.userId,
          actorRole: SystemRoleCode.PLATFORM_SUPPORT_ADMIN,
          institutionId: institution.id,
          action: 'SUPPORT_ACCESS_USED',
          entityType: 'SupportAccessGrant',
          entityId: activeGrant.id,
          reason: activeGrant.reason,
          requestId,
        });

        return {
          institutionId: institution.id,
          institutionSlug: institution.slug,
          institutionName: institution.name,
          institutionType: institution.type,
          portalScope: 'PLATFORM',
          roleCode: SystemRoleCode.PLATFORM_SUPPORT_ADMIN,
          permissions: requiredPermissions,
          viaSupportGrant: true,
        };
      }
    }

    throw new ForbiddenException(
      'You do not have permission to access this institution or action',
    );
  }

  async createCustomRole(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    rawInput: CreateCustomRoleInput,
    requestId?: string,
  ) {
    const parsed = createCustomRoleSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.flatten());
    }

    const input = parsed.data;

    // Prevent privilege escalation: creator cannot grant permissions or scope above their own
    if (input.portalScope !== tenant.portalScope) {
      throw new ForbiddenException('Cannot create a role outside your current portal scope');
    }

    const unauthorizedPerms = input.permissions.filter(
      (perm) => !tenant.permissions.includes(perm),
    );
    if (unauthorizedPerms.length > 0) {
      throw new ForbiddenException(
        `Cannot assign permissions you do not hold: ${unauthorizedPerms.join(', ')}`,
      );
    }

    const role = await this.prisma.role.create({
      data: {
        institutionId: tenant.institutionId,
        code: input.code,
        name: input.name,
        portalScope: input.portalScope,
        isSystem: false,
        permissions: input.permissions,
      },
    });

    await this.auditService.record({
      actorUserId: principal.userId,
      actorRole: tenant.roleCode,
      institutionId: tenant.institutionId,
      action: 'CUSTOM_ROLE_CREATED',
      entityType: 'Role',
      entityId: role.id,
      newValue: { code: role.code, permissions: role.permissions },
      requestId,
    });

    return role;
  }
}
