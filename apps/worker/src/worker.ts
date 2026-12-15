export interface WorkerConfig {
  pollIntervalMs: number;
}

export interface OutboxProcessor {
  processBatch(): Promise<number>;
}

export function loadWorkerConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const raw = Number(env.WORKER_POLL_INTERVAL_MS ?? '5000');
  const pollIntervalMs = Number.isFinite(raw) && raw >= 500 ? raw : 5000;
  return { pollIntervalMs };
}

export class OutboxWorker {
  private timer: NodeJS.Timeout | null = null;
  private inFlight: Promise<void> | null = null;
  private isShuttingDown = false;

  constructor(
    private readonly config: WorkerConfig,
    private readonly processor: OutboxProcessor,
  ) {}

  start(): void {
    if (this.timer || this.inFlight) return;
    this.isShuttingDown = false;
    void this.runCycle();
  }

  async stop(): Promise<void> {
    this.isShuttingDown = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    await this.inFlight;
  }

  isRunning(): boolean {
    return !this.isShuttingDown && (this.timer !== null || this.inFlight !== null);
  }

  private async runCycle(): Promise<void> {
    if (this.isShuttingDown) return;
    this.inFlight = this.processor.processBatch()
      .then((processed) => {
        if (processed > 0) console.info('Outbox events claimed', { count: processed });
      })
      .catch((error: unknown) => {
        console.error('Outbox polling failed', {
          errorType: error instanceof Error ? error.name : 'UnknownError',
        });
      })
      .finally(() => {
        this.inFlight = null;
        if (!this.isShuttingDown) {
          this.timer = setTimeout(() => {
            this.timer = null;
            void this.runCycle();
          }, this.config.pollIntervalMs);
        }
      });
    await this.inFlight;
  }
}
