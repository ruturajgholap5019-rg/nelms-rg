import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  CreateCourseCategoryInput,
  CreateCourseOfferingInput,
  CreateCourseProposalInput,
  ReviewCourseVersionInput,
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
import { CourseService } from './course.service';

@Controller('institutions/:slug/courses')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @Post('categories')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  createCategory(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateCourseCategoryInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.courseService.createCategory(principal, tenant, body, req.requestId);
  }

  @Post('proposals')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  proposeCourse(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateCourseProposalInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.courseService.proposeCourseVersion(principal, tenant, body, req.requestId);
  }

  @Post('versions/:versionId/review')
  @RequirePermissions(PERMISSIONS.COURSE_APPROVE)
  reviewCourseVersion(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('versionId') versionId: string,
    @Body() body: ReviewCourseVersionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.courseService.reviewCourseVersion(principal, tenant, versionId, body, req.requestId);
  }

  @Post('offerings')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  createOffering(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateCourseOfferingInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.courseService.createCourseOffering(principal, tenant, body, req.requestId);
  }
}
