import { Injectable } from '@nestjs/common';
import type { HealthStatus } from '@nclms/contracts';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  getLiveness(): HealthStatus {
    return {
      status: 'ok',
      service: 'nclms-api',
      timestamp: new Date().toISOString(),
    };
  }

  async getReadiness(): Promise<HealthStatus> {
    const hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
    let database: 'up' | 'down' = 'down';
    if (hasDatabaseUrl) {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        database = 'up';
      } catch {
        database = 'down';
      }
    }
    return {
      status: hasDatabaseUrl && database === 'up' ? 'ok' : 'degraded',
      service: 'nclms-api',
      timestamp: new Date().toISOString(),
      checks: {
        config: hasDatabaseUrl ? 'up' : 'down',
        database,
      },
    };
  }
}
