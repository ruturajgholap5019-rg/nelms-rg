import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  ActivityBankQuery,
  ActivityOutcomeMappingInput,
  ActivityReasonInput,
  CreateActivityBankItemInput,
  CreateActivityBankVersionInput,
  ReviewActivityBankVersionInput,
  UpdateActivityBankVersionInput,
} from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { ActivityService } from './activity.service';

@Controller('institutions/:slug/activities')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ACTIVITY_READ)
  list(@CurrentTenant() tenant: ResolvedTenantContext, @Query() query: Partial<ActivityBankQuery>) {
    return this.activityService.listActivities(tenant, query);
  }

  @Get(':activityId')
  @RequirePermissions(PERMISSIONS.ACTIVITY_READ)
  get(@CurrentTenant() tenant: ResolvedTenantContext, @Param('activityId') activityId: string) {
    return this.activityService.getActivity(tenant, activityId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  create(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateActivityBankItemInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.createActivity(principal, tenant, body, req.requestId);
  }

  @Post(':activityId/versions')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  createVersion(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Body() body: CreateActivityBankVersionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.createVersion(principal, tenant, activityId, body, req.requestId);
  }

  @Patch(':activityId/versions/:versionId')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  updateDraft(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Body() body: UpdateActivityBankVersionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.updateDraftVersion(principal, tenant, activityId, versionId, body, req.requestId);
  }

  @Post(':activityId/versions/:versionId/submit')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  submit(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.submitVersion(principal, tenant, activityId, versionId, req.requestId);
  }

  @Post(':activityId/versions/:versionId/review')
  @RequirePermissions(PERMISSIONS.ACTIVITY_APPROVE)
  review(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Body() body: ReviewActivityBankVersionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.reviewVersion(principal, tenant, activityId, versionId, body, req.requestId);
  }

  @Post(':activityId/versions/:versionId/activate')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  activate(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.activateVersion(principal, tenant, activityId, versionId, req.requestId);
  }

  @Post(':activityId/versions/:versionId/suspend')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  suspend(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Body() body: ActivityReasonInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.suspendVersion(principal, tenant, activityId, versionId, body.reason, req.requestId);
  }

  @Post(':activityId/versions/:versionId/archive')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  archive(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Body() body: ActivityReasonInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.archiveVersion(principal, tenant, activityId, versionId, body.reason, req.requestId);
  }

  @Post(':activityId/versions/:versionId/outcomes')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  addOutcome(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Body() body: ActivityOutcomeMappingInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.addOutcomeMapping(principal, tenant, activityId, versionId, body, req.requestId);
  }

  @Delete(':activityId/versions/:versionId/outcomes/:mappingId')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  removeOutcome(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('activityId') activityId: string,
    @Param('versionId') versionId: string,
    @Param('mappingId') mappingId: string,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.activityService.removeOutcomeMapping(principal, tenant, activityId, versionId, mappingId, req.requestId);
  }
}
