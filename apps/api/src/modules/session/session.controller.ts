import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type { CreateLearningSessionInput, LearningSessionQuery, UpdateLearningSessionInput } from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { SessionService } from './session.service';
import { DeliveryService } from './delivery.service';

@Controller('institutions/:slug/sessions')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class SessionController {
  constructor(private readonly sessionService: SessionService, private readonly delivery: DeliveryService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ACTIVITY_READ)
  list(@CurrentTenant() tenant: ResolvedTenantContext, @Query() query: Partial<LearningSessionQuery>) {
    return this.sessionService.list(tenant, query);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  create(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateLearningSessionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.sessionService.create(principal, tenant, body, req.requestId);
  }

  @Patch(':sessionId')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  update(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('sessionId') sessionId: string,
    @Body() body: UpdateLearningSessionInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.sessionService.update(principal, tenant, sessionId, body, req.requestId);
  }

  @Post(':sessionId/attendance/challenge')
  @RequirePermissions(PERMISSIONS.ACTIVITY_WRITE)
  issueChallenge(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('sessionId') sessionId: string, @Body() body: unknown, @Req() req: Request & { requestId?: string }) {
    return this.delivery.issueChallenge(principal, tenant, sessionId, body, req.requestId);
  }

  @Get(':sessionId/attendance')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_READ)
  attendance(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('sessionId') sessionId: string) { return this.delivery.listAttendance(principal, tenant, sessionId); }

  @Get('attendance/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownAttendance(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.ownAttendance(principal, tenant); }

  @Get('sessions/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownSessions(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.selfSessions(principal, tenant); }

  @Post('attendance/check-in')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  checkIn(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: unknown, @Req() req: Request & { requestId?: string }) { return this.delivery.checkIn(principal, tenant, body, req.requestId); }

  @Post('activities')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  submitActivity(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: unknown, @Req() req: Request & { requestId?: string }) { return this.delivery.submitActivity(principal, tenant, body, req.requestId); }

  @Get('activities/catalog')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  activityCatalog(@CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.activeActivityCatalog(tenant); }

  @Get('activities/pending')
  @RequirePermissions(PERMISSIONS.ACTIVITY_REVIEW)
  pendingActivities(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.pendingActivities(principal, tenant); }

  @Get('activities/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownActivities(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.ownActivities(principal, tenant); }

  @Post('activities/:activityId/review')
  @RequirePermissions(PERMISSIONS.ACTIVITY_REVIEW)
  reviewActivity(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('activityId') activityId: string, @Body() body: unknown, @Req() req: Request & { requestId?: string }) { return this.delivery.reviewActivity(principal, tenant, activityId, body, req.requestId); }

  @Get('reports/summary')
  @RequirePermissions(PERMISSIONS.ATTENDANCE_READ)
  reports(@CurrentTenant() tenant: ResolvedTenantContext) { return this.delivery.reports(tenant); }
}
