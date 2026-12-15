import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import type { Permission } from '@nclms/types';
import type { Request } from 'express';

export const REQUIRED_PERMISSIONS_KEY = 'nclms:required_permissions';
export const TENANT_SLUG_PARAM_KEY = 'nclms:tenant_slug_param';

export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

export const TenantSlugParam = (paramName: string) =>
  SetMetadata(TENANT_SLUG_PARAM_KEY, paramName);

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedPrincipal => {
    const req = ctx.switchToHttp().getRequest<Request & { principal: AuthenticatedPrincipal }>();
    return req.principal;
  },
);

export const CurrentTenant = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ResolvedTenantContext => {
    const req = ctx.switchToHttp().getRequest<Request & { tenant: ResolvedTenantContext }>();
    return req.tenant;
  },
);
