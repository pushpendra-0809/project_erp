-- Phase 1B: Role Expansion (SUPER_ADMIN, DEPARTMENT_ADMIN, departmentScope)
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SUPER_ADMIN';
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'DEPARTMENT_ADMIN';

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "departmentScope" TEXT;

CREATE INDEX IF NOT EXISTS "User_role_departmentScope_idx" ON "User"("role", "departmentScope");
