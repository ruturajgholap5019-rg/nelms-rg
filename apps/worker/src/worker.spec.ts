import { ReportExportType } from '@prisma/client';
import {
  loadOutboxProcessorConfig,
  serializeReportCsv,
} from './outbox-processor';
import { OutboxWorker, loadWorkerConfig } from './worker';

describe('OutboxWorker', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('normalizes invalid poll intervals and bounds processor settings', () => {
    expect(loadWorkerConfig({ WORKER_POLL_INTERVAL_MS: 'invalid' })).toEqual({
      pollIntervalMs: 5000,
    });
    expect(loadWorkerConfig({ WORKER_POLL_INTERVAL_MS: '100' })).toEqual({
      pollIntervalMs: 5000,
    });
    expect(loadWorkerConfig({ WORKER_POLL_INTERVAL_MS: '2000' })).toEqual({
      pollIntervalMs: 2000,
    });
    expect(loadOutboxProcessorConfig({ OUTBOX_BATCH_SIZE: '200' }).batchSize).toBe(10);
    expect(() => loadOutboxProcessorConfig({ EMAIL_DELIVERY_ENDPOINT: 'https://mail.example.test' })).toThrow();
    expect(() => loadOutboxProcessorConfig({
      EMAIL_DELIVERY_ENDPOINT: 'http://remote.example.test',
      EMAIL_DELIVERY_TOKEN: 'token',
    })).toThrow();
  });

  it('runs one non-overlapping batch at a time and stops polling cleanly', async () => {
    jest.useFakeTimers();
    const processBatch = jest.fn().mockResolvedValue(1);
    const worker = new OutboxWorker({ pollIntervalMs: 1000 }, { processBatch });
    expect(worker.isRunning()).toBe(false);
    worker.start();
    expect(worker.isRunning()).toBe(true);

    await jest.advanceTimersByTimeAsync(0);
    expect(processBatch).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1000);
    expect(processBatch).toHaveBeenCalledTimes(2);

    await worker.stop();
    expect(worker.isRunning()).toBe(false);
    await jest.advanceTimersByTimeAsync(5000);
    expect(processBatch).toHaveBeenCalledTimes(2);
  });

  it('serializes aggregate-only CSV and escapes delimiter characters', () => {
    const csv = serializeReportCsv(ReportExportType.ABC_APAAR_DATA_PRESENCE, {
      generatedAt: '2026-12-15T00:00:00.000Z',
      institutionName: 'Ignored institution name',
      overview: {
        currentEnrolments: 1,
        currentStudents: 1,
        attendanceRecords: 0,
        activityLogs: 0,
        creditLedgerByStatus: {},
      },
      abcApaarDataPresence: {
        currentStudents: 1,
        studentsWithApaarId: 0,
        studentsMissingApaarId: 1,
        studentsWithAbcAccountReference: 0,
        studentsMissingAbcAccountReference: 1,
        interpretation: 'Local data, not official confirmation.',
      },
    });

    expect(csv).toContain('"Local data, not official confirmation."');
    expect(csv).not.toContain('Ignored institution name');
    expect(csv).not.toContain('studentId');
  });
});
