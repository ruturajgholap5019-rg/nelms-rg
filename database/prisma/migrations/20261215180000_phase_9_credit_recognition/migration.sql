CREATE TYPE "CreditLedgerStatus" AS ENUM ('ACTIVITY_SUBMITTED', 'EVIDENCE_VERIFIED', 'COURSE_COMPLETED', 'CREDIT_ELIGIBLE', 'CREDIT_RECOMMENDED', 'CREDIT_APPROVED', 'CREDIT_RECOGNISED', 'CREDIT_APPLIED', 'ABC_CONFIRMED', 'REJECTED', 'REVERSED', 'EXPIRED', 'SURPLUS');
CREATE TYPE "CreditRecognitionStatus" AS ENUM ('PENDING', 'IN_REVIEW', 'RETURNED', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'REVERSED');

CREATE TABLE "CreditRuleVersion" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "curriculumVersionId" TEXT,
  "categoryId" TEXT,
  "versionNumber" INTEGER NOT NULL,
  "reference" TEXT NOT NULL,
  "semesterMinCredits" DOUBLE PRECISION,
  "semesterMaxCredits" DOUBLE PRECISION,
  "categoryMinCredits" DOUBLE PRECISION,
  "categoryMaxCredits" DOUBLE PRECISION,
  "externalCreditMax" DOUBLE PRECISION,
  "effectiveFrom" TIMESTAMP(3) NOT NULL,
  "effectiveTo" TIMESTAMP(3),
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreditRuleVersion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CreditLedgerEntry" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "courseEnrolmentId" TEXT,
  "courseVersionId" TEXT,
  "recognitionRequestId" TEXT,
  "categoryId" TEXT,
  "sourceReference" TEXT NOT NULL,
  "creditValue" DECIMAL(8,2) NOT NULL,
  "status" "CreditLedgerStatus" NOT NULL,
  "isSurplus" BOOLEAN NOT NULL DEFAULT false,
  "programmeRequirementKey" TEXT,
  "academicYear" TEXT,
  "semester" INTEGER,
  "effectiveAt" TIMESTAMP(3) NOT NULL,
  "supersedesEntryId" TEXT,
  "reason" TEXT,
  "actorUserId" TEXT NOT NULL,
  "auditReference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditLedgerEntry_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CreditRecognitionRequest" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "sourceInstitutionId" TEXT NOT NULL,
  "homeInstitutionId" TEXT NOT NULL,
  "courseEnrolmentId" TEXT,
  "courseVersionId" TEXT,
  "proposedCredits" DECIMAL(8,2) NOT NULL,
  "evidenceReference" TEXT NOT NULL,
  "status" "CreditRecognitionStatus" NOT NULL DEFAULT 'PENDING',
  "reasonCode" TEXT,
  "reason" TEXT,
  "reviewedBy" TEXT,
  "submittedBy" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreditRecognitionRequest_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CreditRecognitionDecision" (
  "id" TEXT NOT NULL,
  "recognitionRequestId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "decision" "CreditRecognitionStatus" NOT NULL,
  "reasonCode" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CreditRecognitionDecision_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProgrammeCreditApplication" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "curriculumVersionId" TEXT NOT NULL,
  "ledgerEntryId" TEXT NOT NULL,
  "requirementKey" TEXT NOT NULL,
  "categoryId" TEXT,
  "appliedCredits" DECIMAL(8,2) NOT NULL,
  "academicYear" TEXT,
  "semester" INTEGER,
  "actorUserId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProgrammeCreditApplication_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CreditRuleVersion_institutionId_curriculumVersionId_categoryId_versionNumber_key" ON "CreditRuleVersion"("institutionId", "curriculumVersionId", "categoryId", "versionNumber");
CREATE INDEX "CreditRuleVersion_institutionId_enabled_effectiveFrom_idx" ON "CreditRuleVersion"("institutionId", "enabled", "effectiveFrom");
CREATE UNIQUE INDEX "CreditLedgerEntry_studentId_sourceReference_status_key" ON "CreditLedgerEntry"("studentId", "sourceReference", "status");
CREATE INDEX "CreditLedgerEntry_studentId_status_effectiveAt_idx" ON "CreditLedgerEntry"("studentId", "status", "effectiveAt");
CREATE INDEX "CreditLedgerEntry_institutionId_status_createdAt_idx" ON "CreditLedgerEntry"("institutionId", "status", "createdAt");
CREATE UNIQUE INDEX "CreditRecognitionRequest_studentId_sourceInstitutionId_courseVersionId_evidenceReference_key" ON "CreditRecognitionRequest"("studentId", "sourceInstitutionId", "courseVersionId", "evidenceReference");
CREATE INDEX "CreditRecognitionRequest_homeInstitutionId_status_submittedAt_idx" ON "CreditRecognitionRequest"("homeInstitutionId", "status", "submittedAt");
CREATE INDEX "CreditRecognitionDecision_recognitionRequestId_createdAt_idx" ON "CreditRecognitionDecision"("recognitionRequestId", "createdAt");
CREATE UNIQUE INDEX "ProgrammeCreditApplication_ledgerEntryId_curriculumVersionId_requirementKey_key" ON "ProgrammeCreditApplication"("ledgerEntryId", "curriculumVersionId", "requirementKey");
CREATE INDEX "ProgrammeCreditApplication_studentId_institutionId_curriculumVersionId_idx" ON "ProgrammeCreditApplication"("studentId", "institutionId", "curriculumVersionId");

ALTER TABLE "CreditRuleVersion" ADD CONSTRAINT "CreditRuleVersion_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditLedgerEntry" ADD CONSTRAINT "CreditLedgerEntry_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditLedgerEntry" ADD CONSTRAINT "CreditLedgerEntry_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditRecognitionRequest" ADD CONSTRAINT "CreditRecognitionRequest_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditRecognitionRequest" ADD CONSTRAINT "CreditRecognitionRequest_sourceInstitutionId_fkey" FOREIGN KEY ("sourceInstitutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditRecognitionRequest" ADD CONSTRAINT "CreditRecognitionRequest_homeInstitutionId_fkey" FOREIGN KEY ("homeInstitutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CreditRecognitionDecision" ADD CONSTRAINT "CreditRecognitionDecision_recognitionRequestId_fkey" FOREIGN KEY ("recognitionRequestId") REFERENCES "CreditRecognitionRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
