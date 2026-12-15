import { BadRequestException } from '@nestjs/common';
import { SessionService } from './session.service';

describe('SessionService', () => {
  const principal = { userId: 'user-1' } as never;
  const tenant = { institutionId: 'institution-a', roleCode: 'COLLEGE_ADMIN' } as never;
  let prisma: {
    learningSession: { findFirst: jest.Mock; findMany: jest.Mock; create: jest.Mock; update: jest.Mock };
    batch: { findFirst: jest.Mock };
    activityBankVersion: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };
  let audit: { recordInTransaction: jest.Mock };
  let service: SessionService;

  beforeEach(() => {
    prisma = {
      learningSession: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn() },
      batch: { findFirst: jest.fn() },
      activityBankVersion: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    audit = { recordInTransaction: jest.fn() };
    service = new SessionService(prisma as never, audit as never);
  });

  it('rejects a session whose end is not after its start', async () => {
    await expect(service.create(principal, tenant, {
      batchId: '11111111-1111-4111-8111-111111111111',
      title: 'Orientation',
      startsAt: '2026-12-16T10:00:00.000Z',
      endsAt: '2026-12-16T10:00:00.000Z',
    } as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.batch.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a one-sided time change before opening a transaction', async () => {
    prisma.learningSession.findFirst.mockResolvedValue({
      id: 'session-1', batchId: 'batch-1', startsAt: new Date('2026-12-20T10:00:00Z'),
      endsAt: new Date('2026-12-20T11:00:00Z'),
    });
    await expect(service.update(principal, tenant, 'session-1', {
      startsAt: '2026-12-20T12:00:00Z',
    } as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a foreign or inactive activity version when updating a session', async () => {
    prisma.learningSession.findFirst.mockResolvedValue({
      id: 'session-1', batchId: 'batch-1', startsAt: new Date('2026-12-20T10:00:00Z'),
      endsAt: new Date('2026-12-20T11:00:00Z'),
    });
    prisma.activityBankVersion.findFirst.mockResolvedValue(null);
    await expect(service.update(principal, tenant, 'session-1', {
      activityBankVersionId: '22222222-2222-4222-8222-222222222222',
    } as never)).rejects.toMatchObject({ status: 404 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not expose a session owned by another institution', async () => {
    prisma.learningSession.findFirst.mockResolvedValue(null);
    await expect(service.update(principal, tenant, 'session-1', {
      title: 'Changed',
    } as never)).rejects.toMatchObject({ status: 404 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects session scheduling by an unassigned evaluator', async () => {
    prisma.batch.findFirst.mockResolvedValue({
      id: 'batch-1',
      trainerUserId: null,
      evaluatorUserId: 'another-evaluator',
    });
    const evaluatorTenant = { institutionId: 'institution-a', roleCode: 'EVALUATOR', permissions: ['activity:write'] } as never;
    await expect(service.create(
      principal,
      evaluatorTenant,
      {
        batchId: '11111111-1111-4111-8111-111111111111',
        title: 'Assigned only',
        startsAt: '2026-12-16T10:00:00.000Z',
        endsAt: '2026-12-16T11:00:00.000Z',
      } as never,
    )).rejects.toMatchObject({ status: 403 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
