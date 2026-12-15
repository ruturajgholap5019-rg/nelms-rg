import { randomUUID } from 'node:crypto';
import { PrismaClient, ReportExportType } from '@prisma/client';
import { emailNotificationPayloadSchema, type ReportSnapshot } from '@nclms/validation';
import { PostgresOutboxProcessor, type EmailDelivery } from './outbox-processor';

const databaseUrl = process.env.DATABASE_URL;
const target = databaseUrl ? new URL(databaseUrl) : null;
const safeDatabaseTarget =
  target !== null &&
  ['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) &&
  target.pathname === '/nclms_dev';
const integrationEnabled = process.env.NCLMS_DB_INTEGRATION === '1' && safeDatabaseTarget;
const integrationDescribe = integrationEnabled ? describe : describe.skip;

integrationDescribe('PostgreSQL integration: transactional outbox worker', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function createFixture() {
    const suffix = randomUUID().replace(/-/g, '');
    const institution = await prisma.institution.create({
      data: {
        code: `OUTBOX_${suffix.slice(0, 20)}`,
        slug: `outbox-${suffix.slice(0, 40)}`,
        name: `Outbox Test ${suffix}`,
        type: 'AFFILIATED_COLLEGE',
      },
    });
    const user = await prisma.user.create({
      data: {
        authProviderId: `outbox-auth-${suffix}`,
        email: `outbox-${suffix}@example.invalid`,
        fullName: 'Synthetic outbox requester',
        status: 'ACTIVE',
      },
    });
    return { institution, user };
  }

  const snapshot: ReportSnapshot = {
    generatedAt: '2026-12-15T00:00:00.000Z',
    institutionName: 'Synthetic institution',
    overview: {
      currentEnrolments: 4,
      currentStudents: 3,
      attendanceRecords: 2,
      activityLogs: 1,
      creditLedgerByStatus: { POSTED: 2 },
    },
    abcApaarDataPresence: {
      currentStudents: 3,
      studentsWithApaarId: 1,
      studentsMissingApaarId: 2,
      studentsWithAbcAccountReference: 0,
      studentsMissingAbcAccountReference: 3,
      interpretation: 'Local data-presence only.',
    },
  };

  it('recovers expired leases and completes aggregate report export jobs', async () => {
    const { institution, user } = await createFixture();
    const report = await prisma.reportExport.create({
      data: {
        institutionId: institution.id,
        requestedByUserId: user.id,
        reportType: ReportExportType.INSTITUTION_OVERVIEW,
      },
    });
    const event = await prisma.outboxEvent.create({
      data: {
        eventType: 'REPORT_EXPORT_REQUESTED',
        aggregateType: 'ReportExport',
        aggregateId: report.id,
        institutionId: institution.id,
        payload: { reportExportId: report.id, reportType: report.reportType, snapshot },
        status: 'PROCESSING',
        attempts: 1,
        lockedAt: new Date(Date.now() - 120_000),
        lockedBy: 'crashed-worker',
      },
    });
    const delivery: EmailDelivery = { deliver: jest.fn().mockResolvedValue(undefined) };
    const processor = new PostgresOutboxProcessor(prisma, { batchSize: 5, leaseMs: 10_000 }, delivery);

    expect(await processor.processBatch()).toBeGreaterThanOrEqual(1);
    const completedEvent = await prisma.outboxEvent.findUniqueOrThrow({ where: { id: event.id } });
    const completedReport = await prisma.reportExport.findUniqueOrThrow({ where: { id: report.id } });
    expect(completedEvent.status).toBe('COMPLETED');
    expect(completedEvent.attempts).toBe(2);
    expect(completedEvent.lockedAt).toBeNull();
    expect(completedReport.status).toBe('COMPLETED');
    expect(completedReport.outputCsv).toContain('current_enrolments,4');
    expect(completedReport.outputCsv).not.toContain('Synthetic institution');
    expect(await prisma.outboxEvent.count({
      where: {
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        aggregateType: 'ReportExport',
        aggregateId: report.id,
      },
    })).toBe(1);
    await processor.processBatch();
    expect(delivery.deliver).toHaveBeenCalled();
  });

  it('retries transient email failures without persisting provider error details and fails unconfigured delivery explicitly', async () => {
    const { institution } = await createFixture();
    const event = await prisma.outboxEvent.create({
      data: {
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        aggregateType: 'TestNotification',
        aggregateId: randomUUID(),
        institutionId: institution.id,
        payload: emailNotificationPayloadSchema.parse({
          to: 'recipient@example.invalid',
          subject: 'Test status',
          text: 'A synthetic test notification.',
        }),
      },
    });
    const delivery: EmailDelivery = {
      deliver: jest.fn()
        .mockRejectedValueOnce(new Error('provider response contained sensitive data'))
        .mockResolvedValueOnce(undefined),
    };
    const processor = new PostgresOutboxProcessor(prisma, { batchSize: 5, leaseMs: 10_000 }, delivery);

    await processor.processBatch();
    const retry = await prisma.outboxEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(retry.status).toBe('PENDING');
    expect(retry.lastError).toBe('OUTBOX_HANDLER_FAILED');
    expect(retry.lastError).not.toContain('sensitive data');
    await prisma.outboxEvent.update({ where: { id: event.id }, data: { availableAt: new Date(Date.now() - 1000) } });

    await processor.processBatch();
    const completed = await prisma.outboxEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(completed.status).toBe('COMPLETED');
    expect(delivery.deliver).toHaveBeenCalledTimes(2);

    const unconfigured = await prisma.outboxEvent.create({
      data: {
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        aggregateType: 'TestNotification',
        aggregateId: randomUUID(),
        institutionId: institution.id,
        payload: emailNotificationPayloadSchema.parse({
          to: 'another@example.invalid',
          subject: 'Unconfigured',
          text: 'This must not appear as delivered.',
        }),
      },
    });
    const noProviderProcessor = new PostgresOutboxProcessor(prisma, { batchSize: 5, leaseMs: 10_000 });
    await noProviderProcessor.processBatch();
    const failed = await prisma.outboxEvent.findUniqueOrThrow({ where: { id: unconfigured.id } });
    expect(failed.status).toBe('FAILED');
    expect(failed.lastError).toBe('EMAIL_DELIVERY_NOT_CONFIGURED');
  });

  it('does not claim a leased event concurrently in a second worker', async () => {
    const { institution } = await createFixture();
    const event = await prisma.outboxEvent.create({
      data: {
        eventType: 'EMAIL_NOTIFICATION_REQUESTED',
        aggregateType: 'ConcurrentTest',
        aggregateId: randomUUID(),
        institutionId: institution.id,
        payload: emailNotificationPayloadSchema.parse({
          to: 'recipient@example.invalid',
          subject: 'Concurrent delivery',
          text: 'This event must be claimed by one worker.',
        }),
      },
    });
    let releaseDelivery!: () => void;
    const deliveryGate = new Promise<void>((resolve) => {
      releaseDelivery = resolve;
    });
    const delivery = { deliver: jest.fn(async () => deliveryGate) };
    const firstProcessor = new PostgresOutboxProcessor(
      prisma,
      { batchSize: 1, leaseMs: 30_000 },
      delivery,
    );
    const firstRun = firstProcessor.processBatch();
    for (let attempt = 0; attempt < 20 && !delivery.deliver.mock.calls.length; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    expect(delivery.deliver).toHaveBeenCalledTimes(1);
    const secondProcessor = new PostgresOutboxProcessor(prisma, { batchSize: 1, leaseMs: 30_000 }, delivery);
    expect(await secondProcessor.processBatch()).toBe(0);
    releaseDelivery();
    await firstRun;
    expect((await prisma.outboxEvent.findUniqueOrThrow({ where: { id: event.id } })).status).toBe('COMPLETED');
    expect(delivery.deliver).toHaveBeenCalledTimes(1);
  });
});
