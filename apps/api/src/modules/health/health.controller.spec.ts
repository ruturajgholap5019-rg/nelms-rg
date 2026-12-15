import { Test } from '@nestjs/testing';
import { PrismaService } from '../../common/prisma.service';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaMock: { $queryRaw: jest.Mock };
  let responseMock: { status: jest.Mock };

  beforeEach(async () => {
    prismaMock = { $queryRaw: jest.fn().mockResolvedValue(1) };
    responseMock = { status: jest.fn().mockReturnThis() };
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        HealthService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    controller = moduleRef.get(HealthController);
  });

  it('returns liveness status ok', () => {
    const res = controller.getLiveness();
    expect(res.status).toBe('ok');
    expect(res.service).toBe('nclms-api');
  });

  it('reports degraded readiness when DATABASE_URL is absent without querying the database', async () => {
    const prev = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const res = await controller.getReadiness(responseMock as never);
    expect(res.status).toBe('degraded');
    expect(res.checks?.config).toBe('down');
    expect(res.checks?.database).toBe('down');
    expect(responseMock.status).toHaveBeenCalledWith(503);
    if (prev !== undefined) process.env.DATABASE_URL = prev;
  });

  it('reports degraded readiness when the database is unreachable', async () => {
    const previousUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://local-only.invalid/nclms_dev';
    prismaMock.$queryRaw.mockRejectedValue(new Error('connection refused'));

    const res = await controller.getReadiness(responseMock as never);
    expect(res.status).toBe('degraded');
    expect(res.checks?.database).toBe('down');
    expect(responseMock.status).toHaveBeenCalledWith(503);

    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });

  it('returns HTTP 200 readiness when the database query succeeds', async () => {
    const previousUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://local-only.invalid/nclms_dev';
    prismaMock.$queryRaw.mockResolvedValue(1);

    const res = await controller.getReadiness(responseMock as never);
    expect(res.status).toBe('ok');
    expect(res.checks?.database).toBe('up');
    expect(responseMock.status).toHaveBeenCalledWith(200);

    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  });
});
