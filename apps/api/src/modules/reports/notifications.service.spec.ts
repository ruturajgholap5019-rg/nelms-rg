import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  it('queues validated email payloads transactionally', async () => {
    const tx = { outboxEvent: { create: jest.fn().mockResolvedValue({}) } };
    const service = new NotificationsService({} as PrismaService);

    await service.enqueueEmail(
      tx as unknown as Prisma.TransactionClient,
      'institution-1',
      'Grievance',
      'grievance-1',
      {
        to: 'student@example.invalid',
        subject: 'Grievance updated',
        text: 'Your grievance status has changed.',
      },
    );

    expect(tx.outboxEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        institutionId: 'institution-1',
        aggregateType: 'Grievance',
        aggregateId: 'grievance-1',
        payload: expect.objectContaining({ to: 'student@example.invalid' }),
      }),
    });
  });

  it('rejects invalid recipient addresses before inserting an event', async () => {
    const tx = { outboxEvent: { create: jest.fn() } };
    const service = new NotificationsService({} as PrismaService);

    await expect(service.enqueueEmail(
      tx as unknown as Prisma.TransactionClient,
      'institution-1',
      'Grievance',
      'grievance-1',
      { to: 'not-an-email', subject: 'Status', text: 'Update' },
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.outboxEvent.create).not.toHaveBeenCalled();
  });

  it('returns delivery state without selecting the outbox payload', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new NotificationsService({
      outboxEvent: { findMany },
    } as unknown as PrismaService);

    await service.listEmailStatus('institution-1');
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { institutionId: 'institution-1', eventType: 'EMAIL_NOTIFICATION_REQUESTED' },
      select: expect.not.objectContaining({ payload: true }),
    }));
  });
});
