import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProgressionService } from './progression.service';

describe('ProgressionService', () => {
  const principal = { userId: 'college-officer' } as never;
  const tenant = { institutionId: 'institution-1', roleCode: 'COLLEGE_ADMIN', permissions: ['credit:approve'] } as never;

  it('rejects invalid progression decisions before database lookup', async () => {
    const prisma = { studentEnrolment: { findFirst: jest.fn() } };
    const service = new ProgressionService(prisma as never, {} as never);
    await expect(service.decideProgression(principal, tenant, {
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      decision: 'APPROVED',
      reasonCode: 'bad',
      reason: 'x',
    } as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.studentEnrolment.findFirst).not.toHaveBeenCalled();
  });

  it('requires a linked student for grievance submission', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new ProgressionService(prisma as never, {} as never);
    await expect(service.submitGrievance(principal, tenant, {
      category: 'Assessment',
      subject: 'Attendance correction',
      description: 'This grievance includes sufficient detail for an academic review.',
    })).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks degree certificate issuance through document workflow', async () => {
    const prisma = {};
    const service = new ProgressionService(prisma as never, {} as never);
    await expect(service.issueDocument(principal, tenant, {
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      templateId: '22222222-2222-4222-8222-222222222222',
      documentType: 'DEGREE_CERTIFICATE',
      snapshot: { studentName: 'Test Student' },
    })).rejects.toBeInstanceOf(BadRequestException);
  });
});
