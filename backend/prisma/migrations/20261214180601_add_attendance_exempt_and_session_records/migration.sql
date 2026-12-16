-- CreateEnum
CREATE TYPE "AttendanceRecordStatus" AS ENUM ('PRESENT', 'ABSENT', 'EXEMPT');

-- AlterTable
ALTER TABLE "AttendanceSummary" ADD COLUMN     "exempt" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "AttendanceSessionRecord" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "status" "AttendanceRecordStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceSessionRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AttendanceSessionRecord_studentId_idx" ON "AttendanceSessionRecord"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "AttendanceSessionRecord_sessionId_studentId_key" ON "AttendanceSessionRecord"("sessionId", "studentId");

-- CreateIndex
CREATE INDEX "AttendanceSession_facultyId_sessionDate_idx" ON "AttendanceSession"("facultyId", "sessionDate");

-- AddForeignKey
ALTER TABLE "AttendanceSessionRecord" ADD CONSTRAINT "AttendanceSessionRecord_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AttendanceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttendanceSessionRecord" ADD CONSTRAINT "AttendanceSessionRecord_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
