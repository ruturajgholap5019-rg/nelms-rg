-- CreateEnum
CREATE TYPE "ActivityLifecycleStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'ACTIVE', 'REJECTED', 'SUSPENDED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "ActivityBankItem" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityBankItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityBankVersion" (
    "id" TEXT NOT NULL,
    "activityBankItemId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "courseVersionId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "activityType" TEXT NOT NULL,
    "deliveryFormat" TEXT,
    "minimumHours" DECIMAL(8,2),
    "maximumHours" DECIMAL(8,2),
    "completionCriteria" TEXT,
    "participationMethod" TEXT,
    "eligibleForLaterAcademicReview" BOOLEAN NOT NULL DEFAULT false,
    "approvalReference" TEXT,
    "activeFrom" TIMESTAMP(3),
    "activeTo" TIMESTAMP(3),
    "status" "ActivityLifecycleStatus" NOT NULL DEFAULT 'DRAFT',
    "submittedAt" TIMESTAMP(3),
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "reviewReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActivityBankVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityOutcomeMapping" (
    "id" TEXT NOT NULL,
    "activityBankVersionId" TEXT NOT NULL,
    "learningOutcomeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityOutcomeMapping_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ActivityBankItem_institutionId_createdAt_idx" ON "ActivityBankItem"("institutionId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityBankItem_institutionId_code_key" ON "ActivityBankItem"("institutionId", "code");

-- CreateIndex
CREATE INDEX "ActivityBankVersion_activityBankItemId_status_versionNumber_idx" ON "ActivityBankVersion"("activityBankItemId", "status", "versionNumber");

-- CreateIndex
CREATE INDEX "ActivityBankVersion_courseVersionId_status_idx" ON "ActivityBankVersion"("courseVersionId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityBankVersion_activityBankItemId_versionNumber_key" ON "ActivityBankVersion"("activityBankItemId", "versionNumber");

-- CreateIndex
CREATE INDEX "ActivityOutcomeMapping_learningOutcomeId_idx" ON "ActivityOutcomeMapping"("learningOutcomeId");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityOutcomeMapping_activityBankVersionId_learningOutcom_key" ON "ActivityOutcomeMapping"("activityBankVersionId", "learningOutcomeId");

-- AddForeignKey
ALTER TABLE "ActivityBankItem" ADD CONSTRAINT "ActivityBankItem_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityBankVersion" ADD CONSTRAINT "ActivityBankVersion_activityBankItemId_fkey" FOREIGN KEY ("activityBankItemId") REFERENCES "ActivityBankItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityBankVersion" ADD CONSTRAINT "ActivityBankVersion_courseVersionId_fkey" FOREIGN KEY ("courseVersionId") REFERENCES "CourseVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityOutcomeMapping" ADD CONSTRAINT "ActivityOutcomeMapping_activityBankVersionId_fkey" FOREIGN KEY ("activityBankVersionId") REFERENCES "ActivityBankVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityOutcomeMapping" ADD CONSTRAINT "ActivityOutcomeMapping_learningOutcomeId_fkey" FOREIGN KEY ("learningOutcomeId") REFERENCES "LearningOutcome"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
