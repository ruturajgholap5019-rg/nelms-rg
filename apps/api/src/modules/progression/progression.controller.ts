import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  CreateDocumentTemplateInput,
  CreateGrievanceInput,
  CreateProgressionRuleInput,
  CreateTransferRequestInput,
  DecideProgressionInput,
  DecideTransferInput,
  IssueDocumentInput,
  RevokeDocumentInput,
  UpdateGrievanceInput,
} from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { ProgressionService } from './progression.service';

@Controller('institutions/:slug/progression')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class ProgressionController {
  constructor(private readonly service: ProgressionService) {}

  @Post('rules')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  createRule(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateProgressionRuleInput, @Req() req: Request & { requestId?: string }) {
    return this.service.createRule(principal, tenant, body, req.requestId);
  }

  @Post('decisions')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  decide(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: DecideProgressionInput, @Req() req: Request & { requestId?: string }) {
    return this.service.decideProgression(principal, tenant, body, req.requestId);
  }

  @Post('transfers')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  submitTransfer(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateTransferRequestInput, @Req() req: Request & { requestId?: string }) {
    return this.service.submitTransfer(principal, tenant, body, req.requestId);
  }

  @Post('transfers/:requestId/decision')
  @RequirePermissions(PERMISSIONS.TRANSFER_APPROVE)
  decideTransfer(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('requestId') requestId: string, @Body() body: DecideTransferInput, @Req() req: Request & { requestId?: string }) {
    return this.service.decideTransfer(principal, tenant, requestId, body, req.requestId);
  }

  @Get('transfers')
  @RequirePermissions(PERMISSIONS.TRANSFER_APPROVE)
  listTransfers(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.listTransfers(tenant);
  }

  @Post('grievances')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  submitGrievance(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateGrievanceInput, @Req() req: Request & { requestId?: string }) {
    return this.service.submitGrievance(principal, tenant, body, req.requestId);
  }

  @Get('grievances/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownGrievances(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.ownGrievances(principal, tenant);
  }

  @Patch('grievances/:grievanceId')
  @RequirePermissions(PERMISSIONS.STUDENT_WRITE)
  updateGrievance(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('grievanceId') grievanceId: string, @Body() body: UpdateGrievanceInput, @Req() req: Request & { requestId?: string }) {
    return this.service.updateGrievance(principal, tenant, grievanceId, body, req.requestId);
  }

  @Post('documents/templates')
  @RequirePermissions(PERMISSIONS.CERTIFICATE_ISSUE)
  createTemplate(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateDocumentTemplateInput, @Req() req: Request & { requestId?: string }) {
    return this.service.createTemplate(principal, tenant, body, req.requestId);
  }

  @Post('documents/issue')
  @RequirePermissions(PERMISSIONS.CERTIFICATE_ISSUE)
  issueDocument(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: IssueDocumentInput, @Req() req: Request & { requestId?: string }) {
    return this.service.issueDocument(principal, tenant, body, req.requestId);
  }

  @Post('documents/:documentId/revoke')
  @RequirePermissions(PERMISSIONS.CERTIFICATE_ISSUE)
  revokeDocument(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('documentId') documentId: string, @Body() body: RevokeDocumentInput, @Req() req: Request & { requestId?: string }) {
    return this.service.revokeDocument(principal, tenant, documentId, body, req.requestId);
  }

  @Get('documents/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownDocuments(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.ownDocuments(principal, tenant);
  }

  @Get('documents/verify/:hash')
  verifyDocument(@CurrentTenant() tenant: ResolvedTenantContext, @Param('hash') hash: string) {
    return this.service.verifyDocument(tenant, hash);
  }
}
