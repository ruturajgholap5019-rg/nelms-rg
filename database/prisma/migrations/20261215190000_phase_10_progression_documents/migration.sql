CREATE TYPE "LifecycleTransitionStatus" AS ENUM ('REQUESTED', 'APPROVED', 'RETURNED', 'REJECTED', 'COMPLETED', 'CANCELLED');
CREATE TYPE "GrievanceStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RETURNED', 'RESOLVED', 'REJECTED', 'CLOSED');
CREATE TYPE "DocumentType" AS ENUM ('COURSE_COMPLETION', 'ACTIVITY_PARTICIPATION', 'SEMESTER_STATEMENT', 'YEAR_PROGRESS', 'CREDIT_SUMMARY', 'CREDIT_RECOGNITION', 'TRANSFER_STATEMENT', 'DEGREE_ELIGIBILITY', 'DEGREE_CERTIFICATE');
CREATE TYPE "IssuedDocumentStatus" AS ENUM ('ISSUED', 'REISSUED', 'CANCELLED', 'REVOKED', 'EXPIRED');

CREATE TABLE "StudentLifecycleEvent" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "studentEnrolmentId" TEXT,
  "previousStatus" "StudentStatus",
  "newStatus" "StudentStatus" NOT NULL,
  "transition" "LifecycleTransitionStatus" NOT NULL DEFAULT 'APPROVED',
  "reasonCode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "policyReference" TEXT,
  "effectiveAt" TIMESTAMP(3) NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "requestId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentLifecycleEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProgressionRuleVersion" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "curriculumVersionId" TEXT,
  "versionNumber" INTEGER NOT NULL,
  "reference" TEXT NOT NULL,
  "minimumCredits" DOUBLE PRECISION,
  "maximumCredits" DOUBLE PRECISION,
  "permitsYearDown" BOOLEAN NOT NULL DEFAULT true,
  "permitsPromotion" BOOLEAN NOT NULL DEFAULT true,
  "requiresMandatoryClearance" BOOLEAN NOT NULL DEFAULT true,
  "effectiveFrom" TIMESTAMP(3) NOT NULL,
  "effectiveTo" TIMESTAMP(3),
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProgressionRuleVersion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProgressionDecision" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "studentEnrolmentId" TEXT NOT NULL,
  "ruleVersionId" TEXT,
  "decision" "LifecycleTransitionStatus" NOT NULL,
  "targetYearOfStudy" INTEGER,
  "targetSemester" INTEGER,
  "outstandingConditions" JSONB,
  "reasonCode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "effectiveAt" TIMESTAMP(3) NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProgressionDecision_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TransferRequest" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "currentInstitutionId" TEXT NOT NULL,
  "receivingInstitutionId" TEXT NOT NULL,
  "targetProgrammeId" TEXT,
  "status" "LifecycleTransitionStatus" NOT NULL DEFAULT 'REQUESTED',
  "reason" TEXT NOT NULL,
  "effectiveAt" TIMESTAMP(3),
  "submittedBy" TEXT NOT NULL,
  "reviewedBy" TEXT,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TransferRequest_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "TransferDecision" (
  "id" TEXT NOT NULL,
  "transferRequestId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "decision" "LifecycleTransitionStatus" NOT NULL,
  "reasonCode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "effectiveAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TransferDecision_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Grievance" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "subject" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" "GrievanceStatus" NOT NULL DEFAULT 'OPEN',
  "ownerUserId" TEXT,
  "dueAt" TIMESTAMP(3),
  "decision" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Grievance_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "GrievanceEvent" (
  "id" TEXT NOT NULL,
  "grievanceId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "status" "GrievanceStatus" NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GrievanceEvent_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentTemplate" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "documentType" "DocumentType" NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "templateReference" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DocumentTemplate_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "IssuedDocument" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "templateId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "documentType" "DocumentType" NOT NULL,
  "serialNumber" TEXT NOT NULL,
  "verificationHash" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "status" "IssuedDocumentStatus" NOT NULL DEFAULT 'ISSUED',
  "supersedesDocumentId" TEXT,
  "issuedBy" TEXT NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  "revokedReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IssuedDocument_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DocumentEvent" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "previousStatus" "IssuedDocumentStatus",
  "newStatus" "IssuedDocumentStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProgressionRuleVersion_institutionId_curriculumVersionId_versionNumber_key" ON "ProgressionRuleVersion"("institutionId", "curriculumVersionId", "versionNumber");
CREATE INDEX "ProgressionRuleVersion_institutionId_enabled_effectiveFrom_idx" ON "ProgressionRuleVersion"("institutionId", "enabled", "effectiveFrom");
CREATE INDEX "StudentLifecycleEvent_studentId_institutionId_createdAt_idx" ON "StudentLifecycleEvent"("studentId", "institutionId", "createdAt");
CREATE INDEX "ProgressionDecision_studentId_institutionId_createdAt_idx" ON "ProgressionDecision"("studentId", "institutionId", "createdAt");
CREATE INDEX "TransferRequest_studentId_status_idx" ON "TransferRequest"("studentId", "status");
CREATE UNIQUE INDEX "DocumentTemplate_institutionId_documentType_versionNumber_key" ON "DocumentTemplate"("institutionId", "documentType", "versionNumber");
CREATE UNIQUE INDEX "IssuedDocument_serialNumber_key" ON "IssuedDocument"("serialNumber");
CREATE UNIQUE INDEX "IssuedDocument_verificationHash_key" ON "IssuedDocument"("verificationHash");

ALTER TABLE "StudentLifecycleEvent" ADD CONSTRAINT "StudentLifecycleEvent_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StudentLifecycleEvent" ADD CONSTRAINT "StudentLifecycleEvent_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProgressionRuleVersion" ADD CONSTRAINT "ProgressionRuleVersion_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProgressionDecision" ADD CONSTRAINT "ProgressionDecision_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferRequest" ADD CONSTRAINT "TransferRequest_currentInstitutionId_fkey" FOREIGN KEY ("currentInstitutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferRequest" ADD CONSTRAINT "TransferRequest_receivingInstitutionId_fkey" FOREIGN KEY ("receivingInstitutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TransferDecision" ADD CONSTRAINT "TransferDecision_transferRequestId_fkey" FOREIGN KEY ("transferRequestId") REFERENCES "TransferRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grievance" ADD CONSTRAINT "Grievance_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Grievance" ADD CONSTRAINT "Grievance_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "GrievanceEvent" ADD CONSTRAINT "GrievanceEvent_grievanceId_fkey" FOREIGN KEY ("grievanceId") REFERENCES "Grievance"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentTemplate" ADD CONSTRAINT "DocumentTemplate_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IssuedDocument" ADD CONSTRAINT "IssuedDocument_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IssuedDocument" ADD CONSTRAINT "IssuedDocument_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocumentTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IssuedDocument" ADD CONSTRAINT "IssuedDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DocumentEvent" ADD CONSTRAINT "DocumentEvent_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "IssuedDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
