import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AssessmentService } from './assessment.service';

describe('AssessmentService', () => {
  const principal = { userId: 'student-user' } as never;
  const tenant = { institutionId: 'institution-1', roleCode: 'STUDENT', permissions: ['institution:read'] } as never;

  it('rejects invalid rubric marks before querying the database', async () => {
    const prisma = { courseVersion: { findFirst: jest.fn() } };
    const service = new AssessmentService(prisma as never, {} as never);
    await expect(service.createRubric(principal, tenant, {
      courseVersionId: '11111111-1111-4111-8111-111111111111',
      code: 'RUBRIC-01',
      title: 'Invalid rubric',
      maximumMarks: 100,
      passMarks: 101,
      effectiveFrom: '2026-12-15T00:00:00.000Z',
      criteria: [{ code: 'PROJECT', title: 'Project', maximumMarks: 100 }],
    } as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.courseVersion.findFirst).not.toHaveBeenCalled();
  });

  it('requires a linked student before journal or evidence access', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new AssessmentService(prisma as never, {} as never);
    await expect(service.ownJournal(principal, tenant)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires a linked student before evidence submission', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new AssessmentService(prisma as never, {} as never);
    await expect(service.submitEvidence(principal, tenant, {
      courseEnrolmentId: '22222222-2222-4222-8222-222222222222',
      title: 'Report',
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      sha256: 'a'.repeat(64),
      storageKey: 'institution/course/evidence',
    })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
