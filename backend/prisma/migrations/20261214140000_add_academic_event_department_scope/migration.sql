-- Phase 1C-E: Add nullable departmentScope to AcademicEvent for institution-wide vs department-scoped events
ALTER TABLE "AcademicEvent" ADD COLUMN IF NOT EXISTS "departmentScope" TEXT;

CREATE INDEX IF NOT EXISTS "AcademicEvent_departmentScope_eventDate_idx"
  ON "AcademicEvent"("departmentScope", "eventDate");
