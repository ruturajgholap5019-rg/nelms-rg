import { BadRequestException, Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import { createReportExportSchema, type CreateReportExportInput } from '@nclms/validation';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { ReportsService } from './reports.service';

@Controller('institutions/:slug/reports')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
@RequirePermissions(PERMISSIONS.REPORT_EXPORT)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.reports.dashboard(tenant);
  }

  @Post('exports')
  createExport(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: CreateReportExportInput,
  ) {
    const parsed = createReportExportSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    return this.reports.createExport(principal, tenant, parsed.data);
  }

  @Get('exports')
  listExports(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
  ) {
    return this.reports.listExports(principal, tenant);
  }

  @Get('exports/:exportId')
  getExport(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('exportId') exportId: string,
  ) {
    return this.reports.getExport(principal, tenant, exportId);
  }

  @Get('exports/:exportId/download')
  downloadExport(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('exportId') exportId: string,
  ) {
    return this.reports.downloadExport(principal, tenant, exportId);
  }
}
