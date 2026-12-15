import { Controller, Get, UseGuards } from '@nestjs/common';
import type { ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { NotificationsService } from './notifications.service';

@Controller('institutions/:slug/notifications')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
@RequirePermissions(PERMISSIONS.REPORT_EXPORT)
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('outbox')
  outboxStatus(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.notifications.listEmailStatus(tenant.institutionId);
  }
}
