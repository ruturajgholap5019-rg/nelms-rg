import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  CreateAssessmentRubricInput,
  CreateEvidenceSubmissionInput,
  CreateJournalEntryInput,
  ModerateAssessmentInput,
  ReviewEvidenceSubmissionInput,
  SubmitAssessmentInput,
} from '@nclms/validation';
import type { Request } from 'express';
import { AuthGuard } from '../identity/auth.guard';
import { CurrentPrincipal, CurrentTenant, RequirePermissions, TenantSlugParam } from '../identity/decorators';
import { TenantScopeGuard } from '../identity/tenant-scope.guard';
import { AssessmentService } from './assessment.service';

@Controller('institutions/:slug/assessment')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class AssessmentController {
  constructor(private readonly service: AssessmentService) {}

  @Post('rubrics')
  @RequirePermissions(PERMISSIONS.COURSE_WRITE)
  createRubric(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateAssessmentRubricInput, @Req() req: Request & { requestId?: string }) {
    return this.service.createRubric(principal, tenant, body, req.requestId);
  }

  @Get('rubrics')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  listRubrics(@CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.listRubrics(tenant);
  }

  @Post('journal')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  createJournal(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateJournalEntryInput, @Req() req: Request & { requestId?: string }) {
    return this.service.createJournalEntry(principal, tenant, body, req.requestId);
  }

  @Get('journal/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownJournal(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.ownJournal(principal, tenant);
  }

  @Post('evidence')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  submitEvidence(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: CreateEvidenceSubmissionInput, @Req() req: Request & { requestId?: string }) {
    return this.service.submitEvidence(principal, tenant, body, req.requestId);
  }

  @Get('evidence/self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  ownEvidence(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.ownEvidence(principal, tenant);
  }

  @Get('evidence/pending')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  pendingEvidence(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.pendingEvidence(principal, tenant);
  }

  @Post('evidence/:evidenceId/review')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  reviewEvidence(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('evidenceId') evidenceId: string, @Body() body: ReviewEvidenceSubmissionInput, @Req() req: Request & { requestId?: string }) {
    return this.service.reviewEvidence(principal, tenant, evidenceId, body, req.requestId);
  }

  @Post('submissions')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  submitAssessment(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: SubmitAssessmentInput, @Req() req: Request & { requestId?: string }) {
    return this.service.submitAssessment(principal, tenant, body, req.requestId);
  }

  @Get('submissions/pending')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  pendingAssessments(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.service.pendingAssessments(principal, tenant);
  }

  @Post('submissions/:submissionId/moderate')
  @RequirePermissions(PERMISSIONS.ASSESSMENT_EVALUATE)
  moderateAssessment(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Param('submissionId') submissionId: string, @Body() body: ModerateAssessmentInput, @Req() req: Request & { requestId?: string }) {
    return this.service.moderateAssessment(principal, tenant, submissionId, body, req.requestId);
  }
}
