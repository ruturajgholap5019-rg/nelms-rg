import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { ActivityLifecycleStatus } from '@nclms/types';
import { ActivityService } from './activity.service';

describe('ActivityService', () => {
  const principal = { userId: 'user-1' } as never;
  const tenant = { institutionId: 'institution-a', roleCode: 'COLLEGE_ADMIN' } as never;
  let prisma: {
    $transaction: jest.Mock;
    activityBankVersion: { findFirst: jest.Mock; update: jest.Mock };
    activityBankItem: { findMany: jest.Mock; count: jest.Mock };
    learningOutcome: { findUnique: jest.Mock };
    courseVersion: { findUnique: jest.Mock };
    courseOffering: { findFirst: jest.Mock };
  };
  let audit: { recordInTransaction: jest.Mock };
  let service: ActivityService;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(),
      activityBankVersion: { findFirst: jest.fn(), update: jest.fn() },
      activityBankItem: { findMany: jest.fn(), count: jest.fn() },
      learningOutcome: { findUnique: jest.fn() },
      courseVersion: { findUnique: jest.fn() },
      courseOffering: { findFirst: jest.fn() },
    };
    audit = { recordInTransaction: jest.fn() };
    service = new ActivityService(prisma as never, audit as never);
  });

  it('rejects reversed activity hour bounds before writing to the database', async () => {
    await expect(
      service.createActivity(principal, tenant, {
        code: 'ACT-1',
        title: 'Practical activity',
        activityType: 'PRACTICAL',
        minimumHours: 8,
        maximumHours: 3,
      } as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not permit editing an activity version after submission', async () => {
    const submittedVersion = {
      id: 'version-1',
      activityBankItemId: 'activity-1',
      status: ActivityLifecycleStatus.SUBMITTED,
      courseVersionId: null,
      minimumHours: null,
      maximumHours: null,
      activeFrom: null,
      activeTo: null,
      activityBankItem: { institutionId: 'institution-a' },
    };
    prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback({
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'version-1' }]),
      activityBankVersion: { findUniqueOrThrow: jest.fn().mockResolvedValue(submittedVersion) },
    }));

    await expect(
      service.updateDraftVersion(principal, tenant, 'activity-1', 'version-1', { title: 'Changed title' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.activityBankVersion.update).not.toHaveBeenCalled();
  });

  it('rejects outcome mappings from a different course version', async () => {
    const draftVersion = {
      id: 'version-1',
      activityBankItemId: 'activity-1',
      status: ActivityLifecycleStatus.DRAFT,
      courseVersionId: 'course-version-a',
      activityBankItem: { institutionId: 'institution-a' },
    };
    prisma.$transaction.mockImplementation((callback: (tx: unknown) => unknown) => callback({
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'version-1' }]),
      activityBankVersion: { findUniqueOrThrow: jest.fn().mockResolvedValue(draftVersion) },
      learningOutcome: { findUnique: jest.fn().mockResolvedValue({ id: 'outcome-1', courseVersionId: 'course-version-b' }) },
    }));

    await expect(
      service.addOutcomeMapping(principal, tenant, 'activity-1', 'version-1', {
        learningOutcomeId: 'outcome-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.activityBankVersion.update).not.toHaveBeenCalled();
  });

  it('does not expose an activity version outside its institution', async () => {
    prisma.activityBankVersion.findFirst.mockResolvedValue(null);

    await expect(
      service.submitVersion(principal, tenant, 'foreign-activity', 'foreign-version'),
    ).rejects.toMatchObject({ status: 404 });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('requires a published local offering before associating an activity with a course version', async () => {
    prisma.courseVersion.findUnique.mockResolvedValue({ id: 'course-version-a', approvalStatus: 'APPROVED' });
    prisma.courseOffering.findFirst.mockResolvedValue(null);

    await expect(
      service.createActivity(principal, tenant, {
        code: 'ACT-2',
        courseVersionId: '11111111-1111-4111-8111-111111111111',
        title: 'Practical activity',
        activityType: 'PRACTICAL',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
