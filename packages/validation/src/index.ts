import {
  ActivityLifecycleStatus,
  DeliveryMode,
  InstitutionType,
  PortalScope,
  StudentIdentifierType,
} from '@nclms/types';
import { z } from 'zod';

export const institutionSlugSchema = z
  .string()
  .trim()
  .min(2, 'Institution code must be at least 2 characters')
  .max(48, 'Institution code must be at most 48 characters')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only');

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  sortBy: z.string().trim().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export const createInstitutionSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, 'Institution code must be uppercase alphanumeric'),
  slug: institutionSlugSchema,
  name: z.string().trim().min(3).max(160),
  type: z.nativeEnum(InstitutionType),
});

export const createCustomRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(48)
    .regex(/^[A-Z0-9_]+$/, 'Role code must be uppercase alphanumeric with underscores'),
  name: z.string().trim().min(3).max(80),
  portalScope: z.nativeEnum(PortalScope),
  permissions: z.array(z.string().trim().min(3)).min(1),
});

export const assignMembershipSchema = z.object({
  userId: z.string().uuid(),
  institutionId: z.string().uuid(),
  roleId: z.string().uuid(),
  scopeMetadata: z.record(z.unknown()).optional(),
});

export const supportAccessGrantSchema = z.object({
  supportUserId: z.string().uuid(),
  institutionId: z.string().uuid(),
  reason: z.string().trim().min(10).max(500),
  durationMinutes: z.coerce.number().int().min(15).max(480),
});

export const studentIdentifierInputSchema = z.object({
  type: z.nativeEnum(StudentIdentifierType),
  value: z.string().trim().min(2).max(64),
});

export const registerStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  dateOfBirth: z.coerce.date().optional(),
  email: z.string().trim().email().optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Invalid mobile number')
    .optional(),
  emergencyContact: z.string().trim().min(6).max(64).optional(),
  admissionYear: z.coerce.number().int().min(1990).max(2100),
  academicYear: z.string().trim().regex(/^\d{4}-\d{2,4}$/, 'Use format YYYY-YY or YYYY-YYYY'),
  yearOfStudy: z.coerce.number().int().min(1).max(8).default(1),
  semester: z.coerce.number().int().min(1).max(16).default(1),
  division: z.string().trim().max(16).optional(),
  rollNumber: z.string().trim().max(32).optional(),
  identifiers: z.array(studentIdentifierInputSchema).default([]),
});

export const bulkStudentImportSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  rows: z.array(z.record(z.unknown())).min(1).max(1000),
});

export const verifyStudentProfileSchema = z.object({
  decision: z.enum(['VERIFIED', 'RETURNED_FOR_CORRECTION', 'REJECTED']),
  reason: z.string().trim().min(5).max(500).optional(),
});

export const mergeStudentIdentitySchema = z.object({
  sourceStudentId: z.string().uuid(),
  targetStudentId: z.string().uuid(),
  reason: z.string().trim().min(10).max(500),
});

export const createAcademicYearSchema = z.object({
  code: z.string().trim().regex(/^\d{4}-\d{2,4}$/, 'Use format YYYY-YY or YYYY-YYYY'),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  isCurrent: z.boolean().default(false),
});

export const createProgrammeSchema = z.object({
  code: z.string().trim().min(2).max(24).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(3).max(160),
  discipline: z.string().trim().max(120).optional(),
  durationYears: z.coerce.number().int().min(1).max(8),
  totalSemesters: z.coerce.number().int().min(1).max(16),
});

export const createCurriculumVersionSchema = z.object({
  programmeId: z.string().uuid(),
  versionCode: z.string().trim().min(2).max(32),
  effectiveFrom: z.coerce.date(),
  totalRequiredCredits: z.coerce.number().positive(),
  semesterMinCredits: z.coerce.number().nonnegative().optional(),
  semesterMaxCredits: z.coerce.number().positive().optional(),
  categoryRequirements: z
    .array(
      z.object({
        categoryId: z.string().uuid(),
        minCredits: z.coerce.number().nonnegative(),
        maxCredits: z.coerce.number().positive().optional(),
      }),
    )
    .default([]),
});

export const createCourseCategorySchema = z.object({
  code: z.string().trim().min(2).max(24).regex(/^[A-Z0-9_-]+$/),
  name: z.string().trim().min(2).max(100),
  isCreditBearing: z.boolean().default(true),
  isActivityOnly: z.boolean().default(false),
});

export const createCourseProposalSchema = z.object({
  categoryId: z.string().uuid(),
  code: z.string().trim().min(2).max(24).regex(/^[A-Z0-9_-]+$/),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().max(2000).optional(),
  proposedCredits: z.coerce.number().nonnegative().max(40),
  theoryHours: z.coerce.number().nonnegative().default(0),
  practicalHours: z.coerce.number().nonnegative().default(0),
  experientialHours: z.coerce.number().nonnegative().default(0),
  deliveryMode: z.nativeEnum(DeliveryMode).default(DeliveryMode.IN_PERSON),
  learningOutcomes: z
    .array(
      z.object({
        code: z.string().trim().min(1).max(24),
        description: z.string().trim().min(5).max(500),
      }),
    )
    .min(1),
});

export const reviewCourseVersionSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED_FOR_CORRECTION', 'REJECTED', 'SUSPENDED']),
  approvedCredits: z.coerce.number().nonnegative().max(40).optional(),
  reason: z.string().trim().min(5).max(500).optional(),
});

export const createCourseOfferingSchema = z.object({
  courseVersionId: z.string().uuid(),
  academicYearId: z.string().uuid(),
  semester: z.coerce.number().int().min(1).max(16),
  capacity: z.coerce.number().int().min(1).max(5000),
  requiresApproval: z.boolean().default(false),
  scheduleSlot: z.string().trim().max(64).optional(),
  isPublished: z.boolean().default(false),
});

export const createBatchSchema = z.object({
  courseOfferingId: z.string().uuid(),
  code: z.string().trim().min(2).max(24).regex(/^[A-Z0-9_-]+$/),
  capacity: z.coerce.number().int().min(1).max(1000),
  scheduleSlot: z.string().trim().max(64).optional(),
  trainerUserId: z.string().uuid().optional(),
  evaluatorUserId: z.string().uuid().optional(),
});

export const selectCourseSchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  courseOfferingId: z.string().uuid(),
});

export const allocateBatchSchema = z.object({
  courseEnrolmentId: z.string().uuid(),
  batchId: z.string().uuid(),
  reason: z.string().trim().min(5).max(500).optional(),
});

const activityBankVersionFieldsSchema = z.object({
  courseVersionId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(5000).nullable().optional(),
  activityType: z.string().trim().min(2).max(80),
  deliveryFormat: z.string().trim().min(2).max(40).nullable().optional(),
  minimumHours: z.number().finite().nonnegative().max(999999.99).nullable().optional(),
  maximumHours: z.number().finite().nonnegative().max(999999.99).nullable().optional(),
  completionCriteria: z.string().trim().max(2000).nullable().optional(),
  participationMethod: z.string().trim().max(120).nullable().optional(),
  eligibleForLaterAcademicReview: z.boolean().default(false),
  eligibilityPolicyReference: z.string().trim().min(2).max(160).nullable().optional(),
  approvalReference: z.string().trim().max(160).nullable().optional(),
  activeFrom: z.coerce.date().nullable().optional(),
  activeTo: z.coerce.date().nullable().optional(),
});

function validateActivityHours(
  value: {
    minimumHours?: number | null;
    maximumHours?: number | null;
    eligibleForLaterAcademicReview?: boolean;
    eligibilityPolicyReference?: string | null;
  },
  context: z.RefinementCtx,
) {
  if (
    value.minimumHours != null &&
    value.maximumHours != null &&
    value.minimumHours > value.maximumHours
  ) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maximumHours'], message: 'maximumHours must be greater than or equal to minimumHours' });
  }
  if (value.eligibleForLaterAcademicReview && !value.eligibilityPolicyReference?.trim()) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['eligibilityPolicyReference'], message: 'A policy reference is required for later academic review eligibility' });
  }
}

export const createActivityBankItemSchema = z.object({
  code: z.string().trim().min(2).max(32).regex(/^[A-Z0-9_-]+$/),
  ...activityBankVersionFieldsSchema.shape,
}).superRefine(validateActivityHours);

export const createActivityBankVersionSchema = activityBankVersionFieldsSchema.superRefine(
  validateActivityHours,
);

export const updateActivityBankVersionSchema = activityBankVersionFieldsSchema.partial();

export const reviewActivityBankVersionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reason: z.string().trim().min(5).max(500).optional(),
});

export const activityOutcomeMappingSchema = z.object({
  learningOutcomeId: z.string().uuid(),
});

export const activityReasonSchema = z.object({
  reason: z.string().trim().min(5).max(500),
});

export const activityBankQuerySchema = z.object({
  status: z.nativeEnum(ActivityLifecycleStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const learningSessionFieldsSchema = z.object({
  batchId: z.string().uuid(),
  activityBankVersionId: z.string().uuid().optional(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(2000).optional(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  room: z.string().trim().max(160).optional(),
  meetingUrl: z.string().trim().url().max(500).optional(),
});

export const createLearningSessionSchema = learningSessionFieldsSchema.superRefine((value, context) => {
  if (value.endsAt <= value.startsAt) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endsAt'], message: 'endsAt must be after startsAt' });
  }
});

export const updateLearningSessionSchema = learningSessionFieldsSchema
  .omit({ batchId: true })
  .partial()
  .extend({ status: z.enum(['PLANNED', 'OPEN', 'COMPLETED', 'CANCELLED']).optional() })
  .superRefine((value, context) => {
    if (value.startsAt && value.endsAt && value.endsAt <= value.startsAt) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['endsAt'], message: 'endsAt must be after startsAt' });
    }
    if (value.startsAt && !value.endsAt || value.endsAt && !value.startsAt) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['endsAt'], message: 'startsAt and endsAt must be updated together' });
    }
  });

export const learningSessionQuerySchema = z.object({
  batchId: z.string().uuid().optional(),
  status: z.enum(['PLANNED', 'OPEN', 'COMPLETED', 'CANCELLED']).optional(),
});

export const studentIdentityLinkSchema = z.object({ enrolmentId: z.string().uuid() });
export const issueAttendanceChallengeSchema = z.object({
  expiresInSeconds: z.coerce.number().int().min(30).max(300).default(90),
});
export const checkInSchema = z.object({ token: z.string().min(32).max(256) });
export const submitStudentActivitySchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  courseEnrolmentId: z.string().uuid().optional(),
  activityBankVersionId: z.string().uuid(),
  claimedHours: z.coerce.number().positive().max(10000),
  narrative: z.string().trim().min(20).max(5000),
});
export const reviewStudentActivitySchema = z.object({
  decision: z.enum(['VERIFIED', 'RETURNED', 'REJECTED']),
  reason: z.string().trim().min(5).max(1000),
  verifiedHours: z.coerce.number().min(0).max(10000).optional(),
}).superRefine((value, context) => {
  if (value.decision === 'VERIFIED' && value.verifiedHours === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['verifiedHours'], message: 'Verified hours are required for verification' });
  }
  if (value.decision !== 'VERIFIED' && value.verifiedHours !== undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['verifiedHours'], message: 'Verified hours are only valid for verification' });
  }
});

export const createAssessmentRubricSchema = z.object({
  courseVersionId: z.string().uuid(),
  code: z.string().trim().min(2).max(32).regex(/^[A-Z0-9_-]+$/),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(3000).optional(),
  maximumMarks: z.coerce.number().positive().max(10000),
  passMarks: z.coerce.number().min(0).max(10000),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().optional(),
  criteria: z.array(z.object({
    code: z.string().trim().min(2).max(32).regex(/^[A-Z0-9_-]+$/),
    title: z.string().trim().min(3).max(160),
    description: z.string().trim().max(2000).optional(),
    maximumMarks: z.coerce.number().positive().max(10000),
    sortOrder: z.coerce.number().int().min(0).max(1000).default(0),
  })).min(1).max(100),
}).superRefine((value, context) => {
  if (value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['effectiveTo'], message: 'effectiveTo must be after effectiveFrom' });
  }
  if (value.passMarks > value.maximumMarks) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['passMarks'], message: 'passMarks cannot exceed maximumMarks' });
  }
  const criterionTotal = value.criteria.reduce((total, criterion) => total + criterion.maximumMarks, 0);
  if (criterionTotal !== value.maximumMarks) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['criteria'], message: 'Criterion marks must sum to maximumMarks' });
  }
});

export const createJournalEntrySchema = z.object({
  courseEnrolmentId: z.string().uuid(),
  learningSessionId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(20).max(10000),
  submit: z.boolean().optional().default(false),
});

export const createEvidenceSubmissionSchema = z.object({
  courseEnrolmentId: z.string().uuid(),
  journalEntryId: z.string().uuid().optional(),
  title: z.string().trim().min(3).max(160),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().regex(/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/i),
  sizeBytes: z.coerce.number().int().positive().max(100 * 1024 * 1024),
  sha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/),
  storageKey: z.string().trim().min(8).max(500),
});

export const reviewEvidenceSubmissionSchema = z.object({
  decision: z.enum(['VERIFIED', 'UNDER_REVIEW', 'RETURNED', 'REJECTED']),
  reason: z.string().trim().min(5).max(1000),
});

export const submitAssessmentSchema = z.object({
  courseEnrolmentId: z.string().uuid(),
  rubricId: z.string().uuid(),
  feedback: z.string().trim().max(5000).optional(),
  criterionScores: z.array(z.object({
    criterionId: z.string().uuid(),
    score: z.coerce.number().min(0).max(10000),
    feedback: z.string().trim().max(2000).optional(),
  })).min(1).max(100),
});

export const moderateAssessmentSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED', 'REJECTED']),
  reason: z.string().trim().min(5).max(1000),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;
export type CreateInstitutionInput = z.infer<typeof createInstitutionSchema>;
export type CreateCustomRoleInput = z.infer<typeof createCustomRoleSchema>;
export type AssignMembershipInput = z.infer<typeof assignMembershipSchema>;
export type SupportAccessGrantInput = z.infer<typeof supportAccessGrantSchema>;
export type RegisterStudentInput = z.infer<typeof registerStudentSchema>;
export type BulkStudentImportInput = z.infer<typeof bulkStudentImportSchema>;
export type VerifyStudentProfileInput = z.infer<typeof verifyStudentProfileSchema>;
export type MergeStudentIdentityInput = z.infer<typeof mergeStudentIdentitySchema>;
export type CreateAcademicYearInput = z.infer<typeof createAcademicYearSchema>;
export type CreateProgrammeInput = z.infer<typeof createProgrammeSchema>;
export type CreateCurriculumVersionInput = z.infer<typeof createCurriculumVersionSchema>;
export type CreateCourseCategoryInput = z.infer<typeof createCourseCategorySchema>;
export type CreateCourseProposalInput = z.infer<typeof createCourseProposalSchema>;
export type ReviewCourseVersionInput = z.infer<typeof reviewCourseVersionSchema>;
export type CreateCourseOfferingInput = z.infer<typeof createCourseOfferingSchema>;
export type CreateBatchInput = z.infer<typeof createBatchSchema>;
export type SelectCourseInput = z.infer<typeof selectCourseSchema>;
export type AllocateBatchInput = z.infer<typeof allocateBatchSchema>;
export type CreateActivityBankItemInput = z.input<typeof createActivityBankItemSchema>;
export type CreateActivityBankVersionInput = z.input<typeof createActivityBankVersionSchema>;
export type UpdateActivityBankVersionInput = z.input<typeof updateActivityBankVersionSchema>;
export type ReviewActivityBankVersionInput = z.input<typeof reviewActivityBankVersionSchema>;
export type ActivityOutcomeMappingInput = z.input<typeof activityOutcomeMappingSchema>;
export type ActivityReasonInput = z.input<typeof activityReasonSchema>;
export type ActivityBankQuery = z.input<typeof activityBankQuerySchema>;
export type CreateLearningSessionInput = z.input<typeof createLearningSessionSchema>;
export type UpdateLearningSessionInput = z.input<typeof updateLearningSessionSchema>;
export type LearningSessionQuery = z.input<typeof learningSessionQuerySchema>;
export type StudentIdentityLinkInput = z.infer<typeof studentIdentityLinkSchema>;
export type IssueAttendanceChallengeInput = z.input<typeof issueAttendanceChallengeSchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
export type SubmitStudentActivityInput = z.infer<typeof submitStudentActivitySchema>;
export type ReviewStudentActivityInput = z.infer<typeof reviewStudentActivitySchema>;
export type CreateAssessmentRubricInput = z.input<typeof createAssessmentRubricSchema>;
export type CreateJournalEntryInput = z.input<typeof createJournalEntrySchema>;
export type CreateEvidenceSubmissionInput = z.input<typeof createEvidenceSubmissionSchema>;
export type ReviewEvidenceSubmissionInput = z.input<typeof reviewEvidenceSubmissionSchema>;
export type SubmitAssessmentInput = z.input<typeof submitAssessmentSchema>;
export type ModerateAssessmentInput = z.input<typeof moderateAssessmentSchema>;
export const submitCreditRecognitionSchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  sourceInstitutionId: z.string().uuid(),
  courseEnrolmentId: z.string().uuid().optional(),
  courseVersionId: z.string().uuid().optional(),
  proposedCredits: z.coerce.number().positive().max(10000),
  evidenceReference: z.string().trim().min(3).max(500),
});
export const decideCreditRecognitionSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED', 'REJECTED', 'WITHDRAWN']),
  reasonCode: z.string().trim().regex(/^[A-Z][A-Z0-9_-]{2,49}$/),
  reason: z.string().trim().min(5).max(1000),
  recognisedCredits: z.coerce.number().positive().max(10000).optional(),
}).superRefine((value, context) => {
  if (value.decision === 'APPROVED' && value.recognisedCredits === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['recognisedCredits'], message: 'recognisedCredits is required for approval' });
  }
  if (value.decision !== 'APPROVED' && value.recognisedCredits !== undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['recognisedCredits'], message: 'recognisedCredits is only valid for approval' });
  }
});
export const postCreditLedgerSchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  courseEnrolmentId: z.string().uuid().optional(),
  courseVersionId: z.string().uuid().optional(),
  sourceReference: z.string().trim().min(3).max(500),
  creditValue: z.coerce.number().positive().max(10000),
  status: z.enum(['ACTIVITY_SUBMITTED', 'EVIDENCE_VERIFIED', 'COURSE_COMPLETED', 'CREDIT_ELIGIBLE', 'CREDIT_RECOMMENDED', 'CREDIT_APPROVED', 'CREDIT_RECOGNISED', 'CREDIT_APPLIED', 'ABC_CONFIRMED', 'SURPLUS']),
  categoryId: z.string().uuid().optional(),
  academicYear: z.string().trim().max(20).optional(),
  semester: z.coerce.number().int().min(1).max(20).optional(),
  reason: z.string().trim().max(1000).optional(),
});
export const applyProgrammeCreditSchema = z.object({
  ledgerEntryId: z.string().uuid(),
  curriculumVersionId: z.string().uuid(),
  requirementKey: z.string().trim().min(2).max(100),
  categoryId: z.string().uuid().optional(),
  appliedCredits: z.coerce.number().positive().max(10000),
  academicYear: z.string().trim().max(20).optional(),
  semester: z.coerce.number().int().min(1).max(20).optional(),
  reason: z.string().trim().min(5).max(1000),
});
export const reverseCreditSchema = z.object({
  ledgerEntryId: z.string().uuid(),
  reason: z.string().trim().min(5).max(1000),
});
export const createCreditRuleSchema = z.object({
  curriculumVersionId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  reference: z.string().trim().min(3).max(500),
  semesterMinCredits: z.coerce.number().min(0).max(10000).optional(),
  semesterMaxCredits: z.coerce.number().min(0).max(10000).optional(),
  categoryMinCredits: z.coerce.number().min(0).max(10000).optional(),
  categoryMaxCredits: z.coerce.number().min(0).max(10000).optional(),
  externalCreditMax: z.coerce.number().min(0).max(10000).optional(),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().optional(),
}).superRefine((value, context) => {
  if (value.semesterMaxCredits !== undefined && value.semesterMinCredits !== undefined && value.semesterMaxCredits < value.semesterMinCredits) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['semesterMaxCredits'], message: 'semesterMaxCredits cannot be below semesterMinCredits' });
  }
  if (value.categoryMaxCredits !== undefined && value.categoryMinCredits !== undefined && value.categoryMaxCredits < value.categoryMinCredits) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['categoryMaxCredits'], message: 'categoryMaxCredits cannot be below categoryMinCredits' });
  }
  if (value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['effectiveTo'], message: 'effectiveTo must be after effectiveFrom' });
  }
});
export type SubmitCreditRecognitionInput = z.input<typeof submitCreditRecognitionSchema>;
export type DecideCreditRecognitionInput = z.input<typeof decideCreditRecognitionSchema>;
export type PostCreditLedgerInput = z.input<typeof postCreditLedgerSchema>;
export type ApplyProgrammeCreditInput = z.input<typeof applyProgrammeCreditSchema>;
export type ReverseCreditInput = z.input<typeof reverseCreditSchema>;
export type CreateCreditRuleInput = z.input<typeof createCreditRuleSchema>;
export type CreateProgressionRuleInput = z.input<typeof createProgressionRuleSchema>;
export type DecideProgressionInput = z.input<typeof decideProgressionSchema>;
export type CreateTransferRequestInput = z.input<typeof createTransferRequestSchema>;
export type DecideTransferInput = z.input<typeof decideTransferSchema>;
export type CreateGrievanceInput = z.input<typeof createGrievanceSchema>;
export type UpdateGrievanceInput = z.input<typeof updateGrievanceSchema>;
export type CreateDocumentTemplateInput = z.input<typeof createDocumentTemplateSchema>;
export type IssueDocumentInput = z.input<typeof issueDocumentSchema>;
export type RevokeDocumentInput = z.input<typeof revokeDocumentSchema>;
export const createProgressionRuleSchema = z.object({
  curriculumVersionId: z.string().uuid().optional(),
  reference: z.string().trim().min(3).max(500),
  minimumCredits: z.coerce.number().min(0).max(10000).optional(),
  maximumCredits: z.coerce.number().min(0).max(10000).optional(),
  permitsYearDown: z.boolean().optional().default(true),
  permitsPromotion: z.boolean().optional().default(true),
  requiresMandatoryClearance: z.boolean().optional().default(true),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().optional(),
}).superRefine((value, context) => {
  if (value.maximumCredits !== undefined && value.minimumCredits !== undefined && value.maximumCredits < value.minimumCredits) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['maximumCredits'], message: 'maximumCredits cannot be below minimumCredits' });
  }
  if (value.effectiveTo && value.effectiveTo <= value.effectiveFrom) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['effectiveTo'], message: 'effectiveTo must be after effectiveFrom' });
  }
});
export const decideProgressionSchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  decision: z.enum(['APPROVED', 'RETURNED', 'REJECTED', 'COMPLETED']),
  targetYearOfStudy: z.coerce.number().int().min(1).max(20).optional(),
  targetSemester: z.coerce.number().int().min(1).max(40).optional(),
  outstandingConditions: z.array(z.string().trim().min(2).max(500)).optional(),
  reasonCode: z.string().trim().regex(/^[A-Z][A-Z0-9_-]{2,49}$/),
  reason: z.string().trim().min(5).max(1000),
  effectiveAt: z.coerce.date().optional(),
});
export const createTransferRequestSchema = z.object({
  receivingInstitutionId: z.string().uuid(),
  targetProgrammeId: z.string().uuid().optional(),
  reason: z.string().trim().min(5).max(1000),
});
export const decideTransferSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED', 'REJECTED', 'CANCELLED']),
  reasonCode: z.string().trim().regex(/^[A-Z][A-Z0-9_-]{2,49}$/),
  reason: z.string().trim().min(5).max(1000),
  effectiveAt: z.coerce.date().optional(),
});
export const createGrievanceSchema = z.object({
  category: z.string().trim().min(3).max(100),
  subject: z.string().trim().min(3).max(160),
  description: z.string().trim().min(20).max(5000),
  dueAt: z.coerce.date().optional(),
});
export const updateGrievanceSchema = z.object({
  status: z.enum(['IN_REVIEW', 'RETURNED', 'RESOLVED', 'REJECTED', 'CLOSED']),
  decision: z.string().trim().max(1000).optional(),
  reason: z.string().trim().min(5).max(1000),
});
export const createDocumentTemplateSchema = z.object({
  documentType: z.enum(['COURSE_COMPLETION', 'ACTIVITY_PARTICIPATION', 'SEMESTER_STATEMENT', 'YEAR_PROGRESS', 'CREDIT_SUMMARY', 'CREDIT_RECOGNITION', 'TRANSFER_STATEMENT', 'DEGREE_ELIGIBILITY', 'DEGREE_CERTIFICATE']),
  title: z.string().trim().min(3).max(160),
  templateReference: z.string().trim().min(3).max(500),
});
export const issueDocumentSchema = z.object({
  studentEnrolmentId: z.string().uuid(),
  templateId: z.string().uuid(),
  snapshot: z.record(z.unknown()),
  documentType: z.enum(['COURSE_COMPLETION', 'ACTIVITY_PARTICIPATION', 'SEMESTER_STATEMENT', 'YEAR_PROGRESS', 'CREDIT_SUMMARY', 'CREDIT_RECOGNITION', 'TRANSFER_STATEMENT', 'DEGREE_ELIGIBILITY', 'DEGREE_CERTIFICATE']),
  supersedesDocumentId: z.string().uuid().optional(),
});
export const revokeDocumentSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
});
export const createReportExportSchema = z.object({
  reportType: z.enum(['INSTITUTION_OVERVIEW', 'ABC_APAAR_DATA_PRESENCE']),
});
export const reportSnapshotSchema = z.object({
  generatedAt: z.string().datetime(),
  institutionName: z.string(),
  overview: z.object({
    currentEnrolments: z.number().int().nonnegative(),
    currentStudents: z.number().int().nonnegative(),
    attendanceRecords: z.number().int().nonnegative(),
    activityLogs: z.number().int().nonnegative(),
    creditLedgerByStatus: z.record(z.number().int().nonnegative()),
  }),
  abcApaarDataPresence: z.object({
    currentStudents: z.number().int().nonnegative(),
    studentsWithApaarId: z.number().int().nonnegative(),
    studentsMissingApaarId: z.number().int().nonnegative(),
    studentsWithAbcAccountReference: z.number().int().nonnegative(),
    studentsMissingAbcAccountReference: z.number().int().nonnegative(),
    interpretation: z.string(),
  }),
});
export const emailNotificationPayloadSchema = z.object({
  to: z.string().trim().email().max(254),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(10000),
});
export type CreateReportExportInput = z.input<typeof createReportExportSchema>;
export type ReportSnapshot = z.infer<typeof reportSnapshotSchema>;
export type EmailNotificationPayload = z.infer<typeof emailNotificationPayloadSchema>;
