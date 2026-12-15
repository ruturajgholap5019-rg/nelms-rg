import { randomUUID } from 'node:crypto';
import {
  Prisma,
  PrismaClient,
  ReportExportType,
} from '@prisma/client';
import {
  emailNotificationPayloadSchema,
  reportSnapshotSchema,
  type EmailNotificationPayload,
  type ReportSnapshot,
} from '@nclms/validation';

export interface OutboxProcessorConfig {
  batchSize: number;
  leaseMs: number;
  emailEndpoint?: string;
  emailToken?: string;
}

interface ClaimedOutboxEvent {
  id: string;
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  institutionId: string | null;
  payload: Prisma.JsonValue;
  attempts: number;
  maxAttempts: number;
  lockedBy: string;
}

export interface EmailDelivery {
  deliver(event: ClaimedOutboxEvent, payload: EmailNotificationPayload): Promise<void>;
}

class PermanentOutboxError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

class RetryableOutboxError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

class HttpEmailDelivery implements EmailDelivery {
  constructor(private readonly endpoint?: string, private readonly token?: string) {}

  async deliver(event: ClaimedOutboxEvent, payload: EmailNotificationPayload): Promise<void> {
    if (!this.endpoint || !this.token) {
      throw new PermanentOutboxError('EMAIL_DELIVERY_NOT_CONFIGURED');
    }

    let response: Response;
    try {
      response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.token}`,
          'content-type': 'application/json',
          'idempotency-key': event.id,
        },
        body: JSON.stringify({
          eventId: event.id,
          institutionId: event.institutionId,
          notification: payload,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new RetryableOutboxError('EMAIL_PROVIDER_UNAVAILABLE');
    }

    if (response.status === 429 || response.status >= 500) {
      throw new RetryableOutboxError('EMAIL_PROVIDER_TEMPORARY_FAILURE');
    }
    if (!response.ok) {
      throw new PermanentOutboxError('EMAIL_PROVIDER_REJECTED');
    }
  }
}

export function loadOutboxProcessorConfig(
  env: NodeJS.ProcessEnv = process.env,
): OutboxProcessorConfig {
  const endpoint = env.EMAIL_DELIVERY_ENDPOINT?.trim() || undefined;
  const token = env.EMAIL_DELIVERY_TOKEN?.trim() || undefined;
  if (Boolean(endpoint) !== Boolean(token)) {
    throw new Error('EMAIL_DELIVERY_ENDPOINT and EMAIL_DELIVERY_TOKEN must be configured together');
  }
  if (endpoint) {
    const url = new URL(endpoint);
    const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      throw new Error('EMAIL_DELIVERY_ENDPOINT must be an HTTPS URL without embedded credentials or query values');
    }
  }

  return {
    batchSize: parseBoundedInteger(env.OUTBOX_BATCH_SIZE, 10, 1, 100),
    leaseMs: parseBoundedInteger(env.OUTBOX_LEASE_MS, 60_000, 30_000, 900_000),
    emailEndpoint: endpoint,
    emailToken: token,
  };
}

export class PostgresOutboxProcessor {
  private readonly workerId = randomUUID();
  private readonly emailDelivery: EmailDelivery;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly config: OutboxProcessorConfig,
    emailDelivery?: EmailDelivery,
  ) {
    this.emailDelivery = emailDelivery ?? new HttpEmailDelivery(config.emailEndpoint, config.emailToken);
  }

  async processBatch(): Promise<number> {
    const events = await this.claimBatch();
    for (const event of events) {
      try {
        const csv = await this.dispatch(event);
        await this.complete(event, csv);
      } catch (error) {
        await this.fail(event, error);
      }
    }
    return events.length;
  }

  private async claimBatch(): Promise<ClaimedOutboxEvent[]> {
    const expiredBefore = new Date(Date.now() - this.config.leaseMs);
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        UPDATE "ReportExport" AS report
        SET "status" = 'FAILED', "lastError" = 'OUTBOX_MAX_ATTEMPTS_EXHAUSTED', "completedAt" = NOW()
        FROM "OutboxEvent" AS event
        WHERE event."aggregateType" = 'ReportExport'
          AND event."aggregateId" = report."id"
          AND event."institutionId" = report."institutionId"
          AND event."status" = 'PROCESSING'
          AND (event."lockedAt" IS NULL OR event."lockedAt" <= ${expiredBefore})
          AND event."attempts" >= event."maxAttempts"
          AND report."status" != 'COMPLETED'
      `;
      await tx.$executeRaw`
        UPDATE "OutboxEvent"
        SET "status" = 'FAILED',
            "lastError" = 'OUTBOX_MAX_ATTEMPTS_EXHAUSTED',
            "lockedAt" = NULL,
            "lockedBy" = NULL,
            "processedAt" = NOW()
        WHERE "status" = 'PROCESSING'
          AND ("lockedAt" IS NULL OR "lockedAt" <= ${expiredBefore})
          AND "attempts" >= "maxAttempts"
      `;
      return tx.$queryRaw<ClaimedOutboxEvent[]>`
        WITH candidates AS (
          SELECT "id"
          FROM "OutboxEvent"
          WHERE "attempts" < "maxAttempts"
            AND (
              ("status" = 'PENDING' AND "availableAt" <= NOW())
              OR (
                "status" = 'PROCESSING'
                AND ("lockedAt" IS NULL OR "lockedAt" <= ${expiredBefore})
              )
            )
          ORDER BY "availableAt" ASC, "createdAt" ASC
          FOR UPDATE SKIP LOCKED
          LIMIT ${this.config.batchSize}
        )
        UPDATE "OutboxEvent" AS event
        SET "status" = 'PROCESSING',
            "attempts" = event."attempts" + 1,
            "lockedAt" = NOW(),
            "lockedBy" = ${this.workerId},
            "lastError" = NULL
        FROM candidates
        WHERE event."id" = candidates."id"
        RETURNING event."id",
          event."eventType",
          event."aggregateType",
          event."aggregateId",
          event."institutionId",
          event."payload",
          event."attempts",
          event."maxAttempts",
          event."lockedBy"
      `;
    });
  }

  private async dispatch(event: ClaimedOutboxEvent): Promise<string | undefined> {
    if (event.eventType === 'REPORT_EXPORT_REQUESTED') {
      if (!event.institutionId || event.aggregateType !== 'ReportExport') {
        throw new PermanentOutboxError('INVALID_REPORT_EXPORT_EVENT');
      }
      const payload = jsonObject(event.payload);
      const reportId = stringValue(payload.reportExportId);
      const reportType = reportTypeValue(payload.reportType);
      const snapshot = reportSnapshotSchema.safeParse(payload.snapshot);
      if (reportId !== event.aggregateId || !reportType || !snapshot.success) {
        throw new PermanentOutboxError('INVALID_REPORT_EXPORT_EVENT');
      }

      const report = await this.prisma.reportExport.findFirst({
        where: {
          id: reportId,
          institutionId: event.institutionId,
          reportType,
          status: { in: ['PENDING', 'PROCESSING'] },
        },
        select: { id: true },
      });
      if (!report) throw new PermanentOutboxError('REPORT_EXPORT_NOT_FOUND');
      const processing = await this.prisma.reportExport.updateMany({
        where: {
          id: report.id,
          institutionId: event.institutionId,
          status: { in: ['PENDING', 'PROCESSING'] },
        },
        data: { status: 'PROCESSING', lastError: null },
      });
      if (processing.count !== 1) throw new PermanentOutboxError('REPORT_EXPORT_NOT_FOUND');
      return serializeReportCsv(reportType, snapshot.data);
    }

    if (event.eventType === 'EMAIL_NOTIFICATION_REQUESTED') {
      const parsed = emailNotificationPayloadSchema.safeParse(event.payload);
      if (!parsed.success) throw new PermanentOutboxError('INVALID_EMAIL_NOTIFICATION_EVENT');
      await this.emailDelivery.deliver(event, parsed.data);
      return undefined;
    }

    throw new PermanentOutboxError('UNSUPPORTED_OUTBOX_EVENT');
  }

  private async complete(event: ClaimedOutboxEvent, csv?: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.outboxEvent.updateMany({
        where: { id: event.id, status: 'PROCESSING', lockedBy: this.workerId },
        data: {
          status: 'COMPLETED',
          processedAt: new Date(),
          lockedAt: null,
          lockedBy: null,
          lastError: null,
        },
      });
      if (updated.count !== 1) return;
      if (csv !== undefined && event.institutionId) {
        const reportUpdated = await tx.reportExport.updateMany({
          where: {
            id: event.aggregateId,
            institutionId: event.institutionId,
            status: 'PROCESSING',
          },
          data: { status: 'COMPLETED', outputCsv: csv, lastError: null, completedAt: new Date() },
        });
        if (reportUpdated.count !== 1) {
          throw new PermanentOutboxError('REPORT_EXPORT_STATE_MISMATCH');
        }
        const report = await tx.reportExport.findUnique({
          where: { id: event.aggregateId },
          select: { requestedBy: { select: { email: true } } },
        });
        if (report) {
          await tx.outboxEvent.create({
            data: {
              eventType: 'EMAIL_NOTIFICATION_REQUESTED',
              aggregateType: 'ReportExport',
              aggregateId: event.aggregateId,
              institutionId: event.institutionId,
              payload: {
                to: report.requestedBy.email,
                subject: 'Your NCLMS report export is ready',
                text: 'Your aggregate report export is ready. Sign in to NCLMS to download it.',
              },
            },
          });
        }
      }
    });
  }

  private async fail(event: ClaimedOutboxEvent, error: unknown): Promise<void> {
    const permanent = error instanceof PermanentOutboxError;
    const errorCode =
      error instanceof PermanentOutboxError || error instanceof RetryableOutboxError
        ? error.code
        : 'OUTBOX_HANDLER_FAILED';
    const terminal = permanent || event.attempts >= event.maxAttempts;
    const delayMs = Math.min(1000 * 2 ** Math.max(0, event.attempts - 1), 900_000);
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.outboxEvent.updateMany({
        where: { id: event.id, status: 'PROCESSING', lockedBy: this.workerId },
        data: {
          status: terminal ? 'FAILED' : 'PENDING',
          availableAt: terminal ? undefined : new Date(Date.now() + delayMs),
          processedAt: terminal ? new Date() : null,
          lastError: errorCode,
          lockedAt: null,
          lockedBy: null,
        },
      });
      if (updated.count !== 1 || event.aggregateType !== 'ReportExport') return;
      await tx.reportExport.updateMany({
        where: {
          id: event.aggregateId,
          ...(event.institutionId ? { institutionId: event.institutionId } : {}),
          status: { not: 'COMPLETED' },
        },
        data: {
          status: terminal ? 'FAILED' : 'PENDING',
          lastError: errorCode,
          ...(terminal ? { completedAt: new Date() } : {}),
        },
      });
    });
  }
}

function parseBoundedInteger(
  raw: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  const parsed = Number(raw ?? fallback);
  return Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : fallback;
}

function jsonObject(value: Prisma.JsonValue): Prisma.JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value
    : {};
}

function stringValue(value: Prisma.JsonValue | undefined): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function reportTypeValue(value: Prisma.JsonValue | undefined): ReportExportType | undefined {
  if (value === ReportExportType.INSTITUTION_OVERVIEW) return ReportExportType.INSTITUTION_OVERVIEW;
  if (value === ReportExportType.ABC_APAAR_DATA_PRESENCE) return ReportExportType.ABC_APAAR_DATA_PRESENCE;
  return undefined;
}

export function serializeReportCsv(reportType: ReportExportType, snapshot: ReportSnapshot): string {
  const rows: Array<[string, string | number]> =
    reportType === ReportExportType.INSTITUTION_OVERVIEW
      ? [
          ['metric', 'value'],
          ['current_enrolments', snapshot.overview.currentEnrolments],
          ['current_students', snapshot.overview.currentStudents],
          ['attendance_records', snapshot.overview.attendanceRecords],
          ['activity_logs', snapshot.overview.activityLogs],
          ...Object.entries(snapshot.overview.creditLedgerByStatus).map(
            ([status, count]): [string, string | number] => [
              `credit_ledger_${status.toLowerCase()}`,
              count,
            ],
          ),
        ]
      : [
          ['metric', 'value'],
          ['current_students', snapshot.abcApaarDataPresence.currentStudents],
          ['students_with_apaar_id', snapshot.abcApaarDataPresence.studentsWithApaarId],
          ['students_missing_apaar_id', snapshot.abcApaarDataPresence.studentsMissingApaarId],
          ['students_with_abc_account_reference', snapshot.abcApaarDataPresence.studentsWithAbcAccountReference],
          ['students_missing_abc_account_reference', snapshot.abcApaarDataPresence.studentsMissingAbcAccountReference],
          ['interpretation', snapshot.abcApaarDataPresence.interpretation],
        ];
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
