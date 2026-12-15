import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { emailNotificationPayloadSchema, type EmailNotificationPayload } from '@nclms/validation';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async enqueueEmail(
    tx: Prisma.TransactionClient,
    institutionId: string,
    aggregateType: string,
    aggregateId: string,
    payload: EmailNotificationPayload,
  ): Promise<void> {
    const parsed = emailNotificationPayloadSchema.safeParse(payload);
    if (!parsed.success) throw new BadRequestException(parsed.error.flatten());
    await tx.outboxEvent.create({
      data: {
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        aggregateType,
        aggregateId,
        institutionId,
        payload: parsed.data,
      },
    });
  }

  async listEmailStatus(institutionId: string) {
    return this.prisma.outboxEvent.findMany({
      where: {
        institutionId,
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
      },
      select: {
        id: true,
        aggregateType: true,
        aggregateId: true,
        status: true,
        attempts: true,
        maxAttempts: true,
        lastError: true,
        createdAt: true,
        processedAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
