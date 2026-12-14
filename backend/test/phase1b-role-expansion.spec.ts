import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClassType, Role } from '@prisma/client';
import { AdminService } from '../src/admin/admin.service';
import {
  isDepartmentInScope,
  isSectionInDepartmentScope,
  normalizeDepartmentToken,
  requireDepartmentScope,
} from '../src/admin/department-scope.util';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';

describe('Phase 1B — Role Expansion & Department Authorization', () => {
  describe('department-scope.util', () => {
    it('normalizes department tokens cleanly', () => {
      expect(normalizeDepartmentToken('  cse  ')).toBe('CSE');
      expect(normalizeDepartmentToken(null)).toBe('');
    });

    it('fails closed when DEPARTMENT_ADMIN has missing or malformed departmentScope', () => {
      for (const badScope of [null, '', '   ', '../CSE', '*', 'CSE;DROP']) {
        expect(() =>
          requireDepartmentScope({
            userId: 'u1',
            email: 'dept@abes.ac.in',
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: badScope,
          }),
        ).toThrow(ForbiddenException);
      }
    });

    it('returns null scope for SUPER_ADMIN and ADMIN', () => {
      expect(
        requireDepartmentScope({
          userId: 'u2',
          email: 'super@abes.ac.in',
          role: Role.SUPER_ADMIN,
        }),
      ).toBeNull();
      expect(
        requireDepartmentScope({
          userId: 'u3',
          email: 'admin@abes.ac.in',
          role: Role.ADMIN,
        }),
      ).toBeNull();
    });

    it('matches section prefixes and department aliases accurately', () => {
      expect(isSectionInDepartmentScope('CSE-A', 'CSE')).toBe(true);
      expect(isSectionInDepartmentScope('ECE-A', 'CSE')).toBe(false);
      expect(
        isDepartmentInScope('Computer Science & Engineering', 'CSE'),
      ).toBe(true);
      expect(
        isDepartmentInScope('Electronics & Communication Engineering', 'CSE'),
      ).toBe(false);
    });
  });

  describe('RolesGuard & AuthGuard', () => {
    function makeContext(role?: Role): ExecutionContext {
      return {
        getHandler: () => (() => undefined) as unknown as () => void,
        getClass: () => class Dummy {} as unknown as new () => unknown,
        switchToHttp: () => ({
          getRequest: () => ({
            session: role ? { user: { userId: 'u1', role } } : {},
          }),
        }),
      } as unknown as ExecutionContext;
    }

    it('blocks DEPARTMENT_ADMIN from SUPER_ADMIN-only routes', () => {
      const reflector = {
        getAllAndOverride: jest
          .fn()
          .mockReturnValueOnce(false)
          .mockReturnValueOnce([Role.ADMIN, Role.SUPER_ADMIN]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(() => guard.canActivate(makeContext(Role.DEPARTMENT_ADMIN))).toThrow(
        ForbiddenException,
      );
    });

    it('allows SUPER_ADMIN and DEPARTMENT_ADMIN on department-scoped admin routes', () => {
      const reflector = {
        getAllAndOverride: jest
          .fn()
          .mockReturnValue(false)
          .mockReturnValueOnce(false)
          .mockReturnValueOnce([
            Role.ADMIN,
            Role.SUPER_ADMIN,
            Role.DEPARTMENT_ADMIN,
          ])
          .mockReturnValueOnce(false)
          .mockReturnValueOnce([
            Role.ADMIN,
            Role.SUPER_ADMIN,
            Role.DEPARTMENT_ADMIN,
          ]),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);

      expect(guard.canActivate(makeContext(Role.SUPER_ADMIN))).toBe(true);
      expect(guard.canActivate(makeContext(Role.DEPARTMENT_ADMIN))).toBe(true);
    });

    it('AuthGuard syncs updated role and departmentScope immediately on next request', async () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector;
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            isActive: true,
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: 'ECE',
          }),
        },
      };
      const guard = new AuthGuard(reflector, prisma as never);
      const session = {
        user: {
          userId: 'u-dept',
          email: 'd@abes.ac.in',
          role: Role.DEPARTMENT_ADMIN,
          departmentScope: 'CSE',
        },
      };
      const ctx = {
        getHandler: () => (() => undefined) as unknown as () => void,
        getClass: () => class Dummy {} as unknown as new () => unknown,
        switchToHttp: () => ({
          getRequest: () => ({ session }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(session.user.departmentScope).toBe('ECE');
    });

    it('AuthGuard rejects DEPARTMENT_ADMIN missing departmentScope in DB', async () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector;
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            isActive: true,
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: null,
          }),
        },
      };
      const guard = new AuthGuard(reflector, prisma as never);
      const ctx = {
        getHandler: () => (() => undefined) as unknown as () => void,
        getClass: () => class Dummy {} as unknown as new () => unknown,
        switchToHttp: () => ({
          getRequest: () => ({
            session: { user: { userId: 'u-dept', email: 'd@abes.ac.in', role: Role.DEPARTMENT_ADMIN } },
          }),
        }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(ctx)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('AdminService department-level authorization', () => {
    const deptAdmin = {
      userId: 'dept-cse-1',
      email: 'deptadmin.cse@abes.ac.in',
      role: Role.DEPARTMENT_ADMIN,
      departmentScope: 'CSE',
    };
    const superAdmin = {
      userId: 'super-1',
      email: 'superadmin@abes.ac.in',
      role: Role.SUPER_ADMIN,
      departmentScope: null,
    };

    it('filters listFacultyAssignments to CSE and rejects cross-department section query', async () => {
      const prisma = {
        facultyAssignment: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'a1',
              section: 'CSE-A',
              faculty: {
                employeeCode: 'FAC-1',
                fullName: 'Dr. CSE',
                department: 'Computer Science & Engineering',
              },
              subject: { code: 'CS301', name: 'OS' },
            },
            {
              id: 'a2',
              section: 'ECE-A',
              faculty: {
                employeeCode: 'FAC-2',
                fullName: 'Dr. ECE',
                department: 'Electronics & Communication Engineering',
              },
              subject: { code: 'EC301', name: 'DSP' },
            },
          ]),
        },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      const scoped = await service.listFacultyAssignments(undefined, deptAdmin);
      expect(scoped.assignments).toHaveLength(1);
      expect(scoped.assignments[0].section).toBe('CSE-A');

      await expect(
        service.listFacultyAssignments('ECE-A', deptAdmin),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks DEPARTMENT_ADMIN from assigning cross-department sections or faculty', async () => {
      const prisma = {
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'fac-ece',
            employeeCode: 'FAC-ECE',
            department: 'Electronics & Communication Engineering',
          }),
        },
        subject: { findUnique: jest.fn() },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      await expect(
        service.assignFaculty(
          deptAdmin,
          { employeeCode: 'FAC-CSE', subjectCode: 'CS301', section: 'ECE-A' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.assignFaculty(
          deptAdmin,
          { employeeCode: 'FAC-ECE', subjectCode: 'CS301', section: 'CSE-A' },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks ECE admin from modifying CSE timetable and allows CSE admin on CSE timetable', async () => {
      const eceAdmin = {
        userId: 'dept-ece-1',
        email: 'deptadmin.ece@abes.ac.in',
        role: Role.DEPARTMENT_ADMIN,
        departmentScope: 'ECE',
      };
      const tx = {
        timetableSlot: { upsert: jest.fn().mockResolvedValue({ id: 'slot-1' }) },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        outboxEvent: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        subject: { findUnique: jest.fn().mockResolvedValue({ id: 's1', code: 'CS301' }) },
        $transaction: jest.fn((cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      await expect(
        service.upsertTimetableSlot(
          eceAdmin,
          {
            section: 'CSE-A',
            dayOfWeek: 'MONDAY',
            periodNumber: 1,
            timeRange: '09:00-10:00',
            subjectCode: 'CS301',
            facultyName: 'Dr. X',
            room: 'AB-101',
            type: ClassType.THEORY,
          },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.upsertTimetableSlot(
          deptAdmin,
          {
            section: 'CSE-A',
            dayOfWeek: 'MONDAY',
            periodNumber: 1,
            timeRange: '09:00-10:00',
            subjectCode: 'CS301',
            facultyName: 'Dr. X',
            room: 'AB-101',
            type: ClassType.THEORY,
          },
          '127.0.0.1',
        ),
      ).resolves.toEqual({ id: 'slot-1' });
    });

    it('blocks DEPARTMENT_ADMIN from privilege escalation in AdminService.createUser and updateUserStatus', async () => {
      const prisma = {
        user: { findUnique: jest.fn() },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      await expect(
        service.createUser(deptAdmin, {
          email: 'evil.super@abes.ac.in',
          password: 'Password@123',
          role: Role.SUPER_ADMIN,
          fullName: 'Evil Super',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.createUser(deptAdmin, {
          email: 'evil.admin@abes.ac.in',
          password: 'Password@123',
          role: Role.ADMIN,
          fullName: 'Evil Admin',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.updateUserStatus(deptAdmin, 'target-1', { isActive: false }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks DEPARTMENT_ADMIN from upserting cross-department timetable slots', async () => {
      const prisma = {
        subject: { findUnique: jest.fn().mockResolvedValue({ id: 's1', code: 'CS301' }) },
        $transaction: jest.fn(),
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      await expect(
        service.upsertTimetableSlot(
          deptAdmin,
          {
            section: 'ECE-A',
            dayOfWeek: 'MONDAY',
            periodNumber: 1,
            timeRange: '09:00-10:00',
            subjectCode: 'CS301',
            facultyName: 'Dr. X',
            room: 'AB-101',
            type: ClassType.THEORY,
          },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('requires departmentScope when provisioning DEPARTMENT_ADMIN and normalizes it', async () => {
      const tx = {
        user: {
          create: jest.fn().mockResolvedValue({
            id: 'new-dept-1',
            email: 'hod.ece@abes.ac.in',
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: 'ECE',
            isActive: true,
            createdAt: new Date(),
          }),
        },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        user: { findUnique: jest.fn().mockResolvedValue(null) },
        $transaction: jest.fn((cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      await expect(
        service.createUser(superAdmin.userId, {
          email: 'hod.ece@abes.ac.in',
          password: 'Password@123',
          role: Role.DEPARTMENT_ADMIN,
          fullName: 'HOD ECE',
        }),
      ).rejects.toThrow(BadRequestException);

      const created = await service.createUser(superAdmin.userId, {
        email: 'hod.ece@abes.ac.in',
        password: 'Password@123',
        role: Role.DEPARTMENT_ADMIN,
        fullName: 'HOD ECE',
        departmentScope: ' ece ',
      });

      expect(created.departmentScope).toBe('ECE');
      expect(tx.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: 'ECE',
          }),
        }),
      );
    });
  });
});
