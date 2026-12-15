import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import { ReportExportType, StudentIdentifierType } from '@prisma/client';
import type { CreateReportExportInput, ReportSnapshot } from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async dashboard(tenant: ResolvedTenantContext): Promise<ReportSnapshot> {
    return this.createSnapshot(tenant.institutionId, tenant.institutionName);
  }

  async createExport(
    principal: AuthenticatedPrincipal,
    tenant: ResolvedTenantContext,
    input: CreateReportExportInput,
  ) {
    const reportType =
      input.reportType === 'INSTITUTION_OVERVIEW'
        ? ReportExportType.INSTITUTION_OVERVIEW
        : ReportExportType.ABC_APAAR_DATA_PRESENCE;
    const snapshot = await this.createSnapshot(tenant.institutionId, tenant.institutionName);
    return this.prisma.$transaction(async (tx) => {
      const report = await tx.reportExport.create({
        data: {
          institutionId: tenant.institutionId,
          requestedByUserId: principal.userId,
          reportType,
        },
        select: {
          id: true,
          reportType: true,
          status: true,
          createdAt: true,
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'REPORT_EXPORT_REQUESTED',
          aggregateType: 'ReportExport',
          aggregateId: report.id,
          institutionId: tenant.institutionId,
          payload: { reportExportId: report.id, reportType, snapshot },
        },
      });

      await this.audit.recordInTransaction(tx, {
        actorUserId: principal.userId,
        actorRole: tenant.roleCode,
        institutionId: tenant.institutionId,
        action: 'REPORT_EXPORT_REQUESTED',
        entityType: 'ReportExport',
        entityId: report.id,
        newValue: { reportType },
      });

      return report;
    });
  }

  async listExports(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext) {
    return this.prisma.reportExport.findMany({
      where: {
        institutionId: tenant.institutionId,
        requestedByUserId: principal.userId,
      },
      select: {
        id: true,
        reportType: true,
        status: true,
        lastError: true,
        createdAt: true,
        completedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getExport(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, exportId: string) {
    const report = await this.prisma.reportExport.findFirst({
      where: {
        id: exportId,
        institutionId: tenant.institutionId,
        requestedByUserId: principal.userId,
      },
      select: {
        id: true,
        reportType: true,
        status: true,
        lastError: true,
        createdAt: true,
        completedAt: true,
      },
    });
    if (!report) throw new NotFoundException('Report export not found');
    return report;
  }

  async downloadExport(principal: AuthenticatedPrincipal, tenant: ResolvedTenantContext, exportId: string) {
    const report = await this.prisma.reportExport.findFirst({
      where: {
        id: exportId,
        institutionId: tenant.institutionId,
        requestedByUserId: principal.userId,
      },
      select: { id: true, status: true, outputCsv: true },
    });
    if (!report) throw new NotFoundException('Report export not found');
    if (report.status !== 'COMPLETED' || report.outputCsv === null) {
      throw new ConflictException('Report export is not ready for download');
    }
    return { fileName: `${report.id}.csv`, contentType: 'text/csv; charset=utf-8', content: report.outputCsv };
  }

  async createSnapshot(institutionId: string, institutionName: string): Promise<ReportSnapshot> {
    const activeStudentScope = {
      mergedIntoStudentId: null,
      enrolments: { some: { institutionId, isCurrent: true } },
    };
    const [currentEnrolments, currentStudents, attendanceRecords, activityLogs, creditGroups, apaarStudents, abcStudents] =
      await Promise.all([
        this.prisma.studentEnrolment.count({ where: { institutionId, isCurrent: true } }),
        this.prisma.student.count({ where: activeStudentScope }),
        this.prisma.attendanceRecord.count({
          where: { courseEnrolment: { studentEnrolment: { institutionId } } },
        }),
        this.prisma.studentActivityLog.count({ where: { studentEnrolment: { institutionId } } }),
        this.prisma.creditLedgerEntry.groupBy({
          by: ['status'],
          where: { institutionId },
          _count: { _all: true },
        }),
        this.prisma.studentIdentifier.groupBy({
          by: ['studentId'],
          where: { type: StudentIdentifierType.APAAR_ID, student: activeStudentScope },
        }),
        this.prisma.studentIdentifier.groupBy({
          by: ['studentId'],
          where: { type: StudentIdentifierType.ABC_ACCOUNT_REF, student: activeStudentScope },
        }),
      ]);

    return {
      generatedAt: new Date().toISOString(),
      institutionName,
      overview: {
        currentEnrolments,
        currentStudents,
        attendanceRecords,
        activityLogs,
        creditLedgerByStatus: Object.fromEntries(
          creditGroups.map((group) => [group.status, group._count._all]),
        ),
      },
      abcApaarDataPresence: {
        currentStudents,
        studentsWithApaarId: apaarStudents.length,
        studentsMissingApaarId: Math.max(0, currentStudents - apaarStudents.length),
        studentsWithAbcAccountReference: abcStudents.length,
        studentsMissingAbcAccountReference: Math.max(0, currentStudents - abcStudents.length),
        interpretation: 'Recorded identifiers for current students only; verification state and effective dates are not evaluated. This is not official ABC/APAAR confirmation or compliance.',
      },
    };
  }

}
