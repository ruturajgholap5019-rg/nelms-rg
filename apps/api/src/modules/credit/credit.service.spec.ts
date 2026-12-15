import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CreditService } from './credit.service';

describe('CreditService', () => {
  const principal = { userId: 'credit-officer' } as never;
  const tenant = { institutionId: 'institution-1', roleCode: 'CREDIT_APPROVAL_OFFICER', permissions: ['credit:approve'] } as never;

  it('rejects invalid credit ledger input before querying', async () => {
    const prisma = { studentEnrolment: { findFirst: jest.fn() } };
    const service = new CreditService(prisma as never, {} as never);
    await expect(service.postLedger(principal, tenant, {
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      sourceReference: 'x',
      creditValue: 0,
      status: 'CREDIT_APPROVED',
    } as never)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.studentEnrolment.findFirst).not.toHaveBeenCalled();
  });

  it('requires a current linked student for own credit summary', async () => {
    const prisma = { student: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new CreditService(prisma as never, {} as never);
    await expect(service.ownSummary(principal, tenant)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('requires recognition source tenant to match source institution', async () => {
    const prisma = {
      studentEnrolment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'enrolment-1',
          studentId: 'student-1',
          institutionId: 'institution-1',
          isCurrent: true,
          student: { mergedIntoStudentId: null },
        }),
      },
    };
    const service = new CreditService(prisma as never, {} as never);
    await expect(service.submitRecognition(principal, tenant, {
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      sourceInstitutionId: '22222222-2222-4222-8222-222222222222',
      proposedCredits: 3,
      evidenceReference: 'certificate-01',
    })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
