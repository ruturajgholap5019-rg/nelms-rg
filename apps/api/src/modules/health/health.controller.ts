import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { HealthStatus } from '@nclms/contracts';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('live')
  getLiveness(): HealthStatus {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  async getReadiness(@Res({ passthrough: true }) response: Response): Promise<HealthStatus> {
    const readiness = await this.healthService.getReadiness();
    response.status(readiness.status === 'ok' ? 200 : 503);
    return readiness;
  }
}
