import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { AdminController } from '../src/admin/admin.controller';
import { AdminService } from '../src/admin/admin.service';
import { CreateCalendarEventDto } from '../src/admin/dto/calendar-event.dto';
import { ListAttendanceQueryDto } from '../src/admin/dto/list-attendance-query.dto';
import { ListStudentsQueryDto } from '../src/admin/dto/list-students-query.dto';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { RolesGuard } from '../src/common/guards/roles.guard';

describe('Phase 1C-E — Missing Admin APIs (Modules A-E)', () => {
  const superAdmin = {
    userId: 'super-1',
    email: 'superadmin@abes.ac.in',
    role: Role.SUPER_ADMIN,
    departmentScope: null,
  };
  const legacyAdmin = {
    userId: 'admin-1',
    email: 'admin@abes.ac.in',
    role: Role.ADMIN,
    departmentScope: null,
  };
  const cseAdmin = {
    userId: 'dept-cse-1',
    email: 'deptadmin.cse@abes.ac.in',
    role: Role.DEPARTMENT_ADMIN,
    departmentScope: 'CSE',
  };

  describe('Controller RBAC metadata', () => {
    it('restricts AdminController to ADMIN, SUPER_ADMIN, DEPARTMENT_ADMIN and blocks STUDENT/FACULTY', () => {
      const roles = Reflect.getMetadata(ROLES_KEY, AdminController) as Role[];
      expect(roles).toEqual(
        expect.arrayContaining([
          Role.ADMIN,
          Role.SUPER_ADMIN,
          Role.DEPARTMENT_ADMIN,
        ]),
      );
      expect(roles).not.toContain(Role.STUDENT);
      expect(roles).not.toContain(Role.FACULTY);

      const guard = new RolesGuard(new Reflector());
      const makeCtx = (role?: Role) =>
        ({
          getHandler: () => AdminController.prototype.getDashboard,
          getClass: () => AdminController,
          switchToHttp: () => ({
            getRequest: () => ({
              session: role ? { user: { userId: 'u', role } } : {},
            }),
          }),
        }) as never;

      expect(() => guard.canActivate(makeCtx(Role.STUDENT))).toThrow(
        ForbiddenException,
      );
      expect(() => guard.canActivate(makeCtx(Role.FACULTY))).toThrow(
        ForbiddenException,
      );
      expect(guard.canActivate(makeCtx(Role.SUPER_ADMIN))).toBe(true);
      expect(guard.canActivate(makeCtx(Role.ADMIN))).toBe(true);
      expect(guard.canActivate(makeCtx(Role.DEPARTMENT_ADMIN))).toBe(true);
    });
  });

  describe('Module A — getDashboard', () => {
    it('returns institution-wide stats for SUPER_ADMIN and scoped stats for DEPARTMENT_ADMIN', async () => {
      const prisma = {
        studentProfile: {
          count: jest
            .fn()
            .mockResolvedValueOnce(100)
            .mockResolvedValueOnce(95)
            .mockResolvedValueOnce(5)
            .mockResolvedValueOnce(40)
            .mockResolvedValueOnce(38)
            .mockResolvedValueOnce(2),
        },
        facultyProfile: {
          count: jest.fn().mockResolvedValueOnce(20).mockResolvedValueOnce(8),
          groupBy: jest
            .fn()
            .mockResolvedValue([{ department: 'CSE' }, { department: 'ECE' }]),
        },
        attendanceSummary: {
          aggregate: jest.fn().mockResolvedValue({
            _sum: { present: 80, absent: 20, total: 100 },
            _count: { _all: 10 },
          }),
        },
        auditLog: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'log-1',
              action: 'ADMIN_USER_CREATE',
              resource: 'User',
              resourceId: 'u-1',
              createdAt: new Date(),
              actor: { email: 'superadmin@abes.ac.in', role: Role.SUPER_ADMIN },
            },
          ]),
        },
      };

      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      const globalDash = await service.getDashboard(superAdmin);
      expect(globalDash.scope).toBe('ALL');
      expect(globalDash.summary).toEqual({
        totalStudents: 100,
        activeStudents: 95,
        inactiveStudents: 5,
        totalFaculty: 20,
        totalDepartments: 2,
      });
      expect(globalDash.attendanceOverview.averagePercentage).toBe(80);
      expect(JSON.stringify(globalDash)).not.toContain('passwordHash');

      const cseDash = await service.getDashboard(cseAdmin);
      expect(cseDash.scope).toBe('CSE');
      expect(cseDash.summary.totalDepartments).toBe(1);
      expect(prisma.auditLog.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: { actorUserId: cseAdmin.userId },
        }),
      );
    });
  });

  describe('Module B — listStudents', () => {
    it('enforces CSE scope, blocks ECE override, and excludes passwordHash', async () => {
      const prisma = {
        studentProfile: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'stu-1',
              rollNumber: '2300320100001',
              fullName: 'Aarav',
              section: 'CSE-A',
              user: { id: 'u1', email: 's@abes.ac.in', role: Role.STUDENT, isActive: true },
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
        },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      const res = await service.listStudents({ page: 1, limit: 20 }, cseAdmin);
      expect(res.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
      expect(JSON.stringify(res)).not.toContain('passwordHash');

      await expect(
        service.listStudents({ department: 'ECE' }, cseAdmin),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        service.listStudents({ section: 'ECE-A' }, cseAdmin),
      ).rejects.toThrow(ForbiddenException);

      // Legacy ADMIN can query any department
      await expect(
        service.listStudents({ department: 'ECE' }, legacyAdmin),
      ).resolves.toHaveProperty('meta');
    });
  });

  describe('Module C — listFaculty', () => {
    it('enforces CSE scope, handles 0 assignments safely, and blocks ECE override', async () => {
      const prisma = {
        facultyProfile: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'fac-1',
              employeeCode: 'FAC-101',
              fullName: 'Dr. Rao',
              department: 'Computer Science & Engineering',
              user: {
                id: 'u-f1',
                email: 'f@abes.ac.in',
                role: Role.FACULTY,
                departmentScope: null,
                isActive: true,
              },
              _count: { assignments: 0 },
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
        },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      const res = await service.listFaculty({ page: 1, limit: 10 }, cseAdmin);
      expect(res.data[0]._count.assignments).toBe(0);
      expect(JSON.stringify(res)).not.toContain('passwordHash');

      await expect(
        service.listFaculty({ department: 'ECE' }, cseAdmin),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Module D — Admin Calendar Events', () => {
    it('creates department event with audit log + cache invalidation and blocks cross-dept/global edits', async () => {
      const cache = { del: jest.fn().mockResolvedValue(undefined) };
      const tx = {
        academicEvent: {
          create: jest.fn().mockResolvedValue({
            id: 'evt-1',
            title: 'CSE Hack',
            category: 'EVENT',
            eventDate: new Date('2026-12-20T10:00:00Z'),
            endDate: new Date('2026-12-20T12:00:00Z'),
            departmentScope: 'CSE',
          }),
          update: jest.fn(),
          delete: jest.fn(),
        },
        auditLog: { create: jest.fn().mockResolvedValue({}) },
        outboxEvent: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        academicEvent: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'evt-global', title: 'Convocation', departmentScope: null },
            { id: 'evt-cse', title: 'CSE Hack', departmentScope: 'CSE' },
          ]),
          count: jest.fn().mockResolvedValue(2),
          findUnique: jest
            .fn()
            .mockResolvedValueOnce({ id: 'evt-global', title: 'Convocation', departmentScope: null })
            .mockResolvedValueOnce({ id: 'evt-ece', title: 'ECE Lab', departmentScope: 'ECE' })
            .mockResolvedValueOnce({ id: 'evt-cse', title: 'CSE Hack', departmentScope: 'CSE' })
            .mockResolvedValueOnce(null),
        },
        $transaction: jest.fn((cb: (c: typeof tx) => Promise<unknown>) => cb(tx)),
      };
      const service = new AdminService(prisma as never, cache as never);

      const listed = await service.listCalendarEvents({}, cseAdmin);
      expect(listed.data[0].readOnly).toBe(true);
      expect(listed.data[1].readOnly).toBe(false);

      await expect(
        service.createCalendarEvent(
          cseAdmin,
          {
            title: 'Bad',
            eventDate: '2026-12-20T12:00:00Z',
            endDate: '2026-12-20T10:00:00Z',
          },
          '127.0.0.1',
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createCalendarEvent(
          cseAdmin,
          {
            title: 'Spoof ECE',
            eventDate: '2026-12-20T10:00:00Z',
            departmentScope: 'ECE',
          },
          '127.0.0.1',
        ),
      ).rejects.toThrow(ForbiddenException);

      const created = await service.createCalendarEvent(
        cseAdmin,
        {
          title: 'CSE Hack',
          eventDate: '2026-12-20T10:00:00Z',
          endDate: '2026-12-20T12:00:00Z',
        },
        '127.0.0.1',
      );
      expect(created.departmentScope).toBe('CSE');
      expect(tx.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'ADMIN_CALENDAR_EVENT_CREATE' }),
        }),
      );
      expect(cache.del).toHaveBeenCalledWith('erp:cache:calendar');

      // Cannot modify institution-wide event
      await expect(
        service.updateCalendarEvent(cseAdmin, 'evt-global', { title: 'Hijack' }),
      ).rejects.toThrow(ForbiddenException);

      // Cannot delete ECE event
      await expect(
        service.deleteCalendarEvent(cseAdmin, 'evt-ece'),
      ).rejects.toThrow(ForbiddenException);

      // Cannot change departmentScope on own CSE event
      await expect(
        service.updateCalendarEvent(cseAdmin, 'evt-cse', { departmentScope: 'ECE' }),
      ).rejects.toThrow(ForbiddenException);

      // Missing event -> 404
      await expect(
        service.deleteCalendarEvent(superAdmin, 'missing-id'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Module E — listAttendanceOverview & DTO Validation', () => {
    it('enforces department scope, validates date range, and calculates summary', async () => {
      const prisma = {
        attendanceSummary: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'att-1',
              total: 20,
              present: 18,
              absent: 2,
              verified: true,
              updatedAt: new Date(),
              student: { id: 's1', rollNumber: '2300320100001', fullName: 'Aarav', section: 'CSE-A' },
              subject: { id: 'sub1', code: 'CS301', name: 'OS' },
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
          aggregate: jest.fn().mockResolvedValue({
            _sum: { present: 18, absent: 2, total: 20 },
          }),
        },
      };
      const service = new AdminService(prisma as never, { del: jest.fn() } as never);

      const res = await service.listAttendanceOverview({}, cseAdmin);
      expect(res.data[0].percentage).toBe(90);
      expect(res.summary.averagePercentage).toBe(90);
      expect(JSON.stringify(res)).not.toContain('passwordHash');

      await expect(
        service.listAttendanceOverview({ department: 'ECE' }, cseAdmin),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.listAttendanceOverview(
          { startDate: '2026-12-20', endDate: '2026-12-10' },
          superAdmin,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.listAttendanceOverview(
          { startDate: '2025-01-01', endDate: '2026-12-31' },
          superAdmin,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects invalid pagination and unexpected fields via ValidationPipe', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });

      await expect(
        pipe.transform(
          { page: 0, limit: 500, role: 'SUPER_ADMIN' },
          { type: 'query', metatype: ListStudentsQueryDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          { startDate: 'not-a-date' },
          { type: 'query', metatype: ListAttendanceQueryDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          { title: 'X', eventDate: '2026-12-20T10:00:00Z' },
          { type: 'body', metatype: CreateCalendarEventDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
