CREATE TABLE "AttendancePolicy" (
  "id" TEXT NOT NULL,
  "institutionId" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "reference" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "verifiedMinutesPerAttendance" INTEGER NOT NULL DEFAULT 0,
  "effectiveFrom" TIMESTAMP(3) NOT NULL,
  "effectiveTo" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdBy" TEXT NOT NULL,
  CONSTRAINT "AttendancePolicy_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendancePolicy_minutes_check" CHECK ("verifiedMinutesPerAttendance" >= 0)
);
CREATE UNIQUE INDEX "AttendancePolicy_institutionId_version_key" ON "AttendancePolicy"("institutionId", "version");
CREATE INDEX "AttendancePolicy_institutionId_enabled_effectiveFrom_idx" ON "AttendancePolicy"("institutionId", "enabled", "effectiveFrom");
ALTER TABLE "AttendancePolicy" ADD CONSTRAINT "AttendancePolicy_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AttendanceChallenge" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdBy" TEXT NOT NULL,
  CONSTRAINT "AttendanceChallenge_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AttendanceChallenge_tokenHash_key" ON "AttendanceChallenge"("tokenHash");
CREATE INDEX "AttendanceChallenge_sessionId_expiresAt_revokedAt_idx" ON "AttendanceChallenge"("sessionId", "expiresAt", "revokedAt");
ALTER TABLE "AttendanceChallenge" ADD CONSTRAINT "AttendanceChallenge_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AttendanceRecord" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "courseEnrolmentId" TEXT NOT NULL,
  "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verifiedMinutes" INTEGER NOT NULL DEFAULT 0,
  "policyReference" TEXT,
  "captureSource" TEXT NOT NULL DEFAULT 'QR',
  CONSTRAINT "AttendanceRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendanceRecord_verifiedMinutes_check" CHECK ("verifiedMinutes" >= 0)
);
CREATE UNIQUE INDEX "AttendanceRecord_sessionId_courseEnrolmentId_key" ON "AttendanceRecord"("sessionId", "courseEnrolmentId");
CREATE INDEX "AttendanceRecord_courseEnrolmentId_capturedAt_idx" ON "AttendanceRecord"("courseEnrolmentId", "capturedAt");
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AttendanceRecord" ADD CONSTRAINT "AttendanceRecord_courseEnrolmentId_fkey" FOREIGN KEY ("courseEnrolmentId") REFERENCES "CourseEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AttendanceEvent" (
  "id" TEXT NOT NULL,
  "attendanceRecordId" TEXT NOT NULL,
  "actorUserId" TEXT,
  "eventType" TEXT NOT NULL,
  "reason" TEXT,
  "previousValue" JSONB,
  "newValue" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AttendanceEvent_attendanceRecordId_createdAt_idx" ON "AttendanceEvent"("attendanceRecordId", "createdAt");
ALTER TABLE "AttendanceEvent" ADD CONSTRAINT "AttendanceEvent_attendanceRecordId_fkey" FOREIGN KEY ("attendanceRecordId") REFERENCES "AttendanceRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "StudentActivityLog" (
  "id" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "studentEnrolmentId" TEXT NOT NULL,
  "courseEnrolmentId" TEXT,
  "activityBankVersionId" TEXT NOT NULL,
  "claimedHours" DECIMAL(8,2) NOT NULL,
  "verifiedHours" DECIMAL(8,2),
  "narrative" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "reviewerUserId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentActivityLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StudentActivityLog_claimedHours_check" CHECK ("claimedHours" > 0),
  CONSTRAINT "StudentActivityLog_verifiedHours_check" CHECK ("verifiedHours" IS NULL OR "verifiedHours" >= 0)
);
CREATE INDEX "StudentActivityLog_studentId_createdAt_idx" ON "StudentActivityLog"("studentId", "createdAt");
CREATE INDEX "StudentActivityLog_status_reviewerUserId_idx" ON "StudentActivityLog"("status", "reviewerUserId");
ALTER TABLE "StudentActivityLog" ADD CONSTRAINT "StudentActivityLog_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StudentActivityLog" ADD CONSTRAINT "StudentActivityLog_studentEnrolmentId_fkey" FOREIGN KEY ("studentEnrolmentId") REFERENCES "StudentEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StudentActivityLog" ADD CONSTRAINT "StudentActivityLog_courseEnrolmentId_fkey" FOREIGN KEY ("courseEnrolmentId") REFERENCES "CourseEnrolment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StudentActivityLog" ADD CONSTRAINT "StudentActivityLog_activityBankVersionId_fkey" FOREIGN KEY ("activityBankVersionId") REFERENCES "ActivityBankVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ActivityReviewEvent" (
  "id" TEXT NOT NULL,
  "studentActivityLogId" TEXT NOT NULL,
  "actorUserId" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "verifiedHours" DECIMAL(8,2),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ActivityReviewEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ActivityReviewEvent_studentActivityLogId_createdAt_idx" ON "ActivityReviewEvent"("studentActivityLogId", "createdAt");
ALTER TABLE "ActivityReviewEvent" ADD CONSTRAINT "ActivityReviewEvent_studentActivityLogId_fkey" FOREIGN KEY ("studentActivityLogId") REFERENCES "StudentActivityLog"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
