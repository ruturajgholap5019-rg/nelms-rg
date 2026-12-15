import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { institutionSlugSchema } from '@nclms/validation';
import type { Request } from 'express';
import { REQUIRED_PERMISSIONS_KEY, TENANT_SLUG_PARAM_KEY } from './decorators';
import { IdentityService } from './identity.service';

@Injectable()
export class TenantScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly identityService: IdentityService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<
      Request & {
        principal?: AuthenticatedPrincipal;
        tenant?: ResolvedTenantContext;
        requestId?: string;
      }
    >();

    if (!request.principal) {
      throw new UnauthorizedException('Authentication required before tenant resolution');
    }

    const paramName =
      this.reflector.getAllAndOverride<string>(TENANT_SLUG_PARAM_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? 'slug';

    const rawSlug =
      (request.params as Record<string, string | undefined>)[paramName] ??
      request.header('x-institution-slug');

    const parsedSlug = institutionSlugSchema.safeParse(rawSlug);
    if (!parsedSlug.success) {
      throw new BadRequestException('Valid institution slug is required');
    }

    let requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(REQUIRED_PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? [];

    if (
      request.principal.memberships?.some((membership) => membership.portalScope === 'STUDENT') &&
      requiredPermissions.includes('student:read') &&
      (
        request.url.includes('/students/self') ||
        request.url.includes('/sessions/activities/self') ||
        request.url.includes('/sessions/attendance/check-in') ||
        request.url.includes('/sessions/attendance/self') ||
        request.url.includes('/sessions/sessions/self') ||
        /\/sessions\/activities(?:\/catalog|\/self|\?|$)/.test(request.url)
      )
    ) {
      requiredPermissions = ['institution:read'];
    }

    request.tenant = await this.identityService.authorizeTenantAccess(
      request.principal,
      parsedSlug.data,
      requiredPermissions,
      request.requestId,
    );

    return true;
  }
}
