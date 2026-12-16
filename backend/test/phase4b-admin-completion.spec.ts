import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AdminOperationsService } from '../src/admin/admin-operations.service';
import { AdminController } from '../src/admin/admin.controller';
import { AdminService } from '../src/admin/admin.service';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 4B: Admin Backend Completion & Security Remediation', () => {
  const superAdmin = {
    userId: 'super-1',
    email: 'superadmin@abes.ac.in',
    role: Role.SUPER_ADMIN,
    departmentScope: null,
  };
  const cseAdmin = {
    userId: 'dept-cse-1',
    email: 'deptadmin.cse@abes.ac.in',
    role: Role.DEPARTMENT_ADMIN,
    departmentScope: 'CSE',
  };

  describe('Controller RBAC guards', () => {
    it('restricts departments, sessions, timetable mutations, and calendar mutations to ADMIN / SUPER_ADMIN', () => {
      const guard = new RolesGuard(new Reflector());
      const restrictedHandlers = [
        AdminController.prototype.createDepartment,
        AdminController.prototype.createBranch,
        AdminController.prototype.createAcademicSession,
        AdminController.prototype.createTimetableSlot,
        AdminController.prototype.publishTimetable,
        AdminController.prototype.createCalendarEvent,
        AdminController.prototype.updateCalendarEvent,
        AdminController.prototype.setCalendarEventStatus,
        AdminController.prototype.deleteCalendarEvent,
      ];

      for (const handler of restrictedHandlers) {
        const roles = Reflect.getMetadata(ROLES_KEY, handler) as Role[];
        expect(roles).toEqual(expect.arrayContaining([Role.ADMIN, Role.SUPER_ADMIN]));
        expect(roles).not.toContain(Role.DEPARTMENT_ADMIN);

        const deptCtx = {
          getHandler: () => handler,
          getClass: () => AdminController,
          switchToHttp: () => ({
            getRequest: () => ({ session: { user: cseAdmin } }),
          }),
        } as never;
        expect(() => guard.canActivate(deptCtx)).toThrow(ForbiddenException);
      }
    });
  });

  describe('Department Admin cross-department & governance restrictions', () => {
    it('blocks Department Admin from creating departments, sessions, or timetable slots', async () => {
      const ops = new AdminOperationsService({} as PrismaService);

      await expect(
        ops.createDepartment(cseAdmin, { code: 'IT', name: 'IT' }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.createAcademicSession(cseAdmin, {
          name: '2027-28',
          startYear: 2027,
          endYear: 2028,
          term: 'ODD',
          startDate: '2027-08-01',
          endDate: '2027-12-31',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.publishTimetable(cseAdmin, { label: 'v1' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks Department Admin from modifying another department class, faculty, student, or attendance', async () => {
      const prisma = {
        academicClass: {
          findUnique: jest.fn().mockResolvedValue({ id: 'c-it', departmentCode: 'IT' }),
        },
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'f-it',
            employeeCode: 'FAC-IT',
            department: 'Information Technology',
          }),
        },
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 's-it',
            rollNumber: '2025IT001',
            section: 'IT-A',
          }),
        },
        attendanceSummary: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'att-it',
            student: { section: 'IT-A', rollNumber: '2025IT001' },
            subject: { code: '25IT101' },
          }),
        },
      } as unknown as PrismaService;

      const ops = new AdminOperationsService(prisma);

      await expect(
        ops.updateClass(cseAdmin, 'c-it', { displayName: 'IT-A' }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.updateFaculty(cseAdmin, 'f-it', { fullName: 'Changed' }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.transferStudent(cseAdmin, 's-it', {
          toSection: 'CSE-XX',
          reason: 'Invalid cross-dept',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.correctAttendance(cseAdmin, 'att-it', {
          present: 10,
          absent: 0,
          reason: 'Cross dept',
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Timetable conflict detection', () => {
    it('rejects faculty, room, and All-vs-group conflicts with ConflictException', async () => {
      const prisma = {
        subject: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
        },
        timetableSlot: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'slot-1',
              section: 'CSE-XX',
              groupName: 'All',
              dayOfWeek: 'Monday',
              periodNumber: 1,
              facultyName: 'Faculty A',
              room: 'AB-101',
            },
          ]),
        },
      } as unknown as PrismaService;

      const ops = new AdminOperationsService(prisma);

      // Faculty overlap
      await expect(
        ops.createOrUpdateTimetableSlot(superAdmin, {
          section: 'CSE-YY',
          dayOfWeek: 'Monday',
          periodNumber: 1,
          timeRange: '08.50-09.40',
          subjectCode: '25CS301',
          facultyName: 'Faculty A',
          room: 'AB-102',
        }),
      ).rejects.toThrow(ConflictException);

      // Room overlap
      await expect(
        ops.createOrUpdateTimetableSlot(superAdmin, {
          section: 'CSE-YY',
          dayOfWeek: 'Monday',
          periodNumber: 1,
          timeRange: '08.50-09.40',
          subjectCode: '25CS301',
          facultyName: 'Faculty B',
          room: 'AB-101',
        }),
      ).rejects.toThrow(ConflictException);

      // Class All-vs-group overlap
      await expect(
        ops.createOrUpdateTimetableSlot(superAdmin, {
          section: 'CSE-XX',
          groupName: 'G1',
          dayOfWeek: 'Monday',
          periodNumber: 1,
          timeRange: '08.50-09.40',
          subjectCode: '25CS301',
          facultyName: 'Faculty B',
          room: 'AB-103',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('Attendance correction & EXEMPT exclusion', () => {
    it('updates total = present + absent (excluding exempt) and writes AttendanceCorrection + AuditLog', async () => {
      const updateMock = jest.fn().mockResolvedValue({
        id: 'att-1',
        present: 18,
        absent: 2,
        exempt: 3,
        total: 20,
      });
      const correctionCreateMock = jest.fn().mockResolvedValue({ id: 'corr-1' });
      const auditCreateMock = jest.fn();

      const prisma = {
        attendanceSummary: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'att-1',
            studentId: 'stu-1',
            subjectId: 'sub-1',
            present: 17,
            absent: 3,
            exempt: 1,
            total: 20,
            student: { rollNumber: '2025CSE001', section: 'CSE-XX' },
            subject: { code: '25CS301' },
          }),
        },
        $transaction: jest.fn(async (cb) =>
          cb({
            attendanceSummary: { update: updateMock },
            attendanceCorrection: { create: correctionCreateMock },
            auditLog: { create: auditCreateMock },
          }),
        ),
      } as unknown as PrismaService;

      const ops = new AdminOperationsService(prisma);
      const res = await ops.correctAttendance(cseAdmin, 'att-1', {
        present: 18,
        absent: 2,
        exempt: 3,
        reason: 'Medical exemption + manual register correction',
      });

      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            present: 18,
            absent: 2,
            exempt: 3,
            total: 20,
            verified: true,
          },
        }),
      );
      expect(correctionCreateMock).toHaveBeenCalled();
      expect(auditCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'ADMIN_ATTENDANCE_CORRECTION' }),
        }),
      );
      expect(res.record.total).toBe(20);
    });
  });

  describe('Last active Super Admin protection', () => {
    it('prevents deactivating the last active SUPER_ADMIN account', async () => {
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'super-2',
            email: 'last@abes.ac.in',
            role: Role.SUPER_ADMIN,
            isActive: true,
          }),
          count: jest.fn().mockResolvedValue(1),
        },
      } as unknown as PrismaService;

      const service = new AdminService(prisma, { del: jest.fn() } as never);
      await expect(
        service.updateUserStatus(superAdmin, 'super-2', { isActive: false }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
