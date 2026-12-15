import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { PERMISSIONS } from '@nclms/types';
import type {
  BulkStudentImportInput,
  MergeStudentIdentityInput,
  PaginationQuery,
  RegisterStudentInput,
  VerifyStudentProfileInput,
  StudentIdentityLinkInput,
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
import { StudentService } from './student.service';

@Controller('institutions/:slug/students')
@UseGuards(AuthGuard, TenantScopeGuard)
@TenantSlugParam('slug')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  listStudents(
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Query() query: Partial<PaginationQuery>,
  ) {
    return this.studentService.listInstitutionStudents(tenant, query);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.STUDENT_WRITE)
  registerStudent(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: RegisterStudentInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.studentService.registerStudent(principal, tenant, body, req.requestId);
  }

  @Post('bulk-import')
  @RequirePermissions(PERMISSIONS.STUDENT_WRITE)
  bulkImport(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: BulkStudentImportInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.studentService.bulkImportStudents(principal, tenant, body, req.requestId);
  }

  @Post('enrolments/:enrolmentId/verify')
  @RequirePermissions(PERMISSIONS.STUDENT_WRITE)
  verifyProfile(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Param('enrolmentId') enrolmentId: string,
    @Body() body: VerifyStudentProfileInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.studentService.verifyEnrolmentProfile(
      principal,
      tenant,
      enrolmentId,
      body,
      req.requestId,
    );
  }

  @Post('merge')
  @RequirePermissions(PERMISSIONS.STUDENT_WRITE)
  mergeIdentity(
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
    @CurrentTenant() tenant: ResolvedTenantContext,
    @Body() body: MergeStudentIdentityInput,
    @Req() req: Request & { requestId?: string },
  ) {
    return this.studentService.mergeDuplicateStudents(principal, tenant, body, req.requestId);
  }

  @Post('self/link')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  linkSelf(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext, @Body() body: StudentIdentityLinkInput, @Req() req: Request & { requestId?: string }) {
    return this.studentService.linkAuthenticatedStudent(principal, tenant, body.enrolmentId, req.requestId);
  }

  @Get('self')
  @RequirePermissions(PERMISSIONS.STUDENT_READ)
  getSelf(@CurrentPrincipal() principal: AuthenticatedPrincipal, @CurrentTenant() tenant: ResolvedTenantContext) {
    return this.studentService.getOwnProfile(principal, tenant);
  }
}
