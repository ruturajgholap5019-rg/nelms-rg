-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('PLANNED', 'OPEN', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "LearningSession" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "activityBankVersionId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'PLANNED',
    "room" TEXT,
    "meetingUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearningSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LearningSession_batchId_startsAt_idx" ON "LearningSession"("batchId", "startsAt");

-- CreateIndex
CREATE INDEX "LearningSession_activityBankVersionId_idx" ON "LearningSession"("activityBankVersionId");

-- CreateIndex
CREATE INDEX "LearningSession_status_startsAt_idx" ON "LearningSession"("status", "startsAt");

-- AddForeignKey
ALTER TABLE "LearningSession" ADD CONSTRAINT "LearningSession_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LearningSession" ADD CONSTRAINT "LearningSession_activityBankVersionId_fkey" FOREIGN KEY ("activityBankVersionId") REFERENCES "ActivityBankVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
