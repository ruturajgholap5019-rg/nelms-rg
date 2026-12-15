import { InstitutionType, PortalScope } from '@nclms/types';
import { describe, expect, it } from 'vitest';
import {
  createCustomRoleSchema,
  createInstitutionSchema,
  createActivityBankItemSchema,
  institutionSlugSchema,
  paginationQuerySchema,
  supportAccessGrantSchema,
  checkInSchema,
  reviewStudentActivitySchema,
  createAssessmentRubricSchema,
  createEvidenceSubmissionSchema,
  submitAssessmentSchema,
  submitCreditRecognitionSchema,
  decideCreditRecognitionSchema,
  postCreditLedgerSchema,
  applyProgrammeCreditSchema,
  reverseCreditSchema,
  createReportExportSchema,
  emailNotificationPayloadSchema,
} from './index';

describe('institutionSlugSchema', () => {
  it('accepts valid lowercase hyphenated slugs', () => {
    expect(institutionSlugSchema.parse('college-a')).toBe('college-a');
    expect(institutionSlugSchema.parse('abc01')).toBe('abc01');
  });

  it('rejects uppercase, spaces, or special characters', () => {
    expect(() => institutionSlugSchema.parse('College-A')).toThrow();
    expect(() => institutionSlugSchema.parse('college_a')).toThrow();
    expect(() => institutionSlugSchema.parse('a')).toThrow();
  });
});

describe('paginationQuerySchema', () => {
  it('applies safe defaults and caps pageSize at 100', () => {
    expect(paginationQuerySchema.parse({})).toEqual({
      page: 1,
      pageSize: 25,
      sortOrder: 'asc',
    });
    expect(() => paginationQuerySchema.parse({ pageSize: 500 })).toThrow();
  });
});

describe('createInstitutionSchema', () => {
  it('validates canonical institution creation input', () => {
    const parsed = createInstitutionSchema.parse({
      code: 'COL_A',
      slug: 'college-a',
      name: 'College A of Arts and Science',
      type: InstitutionType.AFFILIATED_COLLEGE,
    });
    expect(parsed.code).toBe('COL_A');
  });
});

describe('Phase 11 report and notification schemas', () => {
  it('accepts only supported aggregate report types', () => {
    expect(createReportExportSchema.parse({ reportType: 'INSTITUTION_OVERVIEW' })).toEqual({
      reportType: 'INSTITUTION_OVERVIEW',
    });
    expect(() => createReportExportSchema.parse({ reportType: 'STUDENT_PERSONAL_DATA' })).toThrow();
  });

  it('validates bounded email payloads before queuing', () => {
    expect(emailNotificationPayloadSchema.parse({
      to: 'recipient@example.invalid',
      subject: 'Status update',
      text: 'Your request has been updated.',
    }).to).toBe('recipient@example.invalid');
    expect(() => emailNotificationPayloadSchema.parse({
      to: 'not-an-email',
      subject: '',
      text: 'Status update',
    })).toThrow();
  });
});

describe('createCustomRoleSchema', () => {
  it('requires at least one permission and uppercase role code', () => {
    expect(() =>
      createCustomRoleSchema.parse({
        code: 'custom_role',
        name: 'Custom Role',
        portalScope: PortalScope.COLLEGE,
        permissions: ['student:read'],
      }),
    ).toThrow();

    const ok = createCustomRoleSchema.parse({
      code: 'DEPT_REVIEWER',
      name: 'Department Reviewer',
      portalScope: PortalScope.COLLEGE,
      permissions: ['student:read'],
    });
    expect(ok.code).toBe('DEPT_REVIEWER');
  });
});

describe('supportAccessGrantSchema', () => {
  it('enforces bounded duration and justification reason', () => {
    expect(() =>
      supportAccessGrantSchema.parse({
        supportUserId: '11111111-1111-4111-8111-111111111111',
        institutionId: '22222222-2222-4222-8222-222222222222',
        reason: 'short',
        durationMinutes: 60,
      }),
    ).toThrow();
  });
});

describe('Phase 7 delivery schemas', () => {
  it('bounds QR challenge lifetime and requires a high entropy bearer token', () => {
    expect(() => checkInSchema.parse({ token: 'short' })).toThrow();
  });
  it('requires explicitly bounded verified hours for reviewer decisions', () => {
    expect(() => reviewStudentActivitySchema.parse({ decision: 'VERIFIED', reason: 'Reviewed evidence' })).toThrow();
    expect(reviewStudentActivitySchema.parse({ decision: 'VERIFIED', reason: 'Reviewed evidence', verifiedHours: 2 })).toMatchObject({ verifiedHours: 2 });
  });
});

describe('createActivityBankItemSchema', () => {
  it('keeps academic hour bounds configurable and defaults later credit review off', () => {
    const activity = createActivityBankItemSchema.parse({
      code: 'FIELD-01',
      title: 'Community field activity',
      activityType: 'FIELD',
      minimumHours: 2,
      maximumHours: 5,
    });
    expect(activity.eligibleForLaterAcademicReview).toBe(false);
    expect(activity.minimumHours).toBe(2);
  });

  it('rejects invalid code and reversed configured hour bounds', () => {
    expect(() => createActivityBankItemSchema.parse({
      code: 'bad code',
      title: 'Field activity',
      activityType: 'FIELD',
    })).toThrow();
    expect(() => createActivityBankItemSchema.parse({
      code: 'FIELD-02',
      title: 'Field activity',
      activityType: 'FIELD',
      minimumHours: 6,
      maximumHours: 2,
    })).toThrow();
  });

  it('requires a policy reference before enabling later academic review eligibility', () => {
    expect(() => createActivityBankItemSchema.parse({
      code: 'REVIEW-01',
      title: 'Reviewable learning activity',
      activityType: 'EXPERIENTIAL',
      eligibleForLaterAcademicReview: true,
    })).toThrow();
    expect(createActivityBankItemSchema.parse({
      code: 'REVIEW-02',
      title: 'Reviewable learning activity',
      activityType: 'EXPERIENTIAL',
      eligibleForLaterAcademicReview: true,
      eligibilityPolicyReference: 'College policy reference 2026-01',
    }).eligibleForLaterAcademicReview).toBe(true);
  });
});

describe('Phase 8 assessment schemas', () => {
  const rubricBase = {
    courseVersionId: '11111111-1111-4111-8111-111111111111',
    code: 'RUBRIC-01',
    title: 'Course assessment rubric',
    maximumMarks: 100,
    passMarks: 40,
    effectiveFrom: '2026-12-15T00:00:00.000Z',
  };

  it('accepts criterion marks that sum to the rubric maximum', () => {
    expect(createAssessmentRubricSchema.parse({
      ...rubricBase,
      criteria: [
        { code: 'ATTENDANCE', title: 'Attendance', maximumMarks: 20 },
        { code: 'PROJECT', title: 'Project', maximumMarks: 80 },
      ],
    }).maximumMarks).toBe(100);
  });

  it('rejects pass marks or criterion sums outside rubric limits', () => {
    expect(() => createAssessmentRubricSchema.parse({
      ...rubricBase,
      passMarks: 101,
      criteria: [{ code: 'PROJECT', title: 'Project', maximumMarks: 100 }],
    })).toThrow();
    expect(() => createAssessmentRubricSchema.parse({
      ...rubricBase,
      criteria: [{ code: 'PROJECT', title: 'Project', maximumMarks: 90 }],
    })).toThrow();
  });

  it('validates private evidence metadata hashes and assessment score structure', () => {
    expect(createEvidenceSubmissionSchema.parse({
      courseEnrolmentId: '22222222-2222-4222-8222-222222222222',
      title: 'Project report',
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      sha256: 'a'.repeat(64),
      storageKey: 'college-a/course/report-key',
    }).sha256).toBe('a'.repeat(64));
    expect(() => submitAssessmentSchema.parse({
      courseEnrolmentId: '22222222-2222-4222-8222-222222222222',
      rubricId: '33333333-3333-4333-8333-333333333333',
      criterionScores: [],
    })).toThrow();
  });
});

describe('Phase 9 credit and recognition schemas', () => {
  it('requires recognised credits for approval decisions', () => {
    expect(() => decideCreditRecognitionSchema.parse({
      decision: 'APPROVED',
      reasonCode: 'CREDIT_LIMIT_REACHED',
      reason: 'The recognition request requires an explicit credit value.',
    })).toThrow();
    expect(decideCreditRecognitionSchema.parse({
      decision: 'APPROVED',
      reasonCode: 'COURSE_EQUIVALENT',
      reason: 'The course outcome and assessment evidence match.',
      recognisedCredits: 4,
    }).recognisedCredits).toBe(4);
  });

  it('validates recognition, ledger and application inputs', () => {
    expect(submitCreditRecognitionSchema.parse({
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      sourceInstitutionId: '22222222-2222-4222-8222-222222222222',
      proposedCredits: 3,
      evidenceReference: 'provider-certificate-01',
    }).proposedCredits).toBe(3);
    expect(postCreditLedgerSchema.parse({
      studentEnrolmentId: '11111111-1111-4111-8111-111111111111',
      sourceReference: 'course-completion-01',
      creditValue: 3,
      status: 'CREDIT_APPROVED',
    }).status).toBe('CREDIT_APPROVED');
    expect(applyProgrammeCreditSchema.parse({
      ledgerEntryId: '33333333-3333-4333-8333-333333333333',
      curriculumVersionId: '44444444-4444-4444-8444-444444444444',
      requirementKey: 'MAJOR_CORE',
      appliedCredits: 3,
      reason: 'Mapped to an approved major requirement.',
    }).requirementKey).toBe('MAJOR_CORE');
  });

  it('rejects invalid reversal reasons', () => {
    expect(() => reverseCreditSchema.parse({
      ledgerEntryId: '33333333-3333-4333-8333-333333333333',
      reason: 'x',
    })).toThrow();
  });
});
