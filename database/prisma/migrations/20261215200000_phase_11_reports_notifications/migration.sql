CREATE TYPE "ReportExportType" AS ENUM ('INSTITUTION_OVERVIEW', 'ABC_APAAR_DATA_PRESENCE');

CREATE TYPE "ReportExportStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

ALTER TABLE "OutboxEvent"
ADD COLUMN "lockedAt" TIMESTAMP(3),
ADD COLUMN "lockedBy" TEXT;

CREATE INDEX "OutboxEvent_status_lockedAt_idx"
ON "OutboxEvent"("status", "lockedAt");

CREATE TABLE "ReportExport" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "requestedByUserId" TEXT NOT NULL,
  "reportType" "ReportExportType" NOT NULL,
  "status" "ReportExportStatus" NOT NULL DEFAULT 'PENDING',
  "outputCsv" TEXT,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "ReportExport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReportExport_institutionId_createdAt_idx"
ON "ReportExport"("institutionId", "createdAt");

CREATE INDEX "ReportExport_requestedByUserId_createdAt_idx"
ON "ReportExport"("requestedByUserId", "createdAt");

ALTER TABLE "ReportExport"
ADD CONSTRAINT "ReportExport_institutionId_fkey"
FOREIGN KEY ("institutionId") REFERENCES "Institution"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ReportExport"
ADD CONSTRAINT "ReportExport_requestedByUserId_fkey"
FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
