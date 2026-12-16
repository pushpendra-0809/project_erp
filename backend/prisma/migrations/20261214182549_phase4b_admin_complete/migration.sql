-- AlterTable
ALTER TABLE "AcademicEvent" ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PUBLISHED';

-- AlterTable
ALTER TABLE "FacultyAssignment" ADD COLUMN     "groupName" TEXT NOT NULL DEFAULT 'All',
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "FacultyProfile" ADD COLUMN     "designation" TEXT,
ADD COLUMN     "employmentType" TEXT NOT NULL DEFAULT 'FULL_TIME',
ADD COLUMN     "joiningDate" TEXT,
ADD COLUMN     "officeRoom" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "qualification" TEXT;

-- AlterTable
ALTER TABLE "Subject" ADD COLUMN     "branchCode" TEXT,
ADD COLUMN     "departmentCode" TEXT NOT NULL DEFAULT 'CSE',
ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "maxMarks" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN     "offeredSections" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "semester" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "subjectType" TEXT NOT NULL DEFAULT 'THEORY';

-- AlterTable
ALTER TABLE "TimetableSlot" ADD COLUMN     "groupName" TEXT NOT NULL DEFAULT 'All',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "versionId" TEXT;

-- CreateTable
CREATE TABLE "TimetableVersion" (
    "id" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "publishedByUserId" TEXT,
    "slotCount" INTEGER NOT NULL DEFAULT 0,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimetableVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Branch" (
    "id" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "durationYears" INTEGER NOT NULL DEFAULT 4,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Branch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademicSession" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startYear" INTEGER NOT NULL,
    "endYear" INTEGER NOT NULL,
    "term" TEXT NOT NULL DEFAULT 'ODD',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademicSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AcademicClass" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "departmentCode" TEXT NOT NULL,
    "branchCode" TEXT NOT NULL,
    "academicYear" INTEGER NOT NULL DEFAULT 2,
    "semester" INTEGER NOT NULL DEFAULT 3,
    "sectionCode" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "coordinatorFacultyId" TEXT,
    "room" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AcademicClass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassGroup" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StudentTransfer" (
    "id" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "fromSection" TEXT NOT NULL,
    "toSection" TEXT NOT NULL,
    "fromGroup" TEXT NOT NULL,
    "toGroup" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "transferredByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AttendanceCorrection" (
    "id" TEXT NOT NULL,
    "attendanceSummaryId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "previousPresent" INTEGER NOT NULL,
    "previousAbsent" INTEGER NOT NULL,
    "previousTotal" INTEGER NOT NULL,
    "previousExempt" INTEGER NOT NULL DEFAULT 0,
    "nextPresent" INTEGER NOT NULL,
    "nextAbsent" INTEGER NOT NULL,
    "nextTotal" INTEGER NOT NULL,
    "nextExempt" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL,
    "correctedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AttendanceCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");

-- CreateIndex
CREATE INDEX "Branch_departmentId_idx" ON "Branch"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Branch_departmentId_code_key" ON "Branch"("departmentId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "AcademicSession_name_term_key" ON "AcademicSession"("name", "term");

-- CreateIndex
CREATE INDEX "AcademicClass_departmentCode_idx" ON "AcademicClass"("departmentCode");

-- CreateIndex
CREATE UNIQUE INDEX "AcademicClass_sessionId_sectionCode_key" ON "AcademicClass"("sessionId", "sectionCode");

-- CreateIndex
CREATE UNIQUE INDEX "ClassGroup_classId_name_key" ON "ClassGroup"("classId", "name");

-- CreateIndex
CREATE INDEX "StudentTransfer_studentId_createdAt_idx" ON "StudentTransfer"("studentId", "createdAt");

-- CreateIndex
CREATE INDEX "AttendanceCorrection_attendanceSummaryId_createdAt_idx" ON "AttendanceCorrection"("attendanceSummaryId", "createdAt");

-- CreateIndex
CREATE INDEX "AttendanceCorrection_studentId_idx" ON "AttendanceCorrection"("studentId");

-- AddForeignKey
ALTER TABLE "Branch" ADD CONSTRAINT "Branch_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AcademicClass" ADD CONSTRAINT "AcademicClass_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AcademicSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClassGroup" ADD CONSTRAINT "ClassGroup_classId_fkey" FOREIGN KEY ("classId") REFERENCES "AcademicClass"("id") ON DELETE CASCADE ON UPDATE CASCADE;
