import { ForbiddenException } from '@nestjs/common';
import { DeliveryService } from './delivery.service';

describe('DeliveryService', () => {
  const principal = { userId: 'student-user' } as never;
  const tenant = { institutionId: 'institution-1', roleCode: 'STUDENT', permissions: ['institution:read'] } as never;
  it('requires a linked student identity before QR check-in', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) }, $transaction: jest.fn() };
    const service = new DeliveryService(prisma as never, {} as never);
    await expect(service.checkIn(principal, tenant, { token: 'x'.repeat(40) })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires a linked student identity before viewing own attendance', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new DeliveryService(prisma as never, {} as never);
    await expect(service.ownAttendance(principal, tenant)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns only assigned evaluator activity submissions', async () => {
    const assigned = {
      id: 'activity-1',
      status: 'SUBMITTED',
      courseEnrolment: { batch: { evaluatorUserId: 'evaluator-1', trainerUserId: null } },
    };
    const unassigned = {
      id: 'activity-2',
      status: 'SUBMITTED',
      courseEnrolment: { batch: { evaluatorUserId: 'evaluator-2', trainerUserId: null } },
    };
    const prisma = { studentActivityLog: { findMany: jest.fn().mockResolvedValue([assigned, unassigned]) } };
    const service = new DeliveryService(prisma as never, {} as never);
    const result = await service.pendingActivities(
      { userId: 'evaluator-1' } as never,
      { institutionId: 'institution-1', roleCode: 'EVALUATOR', permissions: ['activity:review'] } as never,
    );
    expect(result).toEqual([assigned]);
  });
});
