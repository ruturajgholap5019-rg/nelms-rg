import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  ApplyProgrammeCreditInput,
  CreateCreditRuleInput,
  DecideCreditRecognitionInput,
  PostCreditLedgerInput,
  ReverseCreditInput,
  SubmitCreditRecognitionInput,
} from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { CreditService } from './credit.service';

@Controller('institutions/:slug/credits')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class CreditController {
  constructor(private readonly service: CreditService) {}

  @Post('rules')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  createRule(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateCreditRuleInput, @Req() req: Request & { requestId?: string }) {
    return this.service.createRule(principal, tenant, body, req.requestId);
  }

  @Get('rules')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  listRules(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.listRules(tenant);
  }

  @Post('ledger')
  @RequirePermissions(PERMISSIONS.CREDIT_RECOMMEND)
  postLedger(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: PostCreditLedgerInput, @Req() req: Request & { requestId?: string }) {
    return this.service.postLedger(principal, tenant, body, req.requestId);
  }

  @Post('ledger/:entryId/reverse')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  reverseLedger(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('entryId') entryId: string, @Body() body: ReverseCreditInput, @Req() req: Request & { requestId?: string }) {
    return this.service.reverseLedger(principal, tenant, entryId, body, req.requestId);
  }

  @Post('recognition')
  @RequirePermissions(PERMISSIONS.CREDIT_RECOMMEND)
  submitRecognition(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: SubmitCreditRecognitionInput, @Req() req: Request & { requestId?: string }) {
    return this.service.submitRecognition(principal, tenant, body, req.requestId);
  }

  @Post('recognition/:requestId/decision')
  @RequirePermissions(PERMISSIONS.CREDIT_RECOGNISE)
  decideRecognition(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('requestId') requestId: string, @Body() body: DecideCreditRecognitionInput, @Req() req: Request & { requestId?: string }) {
    return this.service.decideRecognition(principal, tenant, requestId, body, req.requestId);
  }

  @Get('recognition')
  @RequirePermissions(PERMISSIONS.CREDIT_RECOGNISE)
  listRecognition(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.listRecognition(tenant);
  }

  @Post('apply')
  @RequirePermissions(PERMISSIONS.CREDIT_APPROVE)
  applyToProgramme(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: ApplyProgrammeCreditInput, @Req() req: Request & { requestId?: string }) {
    return this.service.applyToProgramme(principal, tenant, body, req.requestId);
  }

  @Get('summary/:studentId')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  summary(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('studentId') studentId: string) {
    return this.service.summary(principal, tenant, studentId);
  }

  @Get('self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownSummary(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.ownSummary(principal, tenant);
  }
}
