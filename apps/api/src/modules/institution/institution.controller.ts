import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type { CreateInstitutionInput } from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import {
  CurrentPrincipal,
  CurrentTenant,
  RequirePermissions,
  TenantSlugParam,
} from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { InstitutionService } from './institution.service';

@Controller('institutions')
export class InstitutionController {
  constructor(private readonly institutionService: InstitutionService) {}

  @Post()
  @UseGuards(AuthGuard, TenantScopeGuard)
  @RequirePermissions(PERMISSIONS.PLATFORM_INSTITUTIONS_MANAGE)
  createInstitution(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @Body() body: CreateInstitutionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.institutionService.createInstitution(principal, body, req.requestId);
  }

  @Get(':slug/context')
  @UseGuards(AuthGuard, TenantScopeGuard)
  @TenantSlugParam('slug')
  @RequirePermissions(PERMISSIONS.INSTITUTION_READ)
  getInstitutionContext(
    @Param('slug') _slug: string,
    @CurrentTenant() tenant: ResolvedTenantContext,
  ) {
    return tenant;
  }
}
