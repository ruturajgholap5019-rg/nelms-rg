import { PrismaClient } from '@prisma/client';
import { PostgresOutboxProcessor, loadOutboxProcessorConfig } from './outbox-processor';
import { OutboxWorker, loadWorkerConfig } from './worker';

async function bootstrap(): Promise<void> {
  const prisma = new PrismaClient();
  const processor = new PostgresOutboxProcessor(prisma, loadOutboxProcessorConfig());
  const worker = new OutboxWorker(loadWorkerConfig(), processor);
  let stopping = false;

  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    try {
      await worker.stop();
    } finally {
      await prisma.$disconnect();
    }
  };

  process.on('SIGINT', () => {
    void shutdown().catch((error: unknown) => {
      console.error('Outbox worker shutdown failed', {
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
      process.exitCode = 1;
    });
  });
  process.on('SIGTERM', () => {
    void shutdown().catch((error: unknown) => {
      console.error('Outbox worker shutdown failed', {
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
      process.exitCode = 1;
    });
  });
  await prisma.$connect();
  worker.start();
}

void bootstrap().catch((error: unknown) => {
  console.error('Outbox worker startup failed', {
    errorType: error instanceof Error ? error.name : 'UnknownError',
  });
  process.exitCode = 1;
});
