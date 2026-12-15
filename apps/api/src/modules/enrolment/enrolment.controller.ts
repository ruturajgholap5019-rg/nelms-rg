import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type { AllocateBatchInput, CreateBatchInput, SelectCourseInput } from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import {
  CurrentPrincipal,
  CurrentTenant,
  RequirePermissions,
  TenantSlugParam,
} from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { EnrolmentService } from './enrolment.service';

@Controller('institutions/:slug/enrolments')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class EnrolmentController {
  constructor(private readonly enrolmentService: EnrolmentService) {}

  @Get('students/:studentEnrolmentId/basket')
  @RequirePermissions(PERMISSIONS.COURSE_READ)
  getCourseBasket(
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('studentEnrolmentId') studentEnrolmentId: string,
  ) {
    return this.enrolmentService.getCourseBasket(tenant, studentEnrolmentId);
  }

  @Post('select')
  @RequirePermissions(PERMISSIONS.COURSE_READ)
  selectCourse(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: SelectCourseInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.enrolmentService.selectCourse(principal, tenant, body, req.requestId);
  }

  @Post('batches')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  createBatch(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateBatchInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.enrolmentService.createBatch(principal, tenant, body, req.requestId);
  }

  @Post('allocate-batch')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  allocateBatch(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: AllocateBatchInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.enrolmentService.allocateBatch(principal, tenant, body, req.requestId);
  }
}
