import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  CreateAcademicYearInput,
  CreateCurriculumVersionInput,
  CreateProgrammeInput,
} from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import {
  CurrentPrincipal,
  CurrentTenant,
  RequirePermissions,
  TenantSlugParam,
} from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { AcademicService } from './academic.service';

@Controller('institutions/:slug/academics')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class AcademicController {
  constructor(private readonly academicService: AcademicService) {}

  @Post('academic-years')
  @RequirePermissions(PERMISSIONS.INSTITUTION_MANAGE)
  createAcademicYear(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateAcademicYearInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.academicService.createAcademicYear(principal, tenant, body, req.requestId);
  }

  @Post('programmes')
  @RequirePermissions(PERMISSIONS.INSTITUTION_MANAGE)
  createProgramme(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateProgrammeInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.academicService.createProgramme(principal, tenant, body, req.requestId);
  }

  @Post('programmes/:programmeId/curricula')
  @RequirePermissions(PERMISSIONS.INSTITUTION_MANAGE)
  createCurriculum(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('programmeId') programmeId: string,
    @Body() body: Omit<CreateCurriculumVersionInput, 'programmeId'>,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.academicService.createCurriculumVersion(
      principal,
      tenant,
      { ...body, programmeId },
      req.requestId,
    );
  }
}
