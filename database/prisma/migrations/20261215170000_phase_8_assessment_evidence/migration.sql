-- Phase 8 assessment and evidence foundation.
CREATE TYPE "AssessmentRubricStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');
CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'RETURNED', 'ACCEPTED');
CREATE TYPE "EvidenceStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'RETURNED', 'REJECTED');
CREATE TYPE "AssessmentSubmissionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'MODERATION_REQUIRED', 'APPROVED', 'RETURNED', 'REJECTED');

CREATE TABLE "AssessmentRubric" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "courseVersionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "maximumMarks" DECIMAL(8,2) NOT NULL,
    "passMarks" DECIMAL(8,2) NOT NULL,
    "status" "AssessmentRubricStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AssessmentRubric_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RubricCriterion" (
    "id" TEXT NOT NULL,
    "rubricId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "maximumMarks" DECIMAL(8,2) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "RubricCriterion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "LearningJournalEntry" (
    "id" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "courseEnrolmentId" TEXT NOT NULL,
    "learningSessionId" TEXT,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedBy" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LearningJournalEntry_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EvidenceSubmission" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "studentEnrolmentId" TEXT NOT NULL,
    "courseEnrolmentId" TEXT NOT NULL,
    "journalEntryId" TEXT,
    "title" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "status" "EvidenceStatus" NOT NULL DEFAULT 'SUBMITTED',
    "submittedBy" TEXT NOT NULL,
    "reviewedBy" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EvidenceSubmission_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EvidenceReviewEvent" (
    "id" TEXT NOT NULL,
    "evidenceSubmissionId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "decision" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvidenceReviewEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AssessmentSubmission" (
    "id" TEXT NOT NULL,
    "courseEnrolmentId" TEXT NOT NULL,
    "rubricId" TEXT NOT NULL,
    "evaluatorUserId" TEXT NOT NULL,
    "totalScore" DECIMAL(8,2) NOT NULL,
    "feedback" TEXT,
    "status" "AssessmentSubmissionStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "moderatedBy" TEXT,
    "moderatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AssessmentSubmission_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CriterionScore" (
    "id" TEXT NOT NULL,
    "assessmentSubmissionId" TEXT NOT NULL,
    "criterionId" TEXT NOT NULL,
    "score" DECIMAL(8,2) NOT NULL,
    "feedback" TEXT,
    CONSTRAINT "CriterionScore_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AssessmentEvent" (
    "id" TEXT NOT NULL,
    "assessmentSubmissionId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "previousValue" JSONB,
    "newValue" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssessmentEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AssessmentRubric_institutionId_status_effectiveFrom_idx" ON "AssessmentRubric"("institutionId", "status", "effectiveFrom");
CREATE INDEX "AssessmentRubric_courseVersionId_status_idx" ON "AssessmentRubric"("courseVersionId", "status");
CREATE UNIQUE INDEX "AssessmentRubric_institutionId_courseVersionId_code_key" ON "AssessmentRubric"("institutionId", "courseVersionId", "code");
CREATE INDEX "RubricCriterion_rubricId_sortOrder_idx" ON "RubricCriterion"("rubricId", "sortOrder");
CREATE UNIQUE INDEX "RubricCriterion_rubricId_code_key" ON "RubricCriterion"("rubricId", "code");
CREATE INDEX "LearningJournalEntry_courseEnrolmentId_status_submittedAt_idx" ON "LearningJournalEntry"("courseEnrolmentId", "status", "submittedAt");
CREATE INDEX "LearningJournalEntry_studentEnrolmentId_createdAt_idx" ON "LearningJournalEntry"("studentEnrolmentId", "createdAt");
CREATE INDEX "EvidenceSubmission_institutionId_status_submittedAt_idx" ON "EvidenceSubmission"("institutionId", "status", "submittedAt");
CREATE INDEX "EvidenceSubmission_courseEnrolmentId_status_idx" ON "EvidenceSubmission"("courseEnrolmentId", "status");
CREATE UNIQUE INDEX "EvidenceSubmission_institutionId_sha256_courseEnrolmentId_key" ON "EvidenceSubmission"("institutionId", "sha256", "courseEnrolmentId");
CREATE INDEX "EvidenceReviewEvent_evidenceSubmissionId_createdAt_idx" ON "EvidenceReviewEvent"("evidenceSubmissionId", "createdAt");
CREATE INDEX "AssessmentSubmission_rubricId_status_submittedAt_idx" ON "AssessmentSubmission"("rubricId", "status", "submittedAt");
CREATE INDEX "AssessmentSubmission_evaluatorUserId_status_idx" ON "AssessmentSubmission"("evaluatorUserId", "status");
CREATE UNIQUE INDEX "AssessmentSubmission_courseEnrolmentId_rubricId_key" ON "AssessmentSubmission"("courseEnrolmentId", "rubricId");
CREATE INDEX "CriterionScore_criterionId_idx" ON "CriterionScore"("criterionId");
CREATE UNIQUE INDEX "CriterionScore_assessmentSubmissionId_criterionId_key" ON "CriterionScore"("assessmentSubmissionId", "criterionId");
CREATE INDEX "AssessmentEvent_assessmentSubmissionId_createdAt_idx" ON "AssessmentEvent"("assessmentSubmissionId", "createdAt");

ALTER TABLE "AssessmentRubric" ADD CONSTRAINT "AssessmentRubric_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssessmentRubric" ADD CONSTRAINT "AssessmentRubric_courseVersionId_fkey" FOREIGN KEY ("courseVersionId") REFERENCES "CourseVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RubricCriterion" ADD CONSTRAINT "RubricCriterion_rubricId_fkey" FOREIGN KEY ("rubricId") REFERENCES "AssessmentRubric"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningJournalEntry" ADD CONSTRAINT "LearningJournalEntry_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "StudentEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningJournalEntry" ADD CONSTRAINT "LearningJournalEntry_courseEnrolmentId_fkey" FOREIGN KEY ("courseEnrolmentId") REFERENCES "CourseEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "LearningJournalEntry" ADD CONSTRAINT "LearningJournalEntry_learningSessionId_fkey" FOREIGN KEY ("learningSessionId") REFERENCES "LearningSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "StudentEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_courseEnrolmentId_fkey" FOREIGN KEY ("courseEnrolmentId") REFERENCES "CourseEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceSubmission" ADD CONSTRAINT "EvidenceSubmission_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "LearningJournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "EvidenceReviewEvent" ADD CONSTRAINT "EvidenceReviewEvent_evidenceSubmissionId_fkey" FOREIGN KEY ("evidenceSubmissionId") REFERENCES "EvidenceSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssessmentSubmission" ADD CONSTRAINT "AssessmentSubmission_courseEnrolmentId_fkey" FOREIGN KEY ("courseEnrolmentId") REFERENCES "CourseEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssessmentSubmission" ADD CONSTRAINT "AssessmentSubmission_rubricId_fkey" FOREIGN KEY ("rubricId") REFERENCES "AssessmentRubric"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CriterionScore" ADD CONSTRAINT "CriterionScore_assessmentSubmissionId_fkey" FOREIGN KEY ("assessmentSubmissionId") REFERENCES "AssessmentSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CriterionScore" ADD CONSTRAINT "CriterionScore_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "RubricCriterion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AssessmentEvent" ADD CONSTRAINT "AssessmentEvent_assessmentSubmissionId_fkey" FOREIGN KEY ("assessmentSubmissionId") REFERENCES "AssessmentSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
