import { NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal, ResolvedTenantContext } from '@nclms/contracts';
import type { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  const principal: AuthenticatedPrincipal = {
    userId: 'user-1',
    authProviderId: 'auth-1',
    email: 'staff@example.invalid',
    fullName: 'Report Staff',
    mfaEnabled: false,
    memberships: [],
  };
  const tenant: ResolvedTenantContext = {
    institutionId: 'institution-1',
    institutionSlug: 'college-one',
    institutionName: 'College One',
    institutionType: 'AFFILIATED_COLLEGE',
    portalScope: 'COLLEGE',
    roleCode: 'COLLEGE_ADMIN',
    permissions: ['report:export'],
  };

  function makeService() {
    const tx = {
      reportExport: { create: jest.fn().mockResolvedValue({
        id: 'export-1',
        reportType: 'INSTITUTION_OVERVIEW',
        status: 'PENDING',
        createdAt: new Date('2026-12-15T00:00:00Z'),
      }) },
      outboxEvent: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
      studentEnrolment: { count: jest.fn().mockResolvedValue(4) },
      student: { count: jest.fn().mockResolvedValue(3) },
      attendanceRecord: { count: jest.fn().mockResolvedValue(8) },
      studentActivityLog: { count: jest.fn().mockResolvedValue(2) },
      creditLedgerEntry: { groupBy: jest.fn().mockResolvedValue([{ status: 'POSTED', _count: { _all: 5 } }]) },
      studentIdentifier: { groupBy: jest.fn()
        .mockResolvedValueOnce([{ studentId: 'student-1' }])
        .mockResolvedValueOnce([]) },
      reportExport: { findFirst: jest.fn(), findMany: jest.fn() },
    } as unknown as PrismaService;
    const audit = { recordInTransaction: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    return { service: new ReportsService(prisma, audit), prisma, audit, tx };
  }

  it('builds a tenant-scoped aggregate snapshot without identifiers', async () => {
    const { service, prisma } = makeService();
    const snapshot = await service.dashboard(tenant);

    expect(snapshot.overview).toEqual({
      currentEnrolments: 4,
      currentStudents: 3,
      attendanceRecords: 8,
      activityLogs: 2,
      creditLedgerByStatus: { POSTED: 5 },
    });
    expect(snapshot.abcApaarDataPresence).toMatchObject({
      studentsWithApaarId: 1,
      studentsMissingApaarId: 2,
      studentsWithAbcAccountReference: 0,
      studentsMissingAbcAccountReference: 3,
    });
    expect(JSON.stringify(snapshot)).not.toContain('student-1');
    expect(prisma.attendanceRecord.count).toHaveBeenCalledWith({
      where: { courseEnrolment: { studentEnrolment: { institutionId: tenant.institutionId } } },
    });
    expect(prisma.studentIdentifier.groupBy).toHaveBeenNthCalledWith(1, expect.objectContaining({
      where: expect.objectContaining({
        type: 'APAAR_ID',
        student: expect.objectContaining({
          enrolments: { some: { institutionId: tenant.institutionId, isCurrent: true } },
        }),
      }),
    }));
  });

  it('commits report export, outbox event, and audit record together', async () => {
    const { service, tx, audit } = makeService();
    await service.createExport(principal, tenant, { reportType: 'INSTITUTION_OVERVIEW' });

    expect(tx.reportExport.create).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        institutionId: tenant.institutionId,
        requestedByUserId: principal.userId,
        reportType: 'INSTITUTION_OVERVIEW',
      },
    }));
    expect(tx.outboxEvent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        eventType: 'REPORT_EXPORT_REQUESTED',
        institutionId: tenant.institutionId,
        aggregateId: 'export-1',
        payload: expect.objectContaining({ reportExportId: 'export-1' }),
      }),
    }));
    expect(audit.recordInTransaction).toHaveBeenCalledWith(tx, expect.objectContaining({
      action: 'REPORT_EXPORT_REQUESTED',
      institutionId: tenant.institutionId,
      entityId: 'export-1',
    }));
  });

  it('hides exports from other requesters and institutions', async () => {
    const { service, prisma } = makeService();
    (prisma.reportExport.findFirst as jest.Mock).mockResolvedValue(null);

    await expect(service.getExport(principal, tenant, 'foreign-export')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.reportExport.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: 'foreign-export',
        institutionId: tenant.institutionId,
        requestedByUserId: principal.userId,
      },
    }));
  });
});
